import { prisma } from '@/app/lib/server/prisma';
import { authed, readJson, toId } from '@/app/lib/server/api';
import { requireProjectAccess } from '@/app/lib/server/access';
import { GEMINI_MODEL, geminiConfig, geminiError, geminiFor } from '@/app/lib/server/gemini';
import { STATUS_LABEL } from '@/app/lib/server/tasks';

// Gemini zaman aşımı (45 sn) + veritabanı işleri için pay
export const maxDuration = 60;

// POST /api/ai/project-health — { projectId } projenin görevlerinden Türkçe sağlık raporu üretir ve kaydeder
export const POST = authed(async (request, { session }) => {
  const projectId = toId((await readJson(request)).projectId, 'proje');
  await requireProjectAccess(session.userId, projectId);
  const ai = await geminiFor(session.userId);

  const project = await prisma.project.findUniqueOrThrow({
    where: { id: projectId },
    include: {
      members: { include: { user: { select: { name: true } } } },
      tasks: {
        where: { deleted_at: null },
        include: { assignees: { include: { user: { select: { name: true } } } } },
        take: 300,
      },
    },
  });

  const now = new Date();
  const count = (status: string) => project.tasks.filter((t) => t.status === status).length;
  const overdue = project.tasks.filter((t) => t.due_date && t.due_date < now && t.status !== 'done');
  const taskLines = project.tasks
    .map((t) => {
      const who = t.assignees.map((a) => a.user.name).join(', ') || 'Atanmamış';
      const due = t.due_date ? t.due_date.toLocaleDateString('tr-TR') : 'Yok';
      return `- [${STATUS_LABEL[t.status] ?? t.status}] ${t.title} (Atanan: ${who}, Son tarih: ${due})`;
    })
    .join('\n')
    .slice(0, 30000);

  const prompt = `Sen deneyimli bir proje yöneticisisin. "${project.name}" projesinin durumu:

Ekip: ${project.members.map((m) => m.user.name).join(', ')}
Toplam görev: ${project.tasks.length} · Tamamlanan: ${count('done')} · Devam eden: ${count('in_progress')} · İncelemede: ${count('review')} · Yapılacak: ${count('todo')}
Geciken görev: ${overdue.length}
Bugün: ${now.toLocaleDateString('tr-TR')}

Görevler:
${taskLines || '(henüz görev yok)'}

Kısa ve somut bir "Proje Sağlık Raporu" yaz. Bölümler: Genel durum, Darboğazlar ve gecikmeler, Ekip yükü dağılımı, Öneriler (2-3 madde).
Kurallar: Yalnızca Markdown kullan (## başlık, **kalın**, - liste); HTML ya da kod bloğu kullanma. Dil Türkçe ve profesyonel olsun.`;

  let report: string | undefined;
  try {
    report = (await ai.models.generateContent({ model: GEMINI_MODEL, contents: prompt, config: geminiConfig() })).text;
  } catch (error) {
    geminiError(error);
  }
  if (!report) geminiError(new Error('boş yanıt'));

  const saved = await prisma.aIReport.create({
    data: { project_id: projectId, created_by: session.userId, content: report!.replace(/^```(?:markdown)?\s*|```\s*$/g, '').trim() },
    include: { creator: { select: { name: true } } },
  });
  return { success: true, report: saved };
});
