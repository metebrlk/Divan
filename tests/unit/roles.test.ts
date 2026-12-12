import { describe, expect, it } from 'vitest';
import { ALL_PERMISSIONS, canAssignRole, canManageRole, ROLE, roleRank, SYSTEM_ROLES } from '@/app/lib/roles';

describe('rol hiyerarşisi', () => {
  it('ekibe özel roller Üye seviyesinde sayılır', () => {
    expect(roleRank(42)).toBe(ROLE.MEMBER);
    expect(roleRank(ROLE.VIEWER)).toBe(ROLE.VIEWER);
  });

  it('yalnızca kendinden alt seviyedekileri yönetebilir', () => {
    expect(canManageRole(ROLE.ADMIN, ROLE.MANAGER)).toBe(true);
    expect(canManageRole(ROLE.MANAGER, ROLE.MANAGER)).toBe(false);
    expect(canManageRole(ROLE.MANAGER, ROLE.ADMIN)).toBe(false);
    expect(canManageRole(ROLE.MEMBER, ROLE.VIEWER)).toBe(true);
    expect(canManageRole(ROLE.VIEWER, ROLE.RESTRICTED)).toBe(false);
  });

  it('Yönetici rolünü yalnızca Yönetici verebilir', () => {
    expect(canAssignRole(ROLE.ADMIN, ROLE.ADMIN)).toBe(true);
    expect(canAssignRole(ROLE.MANAGER, ROLE.ADMIN)).toBe(false);
    expect(canAssignRole(ROLE.MANAGER, ROLE.MANAGER)).toBe(true);
    expect(canAssignRole(ROLE.MEMBER, ROLE.MANAGER)).toBe(false);
    expect(canAssignRole(ROLE.MEMBER, 42)).toBe(true);
  });

  it('sistem rollerinin yetkileri tanımlı izinlerden oluşur', () => {
    const admin = SYSTEM_ROLES.find((r) => r.id === ROLE.ADMIN)!;
    expect(admin.permissions.sort()).toEqual([...ALL_PERMISSIONS].sort());
    for (const role of SYSTEM_ROLES) for (const p of role.permissions) expect(ALL_PERMISSIONS).toContain(p);
    expect(SYSTEM_ROLES.find((r) => r.id === ROLE.VIEWER)!.permissions).toHaveLength(0);
  });
});
