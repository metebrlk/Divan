import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';

// GET /api/teams — List all teams (soft delete filter in middleware)
export async function GET() {
  try {
    const teams = await prisma.team.findMany({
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
          select: { members: true, projects: true },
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
    const { name, visibility, created_by } = await request.json();

    if (!name || !created_by) {
      return NextResponse.json(
        { error: 'Team name and creator are required.' },
        { status: 400 }
      );
    }

    const team = await prisma.team.create({
      data: {
        name,
        visibility: visibility || 'private',
        created_by,
        members: {
          create: {
            user_id: created_by,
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
