import { prisma } from './prisma';
import { badRequest } from './api';
import { PERMISSIONS, type PermissionKey } from '@/app/lib/roles';

/** Rol sistem rolü ya da bu ekibe ait özel bir rol değilse 400 fırlatır. */
export async function assertRoleUsableInTeam(roleId: number, teamId: number) {
  const role = await prisma.role.findFirst({
    where: { id: roleId, OR: [{ team_id: null }, { team_id: teamId }] },
  });
  if (!role) throw badRequest('Geçersiz rol');
  return role;
}

export function parsePermissionKeys(value: unknown): PermissionKey[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) throw badRequest('Geçersiz yetki listesi');
  const keys = new Set<PermissionKey>();
  for (const key of value) {
    if (typeof key !== 'string' || !(key in PERMISSIONS)) throw badRequest(`Bilinmeyen yetki: ${String(key)}`);
    keys.add(key as PermissionKey);
  }
  return Array.from(keys);
}

export async function permissionIds(keys: PermissionKey[]): Promise<number[]> {
  if (keys.length === 0) return [];
  const rows = await prisma.permission.findMany({ where: { permission_key: { in: keys } }, select: { id: true } });
  return rows.map((r) => r.id);
}

export const roleWithPermissionKeys = {
  include: { role_permissions: { include: { permission: { select: { permission_key: true } } } } },
} as const;

export function serializeRole(role: {
  id: number;
  name: string;
  team_id: number | null;
  role_permissions: { permission: { permission_key: string } }[];
}) {
  return {
    id: role.id,
    name: role.name,
    team_id: role.team_id,
    is_system: role.team_id === null,
    permissions: role.role_permissions.map((rp) => rp.permission.permission_key),
  };
}
