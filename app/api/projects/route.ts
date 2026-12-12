import type { Prisma } from '@prisma/client';
import { prisma } from '@/app/lib/server/prisma';
import { authed, oneOf, optionalId, readJson, requiredText, text, toId } from '@/app/lib/server/api';
import { getProjectAccess, requireTeamMember, requireTeamPermission, visibleProjectsWhere } from '@/app/lib/server/access';
import { ROLE } from '@/app/lib/roles';

// GET /api/projects[?team_id=X] — kullanıcının görebildiği projeler, görev sayılarıyla
export const GET = authed(async (request, { session }) => {
  const teamId = optionalId(new URL(request.url).searchParams.get('team_id'), 'ekip');
  const where: Prisma.ProjectWhereInput = { AND: [visibleProjectsWhere(session.userId)] };
  if (teamId) {
    await requireTeamMember(session.userId, teamId);
    (where.AND as Prisma.ProjectWhereInput[]).push({
      OR: [{ team_id: teamId }, { guest_teams: { some: { team_id: teamId } } }],
    });
  }

  const projects = await prisma.project.findMany({
    where,
    include: {
      team: { select: { id: true, name: true } },
      creator: { select: { id: true, name: true } },
      _count: { select: { members: true } },
    },
    orderBy: { created_at: 'desc' },
  });

  const counts = await prisma.task.groupBy({
    by: ['project_id', 'status'],
    where: { project_id: { in: projects.map((p) => p.id) }, deleted_at: null, parent_task_id: null },
    _count: { _all: true },
  });

  return Promise.all(
    projects.map(async (project) => {
      const rows = counts.filter((c) => c.project_id === project.id);
      const access = await getProjectAccess(session.userId, project.id);
      return {
        ...project,
        task_count: rows.reduce((sum, r) => sum + r._count._all, 0),
        done_count: rows.find((r) => r.status === 'done')?._count._all ?? 0,
        my_permissions: access ? Array.from(access.permissions) : [],
      };
    }),
  );
});

// POST /api/projects — ekip içinde yeni proje. Oluşturan kişi ve ekip yöneticileri proje yöneticisi olur.
export const POST = authed(async (request, { session }) => {
  const body = await readJson(request);
  const teamId = toId(body.team_id, 'ekip');
  await requireTeamPermission(session.userId, teamId, 'project.create');

  const admins = await prisma.teamMember.findMany({
    where: { team_id: teamId, role_id: ROLE.ADMIN },
    select: { user_id: true },
  });
  const memberIds = new Set([session.userId, ...admins.map((a) => a.user_id)]);

  const project = await prisma.project.create({
    data: {
      team_id: teamId,
      name: requiredText(body.name, 'Proje adı', 100),
      description: text(body.description, { max: 2000, field: 'Açıklama' }),
      visibility: body.visibility === undefined ? 'public' : oneOf(body.visibility, ['public', 'private'] as const, 'görünürlük'),
      created_by: session.userId,
      members: { create: Array.from(memberIds).map((user_id) => ({ user_id, role_id: ROLE.ADMIN })) },
    },
    include: { team: { select: { id: true, name: true } } },
  });
  return Response.json(project, { status: 201 });
});
