import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { getUserFromRequest, unauthorizedResponse } from '@/app/lib/auth';
import { hasProjectPermission } from '@/app/lib/permissions';

// GET /api/projects/[id]/teams — List all teams (owner + guests) in a project
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const projectId = Number(id);

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      include: {
        team: {
          select: { id: true, name: true, team_code: true, created_by: true }
        },
        guest_teams: {
          include: {
            team: {
              select: { id: true, name: true, team_code: true, created_by: true }
            }
          }
        }
      }
    });

    if (!project) return NextResponse.json({ error: 'Proje bulunamadı.' }, { status: 404 });

    const allTeams = [
      { ...project.team, role: 'owner' },
      ...project.guest_teams.map(gt => ({ ...gt.team, role: 'guest', joined_at: gt.joined_at }))
    ];

    return NextResponse.json(allTeams);
  } catch (error) {
    console.error('Project Teams GET error:', error);
    return NextResponse.json({ error: 'Ekipler yüklenirken hata oluştu.' }, { status: 500 });
  }
}

// POST /api/projects/[id]/teams — Add a guest team by team_code
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const projectId = Number(id);
    const authUser = await getUserFromRequest(request);
    if (!authUser) return unauthorizedResponse();

    if (!(await hasProjectPermission(authUser.userId, projectId, 'project.update'))) {
      return NextResponse.json({ error: 'Bu projeye ekip ekleme yetkiniz yok.' }, { status: 403 });
    }

    const { team_code } = await request.json();

    if (!team_code) {
      return NextResponse.json({ error: 'Ekip kodu gerekli.' }, { status: 400 });
    }

    const teamToJoin = await prisma.team.findUnique({
      where: { team_code }
    });

    if (!teamToJoin) {
      return NextResponse.json({ error: 'Bu koda sahip bir ekip bulunamadı.' }, { status: 404 });
    }

    // Check if it is the owner team
    const project = await prisma.project.findUnique({ where: { id: projectId } });
    if (project?.team_id === teamToJoin.id) {
      return NextResponse.json({ error: 'Bu ekip zaten projenin ana ekibidir.' }, { status: 400 });
    }

    // Check if already a guest
    const existingGuest = await prisma.projectGuestTeam.findUnique({
      where: {
        project_id_team_id: { project_id: projectId, team_id: teamToJoin.id }
      }
    });

    if (existingGuest) {
      return NextResponse.json({ error: 'Bu ekip zaten projeye dahil edilmiş.' }, { status: 400 });
    }

    const guestTeam = await prisma.projectGuestTeam.create({
      data: {
        project_id: projectId,
        team_id: teamToJoin.id
      },
      include: {
        team: {
          select: { id: true, name: true, team_code: true, created_by: true }
        }
      }
    });

    return NextResponse.json({ ...guestTeam.team, role: 'guest', joined_at: guestTeam.joined_at }, { status: 201 });
  } catch (error) {
    console.error('Project Teams POST error:', error);
    return NextResponse.json({ error: 'Ekip eklenirken hata oluştu.' }, { status: 500 });
  }
}

// DELETE /api/projects/[id]/teams — Remove a guest team
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const projectId = Number(id);
    const authUser = await getUserFromRequest(request);
    if (!authUser) return unauthorizedResponse();
    const currentUserId = authUser.userId;
    const url = new URL(request.url);
    const targetTeamId = url.searchParams.get('team_id');

    if (!targetTeamId) {
      return NextResponse.json({ error: 'Eksik parametreler' }, { status: 400 });
    }

    const currentUserRole = await prisma.projectMember.findFirst({
      where: { project_id: projectId, user_id: Number(currentUserId) }
    });

    if (!currentUserRole || currentUserRole.role_id !== 1) {
      return NextResponse.json({ error: 'Misafir ekipleri sadece ana yöneticiler atabilir.' }, { status: 403 });
    }

    await prisma.projectGuestTeam.delete({
      where: {
        project_id_team_id: { project_id: projectId, team_id: Number(targetTeamId) }
      }
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Project Teams DELETE error:', error);
    return NextResponse.json({ error: 'Ekip atılırken hata oluştu.' }, { status: 500 });
  }
}
