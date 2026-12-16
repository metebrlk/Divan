// Rol ve yetki tanımları. Hem sunucu hem istemci tarafından kullanılır,
// bu yüzden burada veritabanı erişimi yoktur.

/** Sistem rolleri. ID'ler sabittir ve seed tarafından bu değerlerle oluşturulur. */
export const ROLE = {
  ADMIN: 1,
  MANAGER: 2,
  MEMBER: 3,
  VIEWER: 4,
  RESTRICTED: 5,
} as const;

export const PERMISSIONS = {
  'task.create': 'Görev oluştur',
  'task.update': 'Görev düzenle',
  'task.delete': 'Görev sil',
  'task.assign': 'Görev ata',
  'project.create': 'Proje oluştur',
  'project.update': 'Proje düzenle',
  'project.delete': 'Proje sil',
  'member.invite': 'Üye davet et',
  'member.remove': 'Üye çıkar',
  'member.role_change': 'Rolleri yönet',
  'team.update': 'Ekibi düzenle',
  'team.delete': 'Ekibi sil',
  'meeting.create': 'Toplantı oluştur',
  'comment.create': 'Yorum yap',
  'attachment.upload': 'Bağlantı ekle',
} as const;

export type PermissionKey = keyof typeof PERMISSIONS;
export const ALL_PERMISSIONS = Object.keys(PERMISSIONS) as PermissionKey[];

export const SYSTEM_ROLES: { id: number; name: string; description: string; permissions: PermissionKey[] }[] = [
  {
    id: ROLE.ADMIN,
    name: 'Yönetici',
    description: 'Her şeye yetkili.',
    permissions: ALL_PERMISSIONS,
  },
  {
    id: ROLE.MANAGER,
    name: 'Proje Yöneticisi',
    description: 'Proje ve görevleri yönetir, üye davet eder.',
    permissions: [
      'task.create', 'task.update', 'task.delete', 'task.assign',
      'project.create', 'project.update',
      'member.invite', 'meeting.create', 'comment.create', 'attachment.upload',
    ],
  },
  {
    id: ROLE.MEMBER,
    name: 'Üye',
    description: 'Görev oluşturur ve günceller, yorum yapar.',
    permissions: ['task.create', 'task.update', 'comment.create', 'attachment.upload'],
  },
  {
    id: ROLE.VIEWER,
    name: 'İzleyici',
    description: 'Yalnızca görüntüler.',
    permissions: [],
  },
  {
    id: ROLE.RESTRICTED,
    name: 'Kısıtlı',
    description: 'Yalnızca açıkça eklendiği projeleri görür.',
    permissions: [],
  },
];

export const SYSTEM_ROLE_IDS: readonly number[] = SYSTEM_ROLES.map((r) => r.id);

export function isSystemRole(roleId: number): boolean {
  return SYSTEM_ROLE_IDS.includes(roleId);
}

/**
 * Hiyerarşi sırası: küçük sayı daha yetkili. Ekibe özel roller "Üye" seviyesinde sayılır.
 */
export function roleRank(roleId: number): number {
  return isSystemRole(roleId) ? roleId : ROLE.MEMBER;
}

/**
 * Bir kullanıcı, kendisinden daha alt seviyedeki birinin rolünü değiştirebilir veya onu çıkarabilir.
 * İzleyici ve Kısıtlı kimseyi yönetemez.
 */
export function canManageRole(actorRoleId: number, targetRoleId: number): boolean {
  const actor = roleRank(actorRoleId);
  if (actor > ROLE.MEMBER) return false;
  return roleRank(targetRoleId) > actor;
}

/** Bir kullanıcının başkasına verebileceği en yüksek rol: kendi seviyesi (Yönetici her rolü verebilir). */
export function canAssignRole(actorRoleId: number, roleIdToGrant: number): boolean {
  if (actorRoleId === ROLE.ADMIN) return true;
  return roleRank(roleIdToGrant) >= roleRank(actorRoleId) && roleIdToGrant !== ROLE.ADMIN;
}

export const TASK_STATUSES = ['todo', 'in_progress', 'review', 'done'] as const;
export const TASK_PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const;
export const TASK_RECURRENCES = ['daily', 'weekly', 'monthly'] as const;
export type TaskRecurrence = (typeof TASK_RECURRENCES)[number];
export type TaskStatus = (typeof TASK_STATUSES)[number];
export type TaskPriority = (typeof TASK_PRIORITIES)[number];
