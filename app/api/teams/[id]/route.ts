import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';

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
            role: { select: { id: true, name: true } },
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

    const { name, description, current_user_id } = await request.json();

    if (!name || !current_user_id) {
      return NextResponse.json({ error: 'Name and current_user_id are required' }, { status: 400 });
    }

    const membership = await prisma.teamMember.findFirst({
      where: {
        team_id: teamId,
        user_id: current_user_id,
        role_id: 1 // Admin
      }
    });

    if (!membership) {
      return NextResponse.json({ error: 'Only admins can edit team settings' }, { status: 403 });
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
    
    const { searchParams } = new URL(request.url);
    const current_user_id = searchParams.get('current_user_id');

    if (isNaN(teamId) || !current_user_id) {
      return NextResponse.json({ error: 'Invalid team ID or current_user_id missing' }, { status: 400 });
    }

    const membership = await prisma.teamMember.findFirst({
      where: {
        team_id: teamId,
        user_id: parseInt(current_user_id),
        role_id: 1 // Admin
      }
    });

    if (!membership) {
      return NextResponse.json({ error: 'Only admins can delete the team' }, { status: 403 });
    }

    await prisma.team.update({
      where: { id: teamId },
      data: { deleted_at: new Date() }
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Team DELETE error:', error);
    return NextResponse.json({ error: 'Error deleting team' }, { status: 500 });
  }
}
