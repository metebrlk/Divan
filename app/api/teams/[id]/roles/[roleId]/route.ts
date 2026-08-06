import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';

// PUT /api/teams/[id]/roles/[roleId] — Rolün adını veya yetkilerini günceller
export async function PUT(request: Request, { params }: { params: Promise<{ id: string, roleId: string }> }) {
  try {
    const { id, roleId } = await params;
    const teamId = Number(id);
    const rId = Number(roleId);

    if (!teamId || !rId) return NextResponse.json({ error: 'Geçersiz parametreler' }, { status: 400 });

    const body = await request.json();
    const { name, permissions } = body;

    // Sadece takıma özel (team_id'si olan) roller güncellenebilir
    const existingRole = await prisma.role.findUnique({ where: { id: rId } });
    if (!existingRole || existingRole.team_id !== teamId) {
      return NextResponse.json({ error: 'Bu rol güncellenemez' }, { status: 403 });
    }

    const updateData: any = {};
    if (name) updateData.name = name.trim();

    // İzinler değiştiyse, eski izinleri silip yenilerini ekle
    if (permissions && Array.isArray(permissions)) {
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

    const existingRole = await prisma.role.findUnique({ where: { id: rId } });
    if (!existingRole || existingRole.team_id !== teamId) {
      return NextResponse.json({ error: 'Bu rol silinemez' }, { status: 403 });
    }

    // Role ait kullanıcıları "Üye (3)" veya "İzleyici (4)" rolüne çekmek daha güvenlidir
    // Ama `onDelete: SetNull` gibi bir kural olmadığı için CASCADE veritabanı kuralıyla Role silinirse
    // TeamMember ve ProjectMember kayıtları da silinebilir!
    // Bu yüzden role sahip olan kullanıcıları varsayılan role (3 - Üye) geçirelim:
    await prisma.teamMember.updateMany({
      where: { role_id: rId },
      data: { role_id: 3 }
    });
    
    await prisma.projectMember.updateMany({
      where: { role_id: rId },
      data: { role_id: 3 } // Projelerde ise İzleyici (4) ya da Üye (3) yapabiliriz
    });

    await prisma.role.delete({
      where: { id: rId }
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Role delete error:', error);
    return NextResponse.json({ error: 'Rol silinemedi' }, { status: 500 });
  }
}
