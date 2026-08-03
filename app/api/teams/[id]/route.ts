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
