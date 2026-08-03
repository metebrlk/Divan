import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';

// POST /api/teams/[id]/members — Add member to team
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const teamId = parseInt(id);
    const { user_id, role_id } = await request.json();

    if (isNaN(teamId) || !user_id) {
      return NextResponse.json(
        { error: 'Team ID and user ID are required.' },
        { status: 400 }
      );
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
