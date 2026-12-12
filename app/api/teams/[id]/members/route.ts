import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { getUserFromRequest, unauthorizedResponse } from '@/app/lib/auth';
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
    const authUser = await getUserFromRequest(request);
    if (!authUser) return unauthorizedResponse();
    const current_user_id = authUser.userId;

    const { user_id, role_id } = await request.json();

    if (isNaN(teamId) || !user_id) {
      return NextResponse.json(
        { error: 'Team ID and user ID are required.' },
        { status: 400 }
      );
    }

    const hasPerm = await hasTeamPermission(current_user_id, teamId, 'member.invite');
    if (!hasPerm) {
      return NextResponse.json({ error: 'Takıma üye davet etme yetkiniz yok.' }, { status: 403 });
    }

    // Admin rolü yalnızca Admin'ler tarafından verilebilir (PUT ile aynı kural)
    if (Number(role_id) === 1) {
      const currentMember = await prisma.teamMember.findUnique({
        where: { team_id_user_id: { team_id: teamId, user_id: current_user_id } }
      });
      if (currentMember?.role_id !== 1) {
        return NextResponse.json({ error: 'Yönetici yetkisi vermeye izniniz yok' }, { status: 403 });
      }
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

    // Notify admins
    const teamAdmins = await prisma.teamMember.findMany({
      where: {
        team_id: teamId,
        role: { name: { in: ['Admin', 'Yönetici'] } }
      }
    });

    for (const admin of teamAdmins) {
      if (admin.user_id !== current_user_id && admin.user_id !== user_id) {
        await prisma.notification.create({
          data: {
            user_id: admin.user_id,
            content: `${member.user.name || 'Bir kullanıcı'} adlı kişi "${team.name}" ekibine katıldı.`,
            type: 'team_member_joined',
            related_entity_type: 'team',
            related_entity_id: teamId,
            email_sent: false
          }
        });
      }
    }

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
    const authUser = await getUserFromRequest(request);
    if (!authUser) return unauthorizedResponse();
    const current_user_id = authUser.userId;

    const { target_user_id, new_role_id } = await request.json();

    if (!target_user_id || !new_role_id) {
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
    const authUser = await getUserFromRequest(request);
    if (!authUser) return unauthorizedResponse();
    const currentUserId = authUser.userId;

    const url = new URL(request.url);
    const targetUserId = url.searchParams.get('target_user_id');

    if (!targetUserId) {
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

    // Check permissions only if kicking someone else
    if (currentUserId !== Number(targetUserId)) {
      const hasPerm = await hasTeamPermission(Number(currentUserId), teamId, 'member.remove');
      if (!hasPerm) {
        return NextResponse.json({ error: 'Bu kişiyi ekipten atmaya yetkiniz yok (Yetki eksik)' }, { status: 403 });
      }

      if (!canManageRole(currentUserMember.role_id, targetUserMember.role_id)) {
        return NextResponse.json({ error: 'Bu kişiyi ekipten atmaya hiyerarşik izniniz yok' }, { status: 403 });
      }
    }

    // Cascading removals: Remove user from all projects, tasks, and meetings related to this team
    const teamProjects = await prisma.project.findMany({
      where: { team_id: teamId },
      select: { id: true }
    });
    const projectIds = teamProjects.map(p => p.id);

    if (projectIds.length > 0) {
      // 1. Remove from ProjectMembers
      await prisma.projectMember.deleteMany({
        where: {
          project_id: { in: projectIds },
          user_id: Number(targetUserId)
        }
      });

      // 2. Remove from TaskAssignee
      const tasksInProjects = await prisma.task.findMany({
        where: { project_id: { in: projectIds } },
        select: { id: true }
      });
      const taskIds = tasksInProjects.map(t => t.id);
      
      if (taskIds.length > 0) {
        await prisma.taskAssignee.deleteMany({
          where: {
            task_id: { in: taskIds },
            user_id: Number(targetUserId)
          }
        });
      }

      // 3. Remove from MeetingParticipant
      const meetingsInProjects = await prisma.meeting.findMany({
        where: { project_id: { in: projectIds } },
        select: { id: true }
      });
      const meetingIds = meetingsInProjects.map(m => m.id);

      if (meetingIds.length > 0) {
        await prisma.meetingParticipant.deleteMany({
          where: {
            meeting_id: { in: meetingIds },
            user_id: Number(targetUserId)
          }
        });
      }
    }

    await prisma.teamMember.delete({
      where: { team_id_user_id: { team_id: teamId, user_id: Number(targetUserId) } }
    });

    // Notify admins about the departure
    const teamAdmins = await prisma.teamMember.findMany({
      where: {
        team_id: teamId,
        role: { name: { in: ['Admin', 'Yönetici'] } }
      }
    });
    
    const leftUser = await prisma.user.findUnique({ where: { id: Number(targetUserId) } });
    const team = await prisma.team.findUnique({ where: { id: teamId } });

    for (const admin of teamAdmins) {
      if (admin.user_id !== Number(currentUserId) && admin.user_id !== Number(targetUserId)) {
        await prisma.notification.create({
          data: {
            user_id: admin.user_id,
            content: `${leftUser?.name || 'Bir kullanıcı'} adlı kişi "${team?.name}" ekibinden ${currentUserId === Number(targetUserId) ? 'ayrıldı' : 'çıkarıldı'}.`,
            type: 'team_member_left',
            related_entity_type: 'team',
            related_entity_id: teamId,
            email_sent: false
          }
        });
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Team members DELETE error:', error);
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 });
  }
}
