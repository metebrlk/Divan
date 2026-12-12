import { prisma } from '@/app/lib/server/prisma';
import { authed, badRequest, conflict, notFound, readJson, requiredText, toId } from '@/app/lib/server/api';
import { requireProjectAccess, requireProjectPermission } from '@/app/lib/server/access';

type Params = { id: string };
const teamSelect = { id: true, name: true } as const;

// GET /api/projects/[id]/teams — sahibi ekip + misafir ekipler
export const GET = authed<Params>(async (_request, { session, params }) => {
  const projectId = toId(params.id, 'proje ID');
  await requireProjectAccess(session.userId, projectId);
  const project = await prisma.project.findUniqueOrThrow({
    where: { id: projectId },
    include: {
      team: { select: teamSelect },
      guest_teams: { where: { team: { deleted_at: null } }, include: { team: { select: teamSelect } } },
    },
  });
  return [
    { ...project.team, role: 'owner' },
    ...project.guest_teams.map((g) => ({ ...g.team, role: 'guest', joined_at: g.joined_at })),
  ];
});

// POST /api/projects/[id]/teams — ekip koduyla misafir ekip ekle
export const POST = authed<Params>(async (request, { session, params }) => {
  const projectId = toId(params.id, 'proje ID');
  const access = await requireProjectPermission(session.userId, projectId, 'project.update');
  const body = await readJson(request);
  const code = requiredText(body.team_code, 'Ekip kodu', 40).toUpperCase();

  const team = await prisma.team.findFirst({ where: { team_code: code, deleted_at: null }, select: teamSelect });
  if (!team) throw notFound('Bu koda sahip bir ekip bulunamadı.');
  if (team.id === access.teamId) throw badRequest('Bu ekip zaten projenin sahibi.');

  const guest = await prisma.projectGuestTeam.findUnique({
    where: { project_id_team_id: { project_id: projectId, team_id: team.id } },
  });
  if (guest) throw conflict('Bu ekip zaten projeye eklenmiş.');

  const created = await prisma.projectGuestTeam.create({ data: { project_id: projectId, team_id: team.id } });
  return Response.json({ ...team, role: 'guest', joined_at: created.joined_at }, { status: 201 });
});

// DELETE /api/projects/[id]/teams?team_id=X — misafir ekibi çıkar
export const DELETE = authed<Params>(async (request, { session, params }) => {
  const projectId = toId(params.id, 'proje ID');
  await requireProjectPermission(session.userId, projectId, 'project.update');
  const teamId = toId(new URL(request.url).searchParams.get('team_id'), 'ekip');
  await prisma.projectGuestTeam.delete({ where: { project_id_team_id: { project_id: projectId, team_id: teamId } } });
  return { success: true };
});
