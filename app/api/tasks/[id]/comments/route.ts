import { prisma } from '@/app/lib/server/prisma';
import { authed, forbidden, readJson, requiredText, toId } from '@/app/lib/server/api';
import { getProjectAccess, requireTaskAccess } from '@/app/lib/server/access';
import { parseMentionIds } from '@/app/lib/mentions';
import { notify } from '@/app/lib/server/notify';

// POST /api/tasks/[id]/comments — göreve yorum ekle; atananlara ve @bahsedilenlere bildirim gider
export const POST = authed<{ id: string }>(async (request, { session, params }) => {
  const { task, access } = await requireTaskAccess(session.userId, toId(params.id, 'görev ID'));
  if (!access.permissions.has('comment.create')) throw forbidden('Bu göreve yorum yazma yetkiniz yok.');
  const body = await readJson(request);

  const comment = await prisma.taskComment.create({
    data: { task_id: task.id, user_id: session.userId, content: requiredText(body.content, 'Yorum', 2000) },
    include: { user: { select: { id: true, name: true } } },
  });

  // Yalnızca projeyi görebilen kişilere bahsetme bildirimi gider
  const mentionIds = parseMentionIds(comment.content).filter((id) => id !== session.userId);
  const visible = await Promise.all(mentionIds.map((id) => getProjectAccess(id, task.project_id)));
  const mentioned = mentionIds.filter((_, i) => visible[i]);
  await notify(
    mentioned,
    { content: `${session.name}, "${task.title}" görevindeki bir yorumda senden bahsetti.`, type: 'task_mention', entityType: 'task', entityId: task.id },
    session.userId,
  );

  const assignees = await prisma.taskAssignee.findMany({ where: { task_id: task.id }, select: { user_id: true } });
  await notify(
    [...assignees.map((a) => a.user_id), task.created_by].filter((id) => !mentioned.includes(id)),
    { content: `${session.name}, "${task.title}" görevine yorum yazdı.`, type: 'task_comment', entityType: 'task', entityId: task.id },
    session.userId,
  );
  return Response.json(comment, { status: 201 });
});
