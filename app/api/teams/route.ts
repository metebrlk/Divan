import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { getUserFromRequest, unauthorizedResponse } from '@/app/lib/auth';

// GET /api/teams — List teams (strictly filter by user)
export async function GET(request: Request) {
  try {
    const authUser = await getUserFromRequest(request);
    if (!authUser) return unauthorizedResponse();

    // Yalnızca oturumdaki kullanıcının üyesi olduğu ekipler listelenir
    const where: any = {
      deleted_at: null,
      members: { some: { user_id: authUser.userId } },
    };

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
    const authUser = await getUserFromRequest(request);
    if (!authUser) return unauthorizedResponse();

    const { name } = await request.json();

    if (!name) {
      return NextResponse.json(
        { error: 'Team name is required.' },
        { status: 400 }
      );
    }

    const creatorId = authUser.userId;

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
