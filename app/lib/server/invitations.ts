import { randomBytes } from 'crypto';
import { prisma } from './prisma';
import { badRequest, forbidden } from './api';
import type { AccessInfo } from './access';
import { assertRoleUsableInTeam } from './team-roles';
import { notify, teamAdminIds } from './notify';
import { canAssignRole } from '@/app/lib/roles';

export const INVITE_TTL_DAYS = 7;

export function newInviteToken() {
  return randomBytes(32).toString('hex');
}

export function inviteExpiry() {
  return new Date(Date.now() + INVITE_TTL_DAYS * 24 * 60 * 60 * 1000);
}

/** Davetle verilecek rolün geçerli ve davet edenin verebileceği bir rol olduğunu doğrular. */
export async function assertInvitableRole(actor: AccessInfo, roleId: number, teamId: number) {
  const role = await assertRoleUsableInTeam(roleId, teamId);
  if (!canAssignRole(actor.roleId, roleId)) {
    throw forbidden('Kendi rolünüzden daha yetkili bir rolle davet oluşturamazsınız.');
  }
  return role;
}

export function appBaseUrl(request: Request): string {
  if (process.env.NEXT_PUBLIC_APP_URL) return process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, '');
  const url = new URL(request.url);
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host') || url.host;
  const proto = request.headers.get('x-forwarded-proto') || url.protocol.replace(':', '');
  return `${proto}://${host}`;
}

/** Kullanıcıyı davetin ekibine (ve varsa projesine) ekler; yöneticileri bilgilendirir. */
export async function joinFromInvitation(
  invitation: { id: number; team_id: number; project_id: number | null; role_id: number },
  user: { id: number; name: string },
) {
  const team = await prisma.team.findFirst({ where: { id: invitation.team_id, deleted_at: null } });
  if (!team) throw badRequest('Bu davetin ekibi artık mevcut değil.');

  const existingTeamMember = await prisma.teamMember.findUnique({
    where: { team_id_user_id: { team_id: team.id, user_id: user.id } },
  });

  await prisma.$transaction(async (tx) => {
    if (!existingTeamMember) {
      await tx.teamMember.create({ data: { team_id: team.id, user_id: user.id, role_id: invitation.role_id } });
    }
    if (invitation.project_id) {
      await tx.projectMember.upsert({
        where: { project_id_user_id: { project_id: invitation.project_id, user_id: user.id } },
        create: { project_id: invitation.project_id, user_id: user.id, role_id: invitation.role_id },
        update: {},
      });
    }
  });

  if (!existingTeamMember) {
    await notify(
      await teamAdminIds(team.id),
      {
        content: `${user.name}, "${team.name}" ekibine katıldı.`,
        type: 'team_member_joined',
        entityType: 'team',
        entityId: team.id,
      },
      user.id,
    );
  }
  return { teamId: team.id, projectId: invitation.project_id, alreadyMember: !!existingTeamMember };
}
