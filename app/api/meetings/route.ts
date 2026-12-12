import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { getUserFromRequest, unauthorizedResponse } from '@/app/lib/auth';
import { hasProjectPermission } from '@/app/lib/permissions';
import { sendMeetingInviteEmail } from '@/app/lib/email';

export const dynamic = 'force-dynamic';

// GET: Kullanıcının dahil olduğu (kendi oluşturduğu veya katılımcı olduğu) tüm toplantıları getir
export async function GET(request: Request) {
  try {
    const authUser = await getUserFromRequest(request);
    if (!authUser) return unauthorizedResponse();
    const userId = authUser.userId;

    const meetings = await prisma.meeting.findMany({
      where: {
        OR: [
          { created_by: userId },
          { participants: { some: { user_id: userId } } }
        ],
        // Exclude meetings whose project has been soft-deleted
        // Allow meetings with no project (project_id is null) to still appear
        AND: {
          OR: [
            { project_id: null },
            { project: { deleted_at: null } }
          ]
        }
      },
      include: {
        project: { select: { id: true, name: true, team_id: true } },
        creator: { select: { id: true, name: true, email: true } },
        participants: {
          include: {
            user: { select: { id: true, name: true, email: true } }
          }
        },
        comments: {
          include: { user: { select: { id: true, name: true } } },
          orderBy: { created_at: 'desc' }
        },
        _count: { select: { comments: true } }
      },
      orderBy: { date: 'asc' }
    });

    return NextResponse.json(meetings);
  } catch (error: any) {
    console.error('API Error:', error);
    return NextResponse.json({ error: 'Sunucu hatası oluştu' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const authUser = await getUserFromRequest(request);
    if (!authUser) return unauthorizedResponse();
    const created_by = authUser.userId;

    const body = await request.json();
    const { title, description, date, project_ids = [], team_ids = [], notify_only_managers } = body;

    if (!title || !date || (project_ids.length === 0 && team_ids.length === 0)) {
      return NextResponse.json({ error: 'Missing parameters' }, { status: 400 });
    }

    // Kullanıcı yalnızca üyesi olduğu ekipler ve erişebildiği projeler için toplantı açabilir
    for (const teamId of team_ids) {
      const membership = await prisma.teamMember.findUnique({
        where: { team_id_user_id: { team_id: Number(teamId), user_id: created_by } }
      });
      if (!membership) {
        return NextResponse.json({ error: 'Üyesi olmadığınız bir ekip için toplantı oluşturamazsınız' }, { status: 403 });
      }
    }
    for (const projectId of project_ids) {
      if (!(await hasProjectPermission(created_by, Number(projectId), 'project.view'))) {
        return NextResponse.json({ error: 'Erişiminiz olmayan bir proje için toplantı oluşturamazsınız' }, { status: 403 });
      }
    }

    // Since we support multiple projects/teams now, any authorization check for project creation
    // needs to ensure they aren't 'İzleyici' in all of them. For simplicity, we just check
    // if they have sufficient role in ANY of the provided projects.
    // However, if they don't provide a project, they can create it for a team.
    
    let targetUserIdsSet = new Set<number>();

    // Add users from selected teams
    if (team_ids.length > 0) {
      const teamMembers = await prisma.teamMember.findMany({
        where: { team_id: { in: team_ids } },
        include: { role: true }
      });

      for (const m of teamMembers) {
        if (notify_only_managers) {
          if (m.role.name === 'Admin' || m.role.name === 'Proje Yöneticisi' || m.role.name === 'Yönetici') {
            targetUserIdsSet.add(m.user_id);
          }
        } else {
          targetUserIdsSet.add(m.user_id);
        }
      }
    }

    // Add users from selected projects
    if (project_ids.length > 0) {
      const projectMembers = await prisma.projectMember.findMany({
        where: { project_id: { in: project_ids } },
        include: { role: true }
      });

      for (const m of projectMembers) {
        if (notify_only_managers) {
          if (m.role.name === 'Admin' || m.role.name === 'Proje Yöneticisi' || m.role.name === 'Yönetici') {
            targetUserIdsSet.add(m.user_id);
          }
        } else {
          targetUserIdsSet.add(m.user_id);
        }
      }
    }

    let targetUserIds = Array.from(targetUserIdsSet);

    // Ensure creator is included if they are not already in the list
    if (!targetUserIds.includes(Number(created_by))) {
      targetUserIds.push(Number(created_by));
    }

    const meeting = await prisma.meeting.create({
      data: {
        title,
        description,
        date: new Date(date),
        project_id: project_ids.length > 0 ? Number(project_ids[0]) : null, // Store first project for backward compatibility if any
        created_by: Number(created_by),
        participants: {
          create: targetUserIds.map((id: number) => ({ user_id: id }))
        }
      },
      include: {
        creator: true,
        participants: { include: { user: true } }
      }
    });

    // Send emails and create notifications to participants
    if (meeting.participants.length > 0) {
      for (const p of meeting.participants) {
        if (p.user_id !== meeting.created_by) {
          let roleName = 'Yönetici';
          if (meeting.project_id) {
            const projMem = await prisma.projectMember.findFirst({
              where: { project_id: meeting.project_id, user_id: meeting.created_by },
              include: { role: true }
            });
            if (projMem) {
              roleName = projMem.role.name;
            } else {
              const projectInfo = await prisma.project.findUnique({ where: { id: meeting.project_id } });
              if (projectInfo?.team_id) {
                const teamMem = await prisma.teamMember.findFirst({
                  where: { team_id: projectInfo.team_id, user_id: meeting.created_by },
                  include: { role: true }
                });
                if (teamMem) roleName = teamMem.role.name;
              }
            }
          }
          
          const creatorNameStr = meeting.creator.name ? `${meeting.creator.name} (${roleName})` : `Bir kullanıcı`;

          // 1. Create In-App Notification
          await prisma.notification.create({
            data: {
              user_id: p.user_id,
              content: `${creatorNameStr} sizi "${meeting.title}" adlı toplantıya davet etti.`,
              type: 'meeting_invite',
              related_entity_type: 'meeting',
              related_entity_id: meeting.id,
              email_sent: true
            }
          });
        }

        // 2. Send Real Email (via SMTP or Ethereal)
        if (p.user.email) {
          sendMeetingInviteEmail(
            p.user.email,
            meeting.title,
            meeting.creator.name || 'Bir kullanıcı',
            meeting.date.toISOString()
          ).catch(e => console.error("Toplantı daveti maili başarısız:", e));
        }
      }
    }

    return NextResponse.json(meeting, { status: 201 });
  } catch (error: any) {
    console.error('Error creating meeting:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const authUser = await getUserFromRequest(request);
    if (!authUser) return unauthorizedResponse();

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Missing id' }, { status: 400 });
    }

    const meeting = await prisma.meeting.findUnique({ where: { id: parseInt(id) } });
    if (!meeting) {
      return NextResponse.json({ error: 'Meeting not found' }, { status: 404 });
    }
    if (meeting.created_by !== authUser.userId) {
      return NextResponse.json({ error: 'Not authorized to delete this meeting' }, { status: 403 });
    }

    await prisma.meeting.delete({
      where: { id: parseInt(id) },
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting meeting:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
