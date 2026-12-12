import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { getUserFromRequest, unauthorizedResponse } from '@/app/lib/auth';
import { hasTeamPermission } from '@/app/lib/permissions';

// GET /api/projects?team_id=X — List projects (or /api/projects for all of the session user's projects)
export async function GET(request: Request) {
  try {
    const authUser = await getUserFromRequest(request);
    if (!authUser) return unauthorizedResponse();

    const { searchParams } = new URL(request.url);
    const teamId = searchParams.get('team_id');
    const uId = authUser.userId;

    let whereClause: any = { deleted_at: null };

    if (teamId) {
      const tId = parseInt(teamId);
      // 1. Check if user is in the team
      const teamMember = await prisma.teamMember.findUnique({
        where: { team_id_user_id: { team_id: tId, user_id: uId } }
      });

      if (!teamMember) {
        return NextResponse.json({ error: 'Bu ekibe erişim yetkiniz yok' }, { status: 403 });
      }
      
      whereClause.AND = [
        {
          OR: [
            { team_id: tId },
            { guest_teams: { some: { team_id: tId } } }
          ]
        },
        {
          OR: [
            { members: { some: { user_id: uId } } }
          ]
        }
      ];

      if (teamMember.role_id < 5) {
        whereClause.AND[1].OR.push({ visibility: 'public' });
      }
    } else {
      // Fetch ALL projects across all teams that the user is a member of, or public projects in teams they belong to
      
      // Get teams user is part of (excluding Kısıtlı role)
      const userTeams = await prisma.teamMember.findMany({ 
        where: { user_id: uId, role_id: { lt: 5 } }, 
        select: { team_id: true } 
      });
      const teamIds = userTeams.map(t => t.team_id);

      whereClause.OR = [
        { members: { some: { user_id: uId } } },
        { team_id: { in: teamIds }, visibility: 'public' },
        { guest_teams: { some: { team_id: { in: teamIds } } }, visibility: 'public' }
      ];
    }

    // 2. Fetch projects
    const projects = await prisma.project.findMany({
      where: whereClause,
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
    const authUser = await getUserFromRequest(request);
    if (!authUser) return unauthorizedResponse();

    const { team_id, name, description, visibility } = await request.json();

    if (!team_id || !name) {
      return NextResponse.json(
        { error: 'Team ID and project name are required.' },
        { status: 400 }
      );
    }

    const tId = Number(team_id);
    const cId = authUser.userId;

    if (isNaN(tId)) {
      return NextResponse.json(
        { error: 'Invalid team ID.' },
        { status: 400 }
      );
    }

    const team = await prisma.team.findFirst({
      where: { id: tId, deleted_at: null },
    });
    if (!team) {
      return NextResponse.json({ error: 'Team not found.' }, { status: 404 });
    }

    // Permission Check
    const hasPerm = await hasTeamPermission(cId, tId, 'project.create');
    if (!hasPerm) {
      return NextResponse.json({ error: 'Bu takımda proje oluşturma yetkiniz yok.' }, { status: 403 });
    }

    // Find all team admins (role_id = 1) to auto-add as project admins
    const teamAdmins = await prisma.teamMember.findMany({
      where: { team_id: tId, role_id: 1 },
      select: { user_id: true }
    });

    // Build members list: creator + all team admins (deduplicated)
    const adminUserIds = new Set<number>([cId, ...teamAdmins.map(a => a.user_id)]);
    const membersCreate = Array.from(adminUserIds).map(userId => ({
      user_id: userId,
      role_id: 1, // Admin
    }));

    const project = await prisma.project.create({
      data: {
        team_id: tId,
        name,
        description: description || null,
        visibility: visibility || 'public',
        created_by: cId,
        members: {
          create: membersCreate,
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
