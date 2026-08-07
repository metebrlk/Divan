import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';

// GET /api/teams — List teams (strictly filter by user)
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    const where: any = { deleted_at: null };
    
    if (userId) {
      where.members = { some: { user_id: Number(userId) } };
    }

    const teams = await prisma.team.findMany({
      where,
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
          select: { id: true, name: true, created_at: true },
        },
        _count: {
          select: { members: true, projects: { where: { deleted_at: null } } },
        },
      },
      orderBy: { created_at: 'desc' },
    });

    return NextResponse.json(teams);
  } catch (error) {
    console.error('Teams GET error:', error);
    return NextResponse.json(
      { error: 'Error loading teams.' },
      { status: 500 }
    );
  }
}

// POST /api/teams — Create new team
export async function POST(request: Request) {
  try {
    const { name, created_by } = await request.json();

    if (!name || !created_by) {
      return NextResponse.json(
        { error: 'Team name and creator are required.' },
        { status: 400 }
      );
    }

    const creatorId = Number(created_by);
    if (isNaN(creatorId)) {
      return NextResponse.json(
        { error: 'Invalid user ID.' },
        { status: 400 }
      );
    }

    const team_code = 'TEAM-' + Math.random().toString(36).substring(2, 8).toUpperCase();

    const team = await prisma.team.create({
      data: {
        name,
        team_code,
        created_by: creatorId,
        members: {
          create: {
            user_id: creatorId,
            role_id: 1, // Admin role
          },
        },
      },
      include: {
        creator: { select: { id: true, name: true } },
        members: {
          include: {
            user: { select: { id: true, name: true } },
            role: { select: { id: true, name: true } },
          },
        },
      },
    });

    return NextResponse.json(team, { status: 201 });
  } catch (error) {
    console.error('Teams POST error:', error);
    return NextResponse.json(
      { error: 'Error creating team.' },
      { status: 500 }
    );
  }
}
