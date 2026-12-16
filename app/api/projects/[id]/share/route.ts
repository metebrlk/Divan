import { randomBytes } from 'crypto';
import { prisma } from '@/app/lib/server/prisma';
import { authed, toId } from '@/app/lib/server/api';
import { requireProjectPermission } from '@/app/lib/server/access';
import { logActivity } from '@/app/lib/server/projects';

type Params = { id: string };

// GET /api/projects/[id]/share — paylaşım belirteci (yoksa null); yalnızca proje düzenleyebilenlere
export const GET = authed<Params>(async (_request, { session, params }) => {
  const projectId = toId(params.id, 'proje ID');
  await requireProjectPermission(session.userId, projectId, 'project.update');
  const share = await prisma.projectShare.findUnique({ where: { project_id: projectId } });
  return { token: share?.token ?? null };
});

// POST /api/projects/[id]/share — bağlantı oluştur ya da yenile (eski bağlantı geçersiz olur)
export const POST = authed<Params>(async (_request, { session, params }) => {
  const projectId = toId(params.id, 'proje ID');
  await requireProjectPermission(session.userId, projectId, 'project.update');
  const token = randomBytes(24).toString('base64url');
  await prisma.projectShare.upsert({
    where: { project_id: projectId },
    create: { project_id: projectId, token, created_by: session.userId },
    update: { token, created_by: session.userId, created_at: new Date() },
  });
  await logActivity(projectId, session.userId, 'PROJECT_UPDATED', `${session.name}, projenin salt okunur paylaşım bağlantısını oluşturdu.`);
  return { token };
});

// DELETE /api/projects/[id]/share — bağlantıyı kapat
export const DELETE = authed<Params>(async (_request, { session, params }) => {
  const projectId = toId(params.id, 'proje ID');
  await requireProjectPermission(session.userId, projectId, 'project.update');
  const { count } = await prisma.projectShare.deleteMany({ where: { project_id: projectId } });
  if (count) await logActivity(projectId, session.userId, 'PROJECT_UPDATED', `${session.name}, paylaşım bağlantısını kapattı.`);
  return { token: null };
});
