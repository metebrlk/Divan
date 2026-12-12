import { prisma } from '@/app/lib/server/prisma';
import { authed, badRequest, forbidden, optionalId, readJson, toId } from '@/app/lib/server/api';
import { getProjectAccess, getTeamAccess } from '@/app/lib/server/access';
import { appBaseUrl, assertInvitableRole, inviteExpiry, newInviteToken } from '@/app/lib/server/invitations';

// POST /api/invitations — paylaşılabilir davet bağlantısı oluştur (ekip ya da ekip + proje)
export const POST = authed(async (request, { session }) => {
  const body = await readJson(request);
  const teamId = toId(body.teamId, 'ekip');
  const projectId = optionalId(body.projectId, 'proje');
  const roleId = toId(body.roleId, 'rol');
  const maxUses = body.maxUses === undefined ? 1 : Number(body.maxUses);
  if (!Number.isInteger(maxUses) || maxUses < 1 || maxUses > 100) {
    throw badRequest('Kullanım sınırı 1 ile 100 arasında olmalı.');
  }

  // Ekip daveti için ekipte, proje daveti için projede "member.invite" yetkisi gerekir
  let actor = await getTeamAccess(session.userId, teamId);
  if (projectId) {
    const project = await prisma.project.findFirst({ where: { id: projectId, team_id: teamId, deleted_at: null } });
    if (!project) throw badRequest('Proje bu ekibe ait değil.');
    const projectAccess = await getProjectAccess(session.userId, projectId);
    if (projectAccess?.permissions.has('member.invite')) actor = projectAccess;
  }
  if (!actor?.permissions.has('member.invite')) throw forbidden('Davet oluşturma yetkiniz yok.');

  await assertInvitableRole(actor, roleId, teamId);

  const invitation = await prisma.invitation.create({
    data: {
      team_id: teamId,
      project_id: projectId,
      invited_by: session.userId,
      role_id: roleId,
      max_uses: maxUses,
      token: newInviteToken(),
      expires_at: inviteExpiry(),
    },
    select: { id: true, token: true, max_uses: true, expires_at: true },
  });

  return Response.json(
    { ...invitation, inviteUrl: `${appBaseUrl(request)}/invite/${invitation.token}` },
    { status: 201 },
  );
});
