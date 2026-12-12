import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { getUserFromRequest, unauthorizedResponse } from '@/app/lib/auth';
import { hasTeamPermission } from '@/app/lib/permissions';

// GET /api/teams/[id] — Team details
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const teamId = parseInt(id);

    if (isNaN(teamId)) {
      return NextResponse.json({ error: 'Invalid team ID.' }, { status: 400 });
    }

    const team = await prisma.team.findFirst({
      where: { id: teamId, deleted_at: null },
      include: {
        creator: { select: { id: true, name: true, email: true } },
        members: {
          include: {
            user: { select: { id: true, name: true, email: true } },
            role: { 
              include: {
                role_permissions: {
                  include: {
                    permission: true
                  }
                }
              }
            },
          },
        },
        projects: {
          where: { deleted_at: null },
          include: {
            creator: { select: { id: true, name: true } },
            _count: { select: { members: true } },
          },
          orderBy: { created_at: 'desc' },
        },
      },
    });

    if (!team) {
      return NextResponse.json({ error: 'Team not found.' }, { status: 404 });
    }

    return NextResponse.json(team);
  } catch (error) {
    console.error('Team GET error:', error);
    return NextResponse.json(
      { error: 'Error loading team details.' },
      { status: 500 }
    );
  }
}

// PUT /api/teams/[id] — Update team details
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const teamId = parseInt(id);

    if (isNaN(teamId)) {
      return NextResponse.json({ error: 'Invalid team ID.' }, { status: 400 });
    }

    const authUser = await getUserFromRequest(request);
    if (!authUser) return unauthorizedResponse();

    const { name } = await request.json();

    if (!name) {
      return NextResponse.json({ error: 'Name is required' }, { status: 400 });
    }

    const hasPerm = await hasTeamPermission(authUser.userId, teamId, 'team.update');

    if (!hasPerm) {
      return NextResponse.json({ error: 'Only members with team.update permission can edit team settings' }, { status: 403 });
    }

    const updatedTeam = await prisma.team.update({
      where: { id: teamId },
      data: { name },
    });

    return NextResponse.json(updatedTeam);
  } catch (error) {
    console.error('Team PUT error:', error);
    return NextResponse.json({ error: 'Error updating team' }, { status: 500 });
  }
}

// DELETE /api/teams/[id] — Delete team
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const teamId = parseInt(id);
    
    const authUser = await getUserFromRequest(request);
    if (!authUser) return unauthorizedResponse();

    if (isNaN(teamId)) {
      return NextResponse.json({ error: 'Invalid team ID' }, { status: 400 });
    }

    const hasPerm = await hasTeamPermission(authUser.userId, teamId, 'team.delete');

    if (!hasPerm) {
      return NextResponse.json({ error: 'Only members with team.delete permission can delete the team' }, { status: 403 });
    }

    const now = new Date();

    // 1. Get all active projects belonging to this team
    const teamProjects = await prisma.project.findMany({
      where: { team_id: teamId, deleted_at: null },
      select: { id: true }
    });
    const projectIds = teamProjects.map(p => p.id);

    // 2. Cascade: soft delete all tasks in those projects
    if (projectIds.length > 0) {
      await prisma.task.updateMany({
        where: { project_id: { in: projectIds }, deleted_at: null },
        data: { deleted_at: now }
      });
    }

    // 3. Cascade: soft delete all projects belonging to this team
    await prisma.project.updateMany({
      where: { team_id: teamId, deleted_at: null },
      data: { deleted_at: now }
    });

    // 4. Soft delete the team itself
    await prisma.team.update({
      where: { id: teamId },
      data: { deleted_at: now }
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Team DELETE error:', error);
    return NextResponse.json({ error: 'Error deleting team' }, { status: 500 });
  }
}
