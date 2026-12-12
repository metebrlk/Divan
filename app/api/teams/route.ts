import { randomBytes } from 'crypto';
import { prisma } from '@/app/lib/server/prisma';
import { authed, readJson, requiredText, text } from '@/app/lib/server/api';
import { getTeamAccess } from '@/app/lib/server/access';
import { ROLE } from '@/app/lib/roles';

function newTeamCode() {
  return 'TEAM-' + randomBytes(4).toString('hex').toUpperCase();
}

// GET /api/teams — oturumdaki kullanıcının üyesi olduğu ekipler
export const GET = authed(async (_request, { session }) => {
  const teams = await prisma.team.findMany({
    where: { deleted_at: null, members: { some: { user_id: session.userId } } },
    include: {
      creator: { select: { id: true, name: true } },
      members: {
        include: {
          user: { select: { id: true, name: true, email: true } },
          role: { select: { id: true, name: true } },
        },
        orderBy: { joined_at: 'asc' },
      },
      _count: { select: { projects: { where: { deleted_at: null } } } },
    },
    orderBy: { created_at: 'desc' },
  });

  return Promise.all(
    teams.map(async (team) => {
      const access = await getTeamAccess(session.userId, team.id);
      return {
        ...team,
        my_role_id: access?.roleId ?? null,
        my_permissions: access ? Array.from(access.permissions) : [],
      };
    }),
  );
});

// POST /api/teams — yeni ekip; oluşturan kişi Yönetici olur
export const POST = authed(async (request, { session }) => {
  const body = await readJson(request);
  const name = requiredText(body.name, 'Ekip adı', 80);
  const description = text(body.description, { max: 500, field: 'Açıklama' });

  const team = await prisma.team.create({
    data: {
      name,
      description,
      team_code: newTeamCode(),
      created_by: session.userId,
      members: { create: { user_id: session.userId, role_id: ROLE.ADMIN } },
    },
  });
  return Response.json(team, { status: 201 });
});
