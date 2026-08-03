import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';

// GET: Fetch team members and their project-specific roles
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const projectId = Number(id);
    
    if (!projectId) return NextResponse.json({ error: 'Geçersiz proje ID' }, { status: 400 });

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      include: {
        team: {
          include: {
            members: {
              include: { user: true }
            }
          }
        },
        members: {
          include: { role: true }
        }
      }
    });

    if (!project) return NextResponse.json({ error: 'Proje bulunamadı' }, { status: 404 });

    // Build the combined list
    const teamMembers = project.team.members;
    const projectMembers = project.members;

    const result = teamMembers.map(tm => {
      const pm = projectMembers.find(pm => pm.user_id === tm.user_id);
      return {
        user: tm.user,
        team_role_id: tm.role_id,
        // Default to "İzleyici" (role_id 4) if not explicitly in project_members
        project_role_id: pm ? pm.role_id : 4,
        project_role_name: pm ? pm.role.name : 'İzleyici'
      };
    });

    return NextResponse.json(result);
  } catch (error: any) {
    console.error('Error fetching project members:', error);
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 });
  }
}

// POST/PUT: Update a user's role in the project
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const projectId = Number(id);
    
    if (!projectId) return NextResponse.json({ error: 'Geçersiz proje ID' }, { status: 400 });

    const body = await request.json();
    const { user_id, role_id, current_user_id } = body;

    if (!user_id || !role_id || !current_user_id) {
      return NextResponse.json({ error: 'Eksik parametreler' }, { status: 400 });
    }

    // Verify current user is Project Manager (role_id 2) or Admin (role_id 1)
    const currentUserRole = await prisma.projectMember.findFirst({
      where: { project_id: projectId, user_id: Number(current_user_id) },
      include: { role: true }
    });

    if (!currentUserRole || (currentUserRole.role.name !== 'Admin' && currentUserRole.role.name !== 'Proje Yöneticisi')) {
      return NextResponse.json({ error: 'Yetkiniz yok' }, { status: 403 });
    }

    // If setting to Viewer (4) and they are in the project, we can just delete the ProjectMember record
    // or set it to 4. Since our architecture relies on ProjectMember, let's just upsert it.
    if (Number(role_id) === 4) {
      await prisma.projectMember.deleteMany({
        where: { project_id: projectId, user_id: Number(user_id) }
      });
      return NextResponse.json({ success: true, message: 'İzleyici olarak ayarlandı' });
    } else {
      await prisma.projectMember.upsert({
        where: {
          project_id_user_id: {
            project_id: projectId,
            user_id: Number(user_id)
          }
        },
        update: { role_id: Number(role_id) },
        create: {
          project_id: projectId,
          user_id: Number(user_id),
          role_id: Number(role_id)
        }
      });
      return NextResponse.json({ success: true, message: 'Yetki güncellendi' });
    }

  } catch (error: any) {
    console.error('Error updating project role:', error);
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 });
  }
}
