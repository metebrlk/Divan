import { prisma } from '@/app/lib/server/prisma';
import { authed, badRequest, forbidden, readJson, toId } from '@/app/lib/server/api';
import { requireProjectAccess } from '@/app/lib/server/access';
import { logActivity, taskInclude } from '@/app/lib/server/projects';
import { sanitizePlan } from '@/app/lib/ai-plan';

// POST /api/ai/task-plan/create — { projectId, tasks } kullanıcının onayladığı (ve düzenlediği) planı
// tek işlemde görev + alt görev olarak ekler. Yeni görevlerin hepsi "Yapılacak" sütununa düşer, kimseye atanmaz.
export const POST = authed(async (request, { session }) => {
  const body = await readJson(request);
  const projectId = toId(body.projectId, 'proje');
  const access = await requireProjectAccess(session.userId, projectId);
  if (!access.permissions.has('task.create')) throw forbidden('Bu projede görev oluşturma yetkiniz yok.');
  const plan = sanitizePlan(body.tasks);
  if (plan.length === 0) throw badRequest('Eklenecek görev seçilmedi.');

  const created = await prisma.$transaction(async (tx) => {
    const all = [];
    for (const t of plan) {
      const parent = await tx.task.create({
        data: {
          project_id: projectId,
          created_by: session.userId,
          title: t.title,
          description: t.description || null,
          status: 'todo',
          priority: t.priority,
        },
        include: taskInclude,
      });
      all.push(parent);
      for (const title of t.subtasks) {
        all.push(
          await tx.task.create({
            data: { project_id: projectId, parent_task_id: parent.id, created_by: session.userId, title, status: 'todo', priority: t.priority },
            include: taskInclude,
          }),
        );
      }
    }
    return all;
  });

  const subCount = created.length - plan.length;
  await logActivity(
    projectId,
    session.userId,
    'AI_TASKS',
    `${session.name}, yapay zekâ ile ${plan.length} görev${subCount ? ` ve ${subCount} alt görev` : ''} oluşturdu.`,
  );
  return { tasks: created };
});
