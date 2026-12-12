import { prisma } from '@/app/lib/server/prisma';
import { authed, conflict, forbidden, readJson, requiredText, toId } from '@/app/lib/server/api';
import { requireTeamMember, requireTeamPermission } from '@/app/lib/server/access';
import { parsePermissionKeys, permissionIds, roleWithPermissionKeys, serializeRole } from '@/app/lib/server/team-roles';
import { ROLE } from '@/app/lib/roles';

type Params = { id: string };

// GET /api/teams/[id]/roles — sistem rolleri + ekibe özel roller
export const GET = authed<Params>(async (_request, { session, params }) => {
  const teamId = toId(params.id, 'ekip ID');
  await requireTeamMember(session.userId, teamId);
  const roles = await prisma.role.findMany({
    where: { OR: [{ team_id: null }, { team_id: teamId }] },
    ...roleWithPermissionKeys,
    orderBy: [{ team_id: { sort: 'asc', nulls: 'first' } }, { id: 'asc' }],
  });
  return roles.map(serializeRole);
});

// POST /api/teams/[id]/roles — ekibe özel rol oluştur
export const POST = authed<Params>(async (request, { session, params }) => {
  const teamId = toId(params.id, 'ekip ID');
  const actor = await requireTeamPermission(session.userId, teamId, 'member.role_change');
  const body = await readJson(request);
  const name = requiredText(body.name, 'Rol adı', 40);
  const keys = parsePermissionKeys(body.permissions);

  // Kimse kendisinde olmayan bir yetkiyi içeren rol tanımlayamaz
  if (actor.roleId !== ROLE.ADMIN && keys.some((k) => !actor.permissions.has(k))) {
    throw forbidden('Sahip olmadığınız yetkileri içeren bir rol oluşturamazsınız.');
  }
  const duplicate = await prisma.role.findFirst({
    where: { name: { equals: name, mode: 'insensitive' }, OR: [{ team_id: null }, { team_id: teamId }] },
  });
  if (duplicate) throw conflict('Bu isimde bir rol zaten var.');

  const role = await prisma.role.create({
    data: {
      name,
      team_id: teamId,
      role_permissions: { create: (await permissionIds(keys)).map((permission_id) => ({ permission_id })) },
    },
    ...roleWithPermissionKeys,
  });
  return Response.json(serializeRole(role), { status: 201 });
});
