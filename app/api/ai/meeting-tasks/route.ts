import { Type, type Schema } from '@google/genai';
import { prisma } from '@/app/lib/server/prisma';
import { authed, badRequest, forbidden, readJson, toId } from '@/app/lib/server/api';
import { getProjectAccess, requireMeetingAccess } from '@/app/lib/server/access';
import { GEMINI_MODEL, geminiConfig, geminiError, geminiFor } from '@/app/lib/server/gemini';
import { eligibleUserIds, logActivity } from '@/app/lib/server/projects';
import { notify } from '@/app/lib/server/notify';

// Gemini zaman aşımı (45 sn) + veritabanı işleri için pay
export const maxDuration = 60;

const schema: Schema = {
  type: Type.ARRAY,
  items: {
    type: Type.OBJECT,
    properties: {
      title: { type: Type.STRING, description: 'Kısa görev başlığı' },
      description: { type: Type.STRING, description: 'Görev detayı' },
      assignee_id: { type: Type.INTEGER, nullable: true, description: 'Listede adı geçen kişinin ID değeri; belirsizse null' },
    },
    required: ['title', 'description'],
  },
};

// POST /api/ai/meeting-tasks — { meetingId } toplantı açıklaması, ortak notlar ve isteyen kişinin
// kendi notlarından aksiyon maddelerini çıkarıp toplantının projesine görev olarak ekler.
export const POST = authed(async (request, { session }) => {
  const meeting = await requireMeetingAccess(session.userId, toId((await readJson(request)).meetingId, 'toplantı'));
  if (!meeting.project_id) throw badRequest('Bu toplantı bir projeye bağlı değil; görevler bir projeye eklenmeli.');
  const projectId = meeting.project_id;
  const access = await getProjectAccess(session.userId, projectId);
  if (!access?.permissions.has('task.create')) throw forbidden('Bu projede görev oluşturma yetkiniz yok.');
  const ai = await geminiFor(session.userId);

  const [comments, myParticipation, myNotes, eligible] = await Promise.all([
    prisma.meetingComment.findMany({ where: { meeting_id: meeting.id }, include: { user: { select: { name: true } } }, orderBy: { created_at: 'asc' } }),
    prisma.meetingParticipant.findUnique({ where: { meeting_id_user_id: { meeting_id: meeting.id, user_id: session.userId } } }),
    prisma.personalNote.findMany({ where: { meeting_id: meeting.id, user_id: session.userId } }),
    eligibleUserIds(projectId),
  ]);
  const people = await prisma.user.findMany({ where: { id: { in: Array.from(eligible) } }, select: { id: true, name: true } });

  const sources = [
    meeting.description && `Toplantı açıklaması:\n${meeting.description}`,
    comments.length > 0 && `Toplantı notları:\n${comments.map((c) => `- ${c.user.name}: ${c.content}`).join('\n')}`,
    myParticipation?.personal_notes && `Kişisel notum:\n${myParticipation.personal_notes}`,
    ...myNotes.map((n) => `Not "${n.title}":\n${n.content}`),
  ].filter(Boolean);
  if (sources.length === 0) throw badRequest('Bu toplantı için analiz edilecek not bulunamadı. Önce not ekleyin.');

  const prompt = `"${meeting.title}" toplantısının notlarından kararlaştırılan aksiyon maddelerini (yapılacak işleri) çıkar.
Projede görev atanabilecek kişiler:
${people.map((p) => `- ${p.name} (ID: ${p.id})`).join('\n')}

${sources.join('\n\n').slice(0, 30000)}`;

  let tasks: { title?: string; description?: string; assignee_id?: number | null }[] = [];
  try {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: geminiConfig({ responseMimeType: 'application/json', responseSchema: schema }),
    });
    tasks = JSON.parse(response.text || '[]');
  } catch (error) {
    geminiError(error);
  }
  tasks = (Array.isArray(tasks) ? tasks : []).filter((t) => typeof t.title === 'string' && t.title.trim()).slice(0, 20);
  if (tasks.length === 0) throw badRequest('Notlarda bir aksiyon maddesi bulunamadı.');

  const canAssign = access.permissions.has('task.assign');
  for (const t of tasks) {
    const assignee = canAssign && t.assignee_id && eligible.has(t.assignee_id) ? t.assignee_id : null;
    const task = await prisma.task.create({
      data: {
        project_id: projectId,
        created_by: session.userId,
        title: t.title!.trim().slice(0, 200),
        description: (t.description ?? '').slice(0, 5000) || null,
        status: 'todo',
        priority: 'medium',
        ...(assignee && { assignees: { create: { user_id: assignee } } }),
      },
    });
    if (assignee) {
      await notify([assignee], {
        content: `"${meeting.title}" toplantısından size "${task.title}" görevi atandı.`,
        type: 'task_assigned',
        entityType: 'task',
        entityId: task.id,
      }, session.userId);
    }
  }
  await logActivity(projectId, session.userId, 'AI_TASKS', `${session.name}, "${meeting.title}" toplantısından yapay zekâ ile ${tasks.length} görev oluşturdu.`);
  return { success: true, count: tasks.length, projectId };
});
