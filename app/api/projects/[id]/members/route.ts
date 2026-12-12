import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { getUserFromRequest, unauthorizedResponse } from '@/app/lib/auth';
import { hasProjectPermission } from '@/app/lib/permissions';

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
        guest_teams: {
          include: {
            team: {
              include: {
                members: {
                  include: { user: true }
                }
              }
            }
          }
        },
        members: {
          include: { 
            role: {
              include: {
                role_permissions: {
                  include: {
                    permission: true
                  }
                }
              }
            }
          }
        }
      }
    });

    if (!project) return NextResponse.json({ error: 'Proje bulunamadı' }, { status: 404 });

    // Build the combined list
    const projectMembers = project.members;
    
    const uniqueUsers = new Map();
    
    // Add owner team members
    project.team.members.forEach(tm => {
      uniqueUsers.set(tm.user_id, tm);
    });

    // Add guest team members
    project.guest_teams.forEach(gt => {
      gt.team.members.forEach(tm => {
        if (!uniqueUsers.has(tm.user_id)) {
          uniqueUsers.set(tm.user_id, tm);
        }
      });
    });

    const allMembers = Array.from(uniqueUsers.values());

    const result = allMembers.map(tm => {
      const pm = projectMembers.find(pm => pm.user_id === tm.user_id);
      let defaultRoleId = 4;
      let defaultRoleName = 'İzleyici';
      
      if (project.visibility === 'private') {
        defaultRoleId = 5;
        defaultRoleName = 'Kısıtlı';
      }

      return {
        user: tm.user,
        team_role_id: tm.role_id,
        project_role_id: pm ? pm.role_id : defaultRoleId,
        project_role_name: pm ? pm.role.name : defaultRoleName,
        permissions: pm ? pm.role.role_permissions.map((rp: any) => rp.permission.permission_key) : []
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

    const authUser = await getUserFromRequest(request);
    if (!authUser) return unauthorizedResponse();
    const current_user_id = authUser.userId;

    const body = await request.json();
    const { user_id, role_id } = body;

    if (!user_id || !role_id) {
      return NextResponse.json({ error: 'Eksik parametreler' }, { status: 400 });
    }

    const hasPerm = await hasProjectPermission(Number(current_user_id), projectId, 'member.role_change');
    if (!hasPerm) {
      return NextResponse.json({ error: 'Yetkiniz yok' }, { status: 403 });
    }

    // If setting to Kısıtlı (5) and they are in the project, delete their ProjectMember record
    if (Number(role_id) === 5) {
      await prisma.projectMember.deleteMany({
        where: { project_id: projectId, user_id: Number(user_id) }
      });
      return NextResponse.json({ success: true, message: 'Kısıtlı olarak ayarlandı' });
    } else if (Number(role_id) === 4) {
      // If it's private, they NEED a record to be Viewer! So we MUST upsert for role_id 4.
      // If it's public, it doesn't hurt to have a record.
      await prisma.projectMember.upsert({
        where: {
          project_id_user_id: { project_id: projectId, user_id: Number(user_id) }
        },
        update: { role_id: 4 },
        create: { project_id: projectId, user_id: Number(user_id), role_id: 4 }
      });
      return NextResponse.json({ success: true, message: 'İzleyici olarak ayarlandı' });
    } else {
      if (Number(role_id) !== 5) {
        await prisma.projectMember.upsert({
          where: {
            project_id_user_id: { project_id: projectId, user_id: Number(user_id) }
          },
          update: { role_id: Number(role_id) },
          create: { project_id: projectId, user_id: Number(user_id), role_id: Number(role_id) }
        });
      }

      // Add Notification
      if (Number(user_id) !== Number(current_user_id)) {
        const creator = await prisma.user.findUnique({ where: { id: Number(current_user_id) } });
        const creatorName = creator?.name ? `${creator.name}` : `Bir yönetici`;
        
        let targetRoleName = 'İzleyici';
        if (Number(role_id) === 5) targetRoleName = 'Kısıtlı';
        else if (Number(role_id) === 2) targetRoleName = 'Proje Yöneticisi';
        else if (Number(role_id) === 1) targetRoleName = 'Admin';
        else if (Number(role_id) === 3) targetRoleName = 'Üye';

        const projectData = await prisma.project.findUnique({ where: { id: projectId }});
        
        await prisma.notification.create({
          data: {
            user_id: Number(user_id),
            content: `${creatorName} ${projectData?.name || 'bir'} projesindeki rolünüzü "${targetRoleName}" olarak değiştirdi.`,
            type: 'project_assigned',
            related_entity_type: 'project',
            related_entity_id: projectId,
            email_sent: true
          }
        });
      }

      return NextResponse.json({ success: true, message: 'Yetki güncellendi' });
    }

  } catch (error: any) {
    console.error('Error updating project role:', error);
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 });
  }
}

// DELETE /api/projects/[id]/members
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const projectId = Number(id);
    const authUser = await getUserFromRequest(request);
    if (!authUser) return unauthorizedResponse();
    const currentUserId = authUser.userId;
    const url = new URL(request.url);
    const targetUserId = url.searchParams.get('target_user_id');

    if (!targetUserId) {
      return NextResponse.json({ error: 'Eksik parametreler' }, { status: 400 });
    }

    const currentUserRole = await prisma.projectMember.findFirst({
      where: { project_id: projectId, user_id: Number(currentUserId) }
    });

    const targetUserRole = await prisma.projectMember.findFirst({
      where: { project_id: projectId, user_id: Number(targetUserId) }
    });

    if (!currentUserRole) {
      return NextResponse.json({ error: 'Projeye erişiminiz yok' }, { status: 404 });
    }

    const cRole = currentUserRole.role_id;
    // Default to Viewer (4) if not found (maybe they are implicit viewers)
    const tRole = targetUserRole ? targetUserRole.role_id : 4;

    const canKick = (cRole === 1 && tRole > 1) || 
                    (cRole === 2 && tRole > 2) || 
                    (cRole === 3 && tRole > 3);

    if (!canKick) {
      return NextResponse.json({ error: 'Bu kişiyi projeden atmaya yetkiniz yok' }, { status: 403 });
    }

    // Set them to Kısıtlı (5) conceptually or just delete from ProjectMember
    await prisma.projectMember.deleteMany({
      where: { project_id: projectId, user_id: Number(targetUserId) }
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting project member:', error);
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 });
  }
}
