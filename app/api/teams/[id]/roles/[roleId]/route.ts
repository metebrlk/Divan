import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { hasTeamPermission } from '@/app/lib/permissions';

// PUT /api/teams/[id]/roles/[roleId] — Rolün adını veya yetkilerini günceller
export async function PUT(request: Request, { params }: { params: Promise<{ id: string, roleId: string }> }) {
  try {
    const { id, roleId } = await params;
    const teamId = Number(id);
    const rId = Number(roleId);

    if (!teamId || !rId) return NextResponse.json({ error: 'Geçersiz parametreler' }, { status: 400 });

    const body = await request.json();
    const { name, permissions } = body;
    const { headers } = request;
    const userIdHeader = headers.get('x-user-id');
    const currentUser = userIdHeader ? { id: Number(userIdHeader) } : null;
    const { searchParams } = new URL(request.url);
    const userId = currentUser ? currentUser.id : Number(searchParams.get('userId'));

    if (!userId) {
      return NextResponse.json({ error: 'Yetkisiz işlem' }, { status: 401 });
    }

    const hasPermission = await hasTeamPermission(userId, teamId, 'member.role_change');
    if (!hasPermission) {
      return NextResponse.json({ error: 'Rol düzenleme yetkiniz yok' }, { status: 403 });
    }

    // Sadece takıma özel (team_id'si olan) roller güncellenebilir (Artık hepsi takıma özel)
    const existingRole = await prisma.role.findUnique({ where: { id: rId } });
    if (!existingRole || existingRole.team_id !== teamId) {
      return NextResponse.json({ error: 'Bu rol güncellenemez' }, { status: 403 });
    }

    const updateData: any = {};
    if (name) updateData.name = name.trim();

    // İzinler değiştiyse, eski izinleri silip yenilerini ekle
    if (permissions && Array.isArray(permissions)) {
      
      // GÜVENLİK 2: Eğer yetkiler değiştiriliyorsa ve "member.role_change" yetkisi KALDIRILIYORSA
      if (!permissions.includes('member.role_change')) {
        const rolePerms = await prisma.rolePermission.findMany({ where: { role_id: rId }, include: { permission: true } });
        const hadRoleChangePerm = rolePerms.some(rp => rp.permission.permission_key === 'member.role_change');
        
        if (hadRoleChangePerm) {
          // Find other roles in the team that have member.role_change
          const otherRolesWithPerm = await prisma.rolePermission.count({
            where: {
              permission: { permission_key: 'member.role_change' },
              role: { team_id: teamId, id: { not: rId } }
            }
          });

          if (otherRolesWithPerm === 0) {
             return NextResponse.json({ error: 'Bu işlem ekibi yöneticisiz bırakacağı için engellendi. Lütfen önce başka bir role üye yönetimi yetkisi verin.' }, { status: 400 });
          }
        }
      }

      const dbPerms = await prisma.permission.findMany({
        where: { permission_key: { in: permissions } }
      });
      const permissionIds = dbPerms.map(p => p.id);

      updateData.role_permissions = {
        deleteMany: {},
        create: permissionIds.map(pid => ({ permission_id: pid }))
      };
    }

    const updatedRole = await prisma.role.update({
      where: { id: rId },
      data: updateData,
      include: {
        role_permissions: {
          include: { permission: true }
        }
      }
    });

    return NextResponse.json(updatedRole);
  } catch (error) {
    console.error('Role update error:', error);
    return NextResponse.json({ error: 'Rol güncellenemedi' }, { status: 500 });
  }
}

// DELETE /api/teams/[id]/roles/[roleId] — Rolü siler (ve ilgili kullanıcılardan kaldırır)
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string, roleId: string }> }) {
  try {
    const { id, roleId } = await params;
    const teamId = Number(id);
    const rId = Number(roleId);

    if (!teamId || !rId) return NextResponse.json({ error: 'Geçersiz parametreler' }, { status: 400 });

    const { headers } = request;
    const userIdHeader = headers.get('x-user-id');
    const currentUser = userIdHeader ? { id: Number(userIdHeader) } : null;
    const { searchParams } = new URL(request.url);
    const userId = currentUser ? currentUser.id : Number(searchParams.get('userId'));

    if (!userId) {
      return NextResponse.json({ error: 'Yetkisiz işlem' }, { status: 401 });
    }

    const hasPermission = await hasTeamPermission(userId, teamId, 'member.role_change');
    if (!hasPermission) {
      return NextResponse.json({ error: 'Rol silme yetkiniz yok' }, { status: 403 });
    }

    const existingRole = await prisma.role.findUnique({ where: { id: rId } });
    if (!existingRole || existingRole.team_id !== teamId) {
      return NextResponse.json({ error: 'Bu rol silinemez' }, { status: 403 });
    }

    // GÜVENLİK 1: Eğer rolde kayıtlı kullanıcı varsa silmeye izin verme
    const membersCount = await prisma.teamMember.count({ where: { role_id: rId } });
    const projectMembersCount = await prisma.projectMember.count({ where: { role_id: rId } });
    if (membersCount > 0 || projectMembersCount > 0) {
      return NextResponse.json({ error: 'Bu role atanmış kullanıcılar var. Rolü silmeden önce kullanıcıların rolünü değiştirin.' }, { status: 400 });
    }

    // GÜVENLİK 2: Eğer silinmek istenen rol "member.role_change" yetkisine sahipse, ekipte bu yetkiye sahip BİR BAŞKA rol olup olmadığını kontrol et
    const rolePerms = await prisma.rolePermission.findMany({ where: { role_id: rId }, include: { permission: true } });
    const hasRoleChangePerm = rolePerms.some(rp => rp.permission.permission_key === 'member.role_change');
    
    if (hasRoleChangePerm) {
      // Find other roles in the team that have member.role_change
      const otherRolesWithPerm = await prisma.rolePermission.count({
        where: {
          permission: { permission_key: 'member.role_change' },
          role: { team_id: teamId, id: { not: rId } }
        }
      });

      if (otherRolesWithPerm === 0) {
         return NextResponse.json({ error: 'Bu işlem ekibi yöneticisiz bırakacağı için engellendi. Lütfen önce başka bir role üye yönetimi yetkisi verin.' }, { status: 400 });
      }
    }

    await prisma.role.delete({
      where: { id: rId }
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Role delete error:', error);
    return NextResponse.json({ error: 'Rol silinemedi' }, { status: 500 });
  }
}
