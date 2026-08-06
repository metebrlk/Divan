import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { hasTeamPermission } from '@/app/lib/permissions';

// Helper function to check role hierarchy
// Admin(1) can kick/update everyone except Admin(1)
// Manager(2) can kick/update Member(3), Viewer(4), Restricted(5)
// Member(3) can kick/update Viewer(4), Restricted(5)
// Viewer(4) and Restricted(5) cannot kick/update anyone
function canManageRole(currentUserRoleId: number, targetUserRoleId: number) {
  if (currentUserRoleId === 1) return targetUserRoleId > 1; // Admin can manage >1
  if (currentUserRoleId === 2) return targetUserRoleId > 2; // Manager can manage >2
  if (currentUserRoleId === 3) return targetUserRoleId > 3; // Member can manage >3
  return false;
}

// POST /api/teams/[id]/members — Add member to team
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const teamId = parseInt(id);
    const { user_id, role_id, current_user_id } = await request.json();

    if (isNaN(teamId) || !user_id || !current_user_id) {
      return NextResponse.json(
        { error: 'Team ID, user ID and current_user_id are required.' },
        { status: 400 }
      );
    }

    const hasPerm = await hasTeamPermission(Number(current_user_id), teamId, 'member.invite');
    if (!hasPerm) {
      return NextResponse.json({ error: 'Takıma üye davet etme yetkiniz yok.' }, { status: 403 });
    }

    const team = await prisma.team.findFirst({
      where: { id: teamId, deleted_at: null },
    });
    if (!team) {
      return NextResponse.json({ error: 'Team not found.' }, { status: 404 });
    }

    const existingMember = await prisma.teamMember.findUnique({
      where: { team_id_user_id: { team_id: teamId, user_id } },
    });
    if (existingMember) {
      return NextResponse.json(
        { error: 'User is already a member of this team.' },
        { status: 409 }
      );
    }

    const member = await prisma.teamMember.create({
      data: {
        team_id: teamId,
        user_id,
        role_id: role_id || 3, // Default: Member
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
        role: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json(member, { status: 201 });
  } catch (error) {
    console.error('Team members POST error:', error);
    return NextResponse.json(
      { error: 'Error adding member.' },
      { status: 500 }
    );
  }
}

// PUT /api/teams/[id]/members — Update member role
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const teamId = parseInt(id);
    const { target_user_id, current_user_id, new_role_id } = await request.json();

    if (!target_user_id || !current_user_id || !new_role_id) {
      return NextResponse.json({ error: 'Eksik parametreler' }, { status: 400 });
    }

    const currentUserMember = await prisma.teamMember.findUnique({
      where: { team_id_user_id: { team_id: teamId, user_id: Number(current_user_id) } }
    });
    const targetUserMember = await prisma.teamMember.findUnique({
      where: { team_id_user_id: { team_id: teamId, user_id: Number(target_user_id) } }
    });

    if (!currentUserMember || !targetUserMember) {
      return NextResponse.json({ error: 'Kullanıcı ekipte bulunamadı' }, { status: 404 });
    }

    const hasPerm = await hasTeamPermission(Number(current_user_id), teamId, 'member.role_change');
    if (!hasPerm) {
      return NextResponse.json({ error: 'Üye rolünü değiştirme yetkiniz yok' }, { status: 403 });
    }
    
    // Fallback hierarchy check
    if (!canManageRole(currentUserMember.role_id, targetUserMember.role_id)) {
      return NextResponse.json({ error: 'Bu kişinin yetkisini değiştirmek için hiyerarşik izniniz yok' }, { status: 403 });
    }
    // Admins cannot be created by non-admins
    if (Number(new_role_id) === 1 && currentUserMember.role_id !== 1) {
      return NextResponse.json({ error: 'Yönetici yetkisi vermeye izniniz yok' }, { status: 403 });
    }

    const updated = await prisma.teamMember.update({
      where: { team_id_user_id: { team_id: teamId, user_id: Number(target_user_id) } },
      data: { role_id: Number(new_role_id) }
    });

    if (Number(target_user_id) !== Number(current_user_id)) {
      const creator = await prisma.user.findUnique({ where: { id: Number(current_user_id) } });
      const roleDoc = await prisma.role.findUnique({ where: { id: currentUserMember.role_id } });
      const creatorName = creator?.name ? `${creator.name} (${roleDoc?.name || 'Yönetici'})` : `Bir yönetici`;
      
      const targetRoleDoc = await prisma.role.findUnique({ where: { id: Number(new_role_id) } });
      const targetRoleName = targetRoleDoc?.name || 'Üye';
      
      const teamData = await prisma.team.findUnique({ where: { id: teamId } });

      await prisma.notification.create({
        data: {
          user_id: Number(target_user_id),
          content: `${creatorName} ${teamData?.name || 'bir'} ekibindeki rolünüzü "${targetRoleName}" olarak değiştirdi.`,
          type: 'team_assigned',
          related_entity_type: 'team',
          related_entity_id: teamId,
          email_sent: true
        }
      });
    }

    return NextResponse.json({ success: true, member: updated });
  } catch (error) {
    console.error('Team members PUT error:', error);
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 });
  }
}

// DELETE /api/teams/[id]/members — Remove member from team
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const teamId = parseInt(id);
    const url = new URL(request.url);
    const targetUserId = url.searchParams.get('target_user_id');
    const currentUserId = url.searchParams.get('current_user_id');

    if (!targetUserId || !currentUserId) {
      return NextResponse.json({ error: 'Eksik parametreler' }, { status: 400 });
    }

    const currentUserMember = await prisma.teamMember.findUnique({
      where: { team_id_user_id: { team_id: teamId, user_id: Number(currentUserId) } }
    });
    const targetUserMember = await prisma.teamMember.findUnique({
      where: { team_id_user_id: { team_id: teamId, user_id: Number(targetUserId) } }
    });

    if (!currentUserMember || !targetUserMember) {
      return NextResponse.json({ error: 'Kullanıcı ekipte bulunamadı' }, { status: 404 });
    }

    const hasPerm = await hasTeamPermission(Number(currentUserId), teamId, 'member.remove');
    if (!hasPerm) {
      return NextResponse.json({ error: 'Bu kişiyi ekipten atmaya yetkiniz yok (Yetki eksik)' }, { status: 403 });
    }

    if (!canManageRole(currentUserMember.role_id, targetUserMember.role_id)) {
      return NextResponse.json({ error: 'Bu kişiyi ekipten atmaya hiyerarşik izniniz yok' }, { status: 403 });
    }

    await prisma.teamMember.delete({
      where: { team_id_user_id: { team_id: teamId, user_id: Number(targetUserId) } }
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Team members DELETE error:', error);
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 });
  }
}
