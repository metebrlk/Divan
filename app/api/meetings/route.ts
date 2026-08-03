import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { sendMeetingInviteEmail } from '@/app/lib/email';

export const dynamic = 'force-dynamic';

const prisma = new PrismaClient();

// GET: Kullanıcının dahil olduğu (kendi oluşturduğu veya katılımcı olduğu) tüm toplantıları getir
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = Number(searchParams.get('userId'));

    if (!userId) {
      return NextResponse.json({ error: 'userId is required' }, { status: 400 });
    }

    const meetings = await prisma.meeting.findMany({
      where: {
        OR: [
          { created_by: userId },
          { participants: { some: { user_id: userId } } }
        ]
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
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { title, description, date, project_id, created_by, team_id, notify_only_managers } = body;

    if (!title || !date || !created_by || !team_id) {
      return NextResponse.json({ error: 'Missing parameters (team_id is required)' }, { status: 400 });
    }

    if (project_id) {
      const pm = await prisma.projectMember.findFirst({
        where: { project_id: Number(project_id), user_id: Number(created_by) }
      });
      // They must be explicitly in the project_members table. (Role 4 records are deleted/ignored, but we can also check role_id < 4)
      if (!pm || pm.role_id > 3) {
        return NextResponse.json({ error: 'İzleyici rolündesiniz, toplantı oluşturamazsınız' }, { status: 403 });
      }
    }

    // Fetch team members based on the criteria
    const teamMembers = await prisma.teamMember.findMany({
      where: { team_id: Number(team_id) },
      include: { role: true }
    });

    let targetUserIds: number[] = [];
    
    if (notify_only_managers) {
      targetUserIds = teamMembers
        .filter(m => m.role.name === 'Admin' || m.role.name === 'Project Manager')
        .map(m => m.user_id);
    } else {
      targetUserIds = teamMembers.map(m => m.user_id);
    }

    // Ensure creator is included if they are not already in the list
    if (!targetUserIds.includes(Number(created_by))) {
      targetUserIds.push(Number(created_by));
    }

    const meeting = await prisma.meeting.create({
      data: {
        title,
        description,
        date: new Date(date),
        project_id: project_id ? Number(project_id) : null,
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
          // 1. Create In-App Notification
          await prisma.notification.create({
            data: {
              user_id: p.user_id,
              content: `${meeting.creator.name || 'Bir kullanıcı'} sizi "${meeting.title}" adlı toplantıya davet etti.`,
              type: 'meeting_invite',
              related_entity_type: 'meeting',
              related_entity_id: meeting.id,
              email_sent: true
            }
          });
        }

        // 2. Send Real Email (via SMTP or Ethereal)
        if (p.user.email) {
          await sendMeetingInviteEmail(
            p.user.email,
            meeting.title,
            meeting.creator.name || 'Bir kullanıcı',
            meeting.date.toISOString()
          );
        }
      }
    }

    return NextResponse.json(meeting, { status: 201 });
  } catch (error: any) {
    console.error('Error creating meeting:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
