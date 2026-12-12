import type { Prisma } from '@prisma/client';
import { prisma } from './prisma';
import { forbidden, notFound } from './api';
import { ALL_PERMISSIONS, ROLE, type PermissionKey } from '@/app/lib/roles';

// ═══════════════════════════════════════════════════════════════
// Yetkilendirme katmanı. Bütün API route'ları "bu kullanıcı bu kaynağı
// görebilir mi / bu işlemi yapabilir mi" sorusunu buradan sorar.
//
// Kurallar:
//  • Ekip: yalnızca üyeler görür. Yetkiler üyenin ekip rolünden gelir.
//  • Proje: (1) projeye doğrudan eklenmiş üyeler kendi proje rolleriyle,
//    (2) sahibi olan ekibin Yöneticileri tam yetkiyle,
//    (3) proje "public" ise sahibi ekibin veya misafir ekiplerin (Kısıtlı
//        olmayan) üyeleri İzleyici olarak erişir.
//  • Yönetici rolü (id=1) her zaman tüm yetkilere sahiptir.
// ═══════════════════════════════════════════════════════════════

const roleWithPermissions = {
  include: { role_permissions: { include: { permission: true } } },
} satisfies Prisma.RoleDefaultArgs;

type RoleWithPermissions = Prisma.RoleGetPayload<typeof roleWithPermissions>;

function permissionsOf(role: RoleWithPermissions | null | undefined): Set<string> {
  if (!role) return new Set();
  if (role.id === ROLE.ADMIN) return new Set(ALL_PERMISSIONS);
  return new Set(role.role_permissions.map((rp) => rp.permission.permission_key));
}

export interface AccessInfo {
  roleId: number;
  roleName: string;
  permissions: Set<string>;
}

export function serializeAccess(access: AccessInfo) {
  return { role_id: access.roleId, role_name: access.roleName, permissions: Array.from(access.permissions) };
}

// ─── Ekip ─────────────────────────────────────────────────────

export async function getTeamAccess(userId: number, teamId: number): Promise<AccessInfo | null> {
  const membership = await prisma.teamMember.findFirst({
    where: { team_id: teamId, user_id: userId, team: { deleted_at: null } },
    include: { role: roleWithPermissions },
  });
  if (!membership) return null;
  return { roleId: membership.role_id, roleName: membership.role.name, permissions: permissionsOf(membership.role) };
}

/** Kullanıcı ekibin üyesi değilse 404 fırlatır (ekibin varlığı sızdırılmaz). */
export async function requireTeamMember(userId: number, teamId: number): Promise<AccessInfo> {
  const access = await getTeamAccess(userId, teamId);
  if (!access) throw notFound('Ekip bulunamadı');
  return access;
}

export async function requireTeamPermission(userId: number, teamId: number, permission: PermissionKey): Promise<AccessInfo> {
  const access = await requireTeamMember(userId, teamId);
  if (!access.permissions.has(permission)) throw forbidden();
  return access;
}

// ─── Proje ────────────────────────────────────────────────────

export async function getProjectAccess(userId: number, projectId: number): Promise<(AccessInfo & { teamId: number }) | null> {
  const project = await prisma.project.findFirst({
    where: { id: projectId, deleted_at: null, team: { deleted_at: null } },
    select: {
      team_id: true,
      visibility: true,
      members: { where: { user_id: userId }, include: { role: roleWithPermissions } },
      guest_teams: { select: { team_id: true } },
    },
  });
  if (!project) return null;

  const ownerMembership = await prisma.teamMember.findUnique({
    where: { team_id_user_id: { team_id: project.team_id, user_id: userId } },
    include: { role: roleWithPermissions },
  });

  if (ownerMembership?.role_id === ROLE.ADMIN) {
    return { teamId: project.team_id, roleId: ROLE.ADMIN, roleName: 'Yönetici', permissions: new Set(ALL_PERMISSIONS) };
  }

  // Projeye doğrudan eklenen kişinin proje rolü, ekip rolünün önüne geçer.
  const direct = project.members[0];
  if (direct && direct.role_id !== ROLE.RESTRICTED) {
    return { teamId: project.team_id, roleId: direct.role_id, roleName: direct.role.name, permissions: permissionsOf(direct.role) };
  }
  if (project.visibility !== 'public') return null;

  // Açık projede sahip ekibin üyeleri ekip rolleriyle çalışır.
  if (ownerMembership && ownerMembership.role_id !== ROLE.RESTRICTED) {
    return {
      teamId: project.team_id,
      roleId: ownerMembership.role_id,
      roleName: ownerMembership.role.name,
      permissions: permissionsOf(ownerMembership.role),
    };
  }

  // Misafir ekiplerin üyeleri en fazla "Üye" yetkisiyle katılır.
  const guest = await prisma.teamMember.findFirst({
    where: {
      user_id: userId,
      team_id: { in: project.guest_teams.map((g) => g.team_id) },
      role_id: { not: ROLE.RESTRICTED },
      team: { deleted_at: null },
    },
    include: { role: roleWithPermissions },
    orderBy: { role_id: 'asc' },
  });
  if (guest) {
    if (guest.role_id === ROLE.ADMIN || guest.role_id === ROLE.MANAGER) {
      const member = await prisma.role.findUniqueOrThrow({ where: { id: ROLE.MEMBER }, ...roleWithPermissions });
      return { teamId: project.team_id, roleId: ROLE.MEMBER, roleName: member.name, permissions: permissionsOf(member) };
    }
    return { teamId: project.team_id, roleId: guest.role_id, roleName: guest.role.name, permissions: permissionsOf(guest.role) };
  }

  return null;
}

export async function requireProjectAccess(userId: number, projectId: number) {
  const access = await getProjectAccess(userId, projectId);
  if (!access) throw notFound('Proje bulunamadı');
  return access;
}

export async function requireProjectPermission(userId: number, projectId: number, permission: PermissionKey) {
  const access = await requireProjectAccess(userId, projectId);
  if (!access.permissions.has(permission)) throw forbidden();
  return access;
}

/** getProjectAccess ile aynı kuralların liste sorguları için Prisma karşılığı. */
export function visibleProjectsWhere(userId: number): Prisma.ProjectWhereInput {
  const activeMember = { some: { user_id: userId, role_id: { not: ROLE.RESTRICTED } } };
  return {
    deleted_at: null,
    team: { deleted_at: null },
    OR: [
      { members: activeMember },
      { team: { members: { some: { user_id: userId, role_id: ROLE.ADMIN } } } },
      { visibility: 'public', team: { members: activeMember } },
      { visibility: 'public', guest_teams: { some: { team: { deleted_at: null, members: activeMember } } } },
    ],
  };
}

// ─── Görev ────────────────────────────────────────────────────

/** Görevi ve görevin projesindeki erişimi döndürür; görünmüyorsa 404. */
export async function requireTaskAccess(userId: number, taskId: number) {
  const task = await prisma.task.findFirst({ where: { id: taskId, deleted_at: null } });
  if (!task) throw notFound('Görev bulunamadı');
  const access = await getProjectAccess(userId, task.project_id);
  if (!access) throw notFound('Görev bulunamadı');
  return { task, access };
}

// ─── Toplantı ─────────────────────────────────────────────────

/** Toplantıyı yalnızca oluşturan ve katılımcılar görebilir. */
export async function requireMeetingAccess(userId: number, meetingId: number) {
  const meeting = await prisma.meeting.findFirst({
    where: {
      id: meetingId,
      OR: [{ created_by: userId }, { participants: { some: { user_id: userId } } }],
    },
  });
  if (!meeting) throw notFound('Toplantı bulunamadı');
  return meeting;
}

// ─── Kullanıcılar arası görünürlük ────────────────────────────

/** İki kullanıcı ortak bir ekipte mi? (profil görüntüleme ve davet araması için) */
export async function shareATeam(userId: number, otherUserId: number): Promise<boolean> {
  if (userId === otherUserId) return true;
  const count = await prisma.teamMember.count({
    where: {
      user_id: otherUserId,
      team: { deleted_at: null, members: { some: { user_id: userId } } },
    },
  });
  return count > 0;
}
