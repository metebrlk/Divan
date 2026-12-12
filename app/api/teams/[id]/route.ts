import { prisma } from '@/app/lib/server/prisma';
import { authed, readJson, requiredText, text, toId } from '@/app/lib/server/api';
import { requireTeamMember, requireTeamPermission, serializeAccess } from '@/app/lib/server/access';

type Params = { id: string };

// GET /api/teams/[id] — ekip detayı, üyeler ve oturumdaki kullanıcının yetkileri
export const GET = authed<Params>(async (_request, { session, params }) => {
  const teamId = toId(params.id, 'ekip ID');
  const access = await requireTeamMember(session.userId, teamId);

  const team = await prisma.team.findUniqueOrThrow({
    where: { id: teamId },
    include: {
      creator: { select: { id: true, name: true } },
      members: {
        include: {
          user: { select: { id: true, name: true, email: true } },
          role: { select: { id: true, name: true } },
        },
        orderBy: { joined_at: 'asc' },
      },
    },
  });

  return { ...team, access: serializeAccess(access) };
});

// PUT /api/teams/[id] — ad / açıklama güncelle
export const PUT = authed<Params>(async (request, { session, params }) => {
  const teamId = toId(params.id, 'ekip ID');
  await requireTeamPermission(session.userId, teamId, 'team.update');
  const body = await readJson(request);

  return prisma.team.update({
    where: { id: teamId },
    data: {
      name: requiredText(body.name, 'Ekip adı', 80),
      description: text(body.description, { max: 500, field: 'Açıklama' }),
    },
  });
});

// DELETE /api/teams/[id] — ekibi, projelerini ve görevlerini yumuşak siler
export const DELETE = authed<Params>(async (_request, { session, params }) => {
  const teamId = toId(params.id, 'ekip ID');
  await requireTeamPermission(session.userId, teamId, 'team.delete');
  const now = new Date();

  await prisma.$transaction([
    prisma.task.updateMany({ where: { project: { team_id: teamId }, deleted_at: null }, data: { deleted_at: now } }),
    prisma.project.updateMany({ where: { team_id: teamId, deleted_at: null }, data: { deleted_at: now } }),
    prisma.team.update({ where: { id: teamId }, data: { deleted_at: now, team_code: null } }),
  ]);
  return { success: true };
});
