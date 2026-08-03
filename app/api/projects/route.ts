import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';

// GET /api/projects?team_id=X — List projects
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const teamId = searchParams.get('team_id');

    const where: Record<string, unknown> = {};
    if (teamId) where.team_id = parseInt(teamId);

    const projects = await prisma.project.findMany({
      where,
      include: {
        team: { select: { id: true, name: true } },
        creator: { select: { id: true, name: true } },
        members: {
          include: {
            user: { select: { id: true, name: true, email: true } },
            role: { select: { id: true, name: true } },
          },
        },
        _count: { select: { members: true } },
      },
      orderBy: { created_at: 'desc' },
    });

    return NextResponse.json(projects);
  } catch (error) {
    console.error('Projects GET error:', error);
    return NextResponse.json(
      { error: 'Error loading projects.' },
      { status: 500 }
    );
  }
}

// POST /api/projects — Create new project
export async function POST(request: Request) {
  try {
    const { team_id, name, description, created_by } = await request.json();

    if (!team_id || !name || !created_by) {
      return NextResponse.json(
        { error: 'Team ID, project name and creator are required.' },
        { status: 400 }
      );
    }

    const team = await prisma.team.findFirst({
      where: { id: team_id, deleted_at: null },
    });
    if (!team) {
      return NextResponse.json({ error: 'Team not found.' }, { status: 404 });
    }

    const project = await prisma.project.create({
      data: {
        team_id,
        name,
        description: description || null,
        created_by,
        members: {
          create: {
            user_id: created_by,
            role_id: 1, // Admin
          },
        },
      },
      include: {
        team: { select: { id: true, name: true } },
        creator: { select: { id: true, name: true } },
        members: {
          include: {
            user: { select: { id: true, name: true } },
            role: { select: { id: true, name: true } },
          },
        },
      },
    });

    return NextResponse.json(project, { status: 201 });
  } catch (error) {
    console.error('Projects POST error:', error);
    return NextResponse.json(
      { error: 'Error creating project.' },
      { status: 500 }
    );
  }
}
