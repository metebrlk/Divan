import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { getUserFromRequest, unauthorizedResponse } from '@/app/lib/auth';
import { sendMeetingInviteEmail } from '@/app/lib/email';

export const dynamic = 'force-dynamic';

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const resolvedParams = await params;
    const meetingId = Number(resolvedParams.id);
    
    const authUser = await getUserFromRequest(request);
    if (!authUser) return unauthorizedResponse();
    const userId = authUser.userId;

    if (!meetingId) {
      return NextResponse.json({ error: 'Missing meeting id' }, { status: 400 });
    }

    const meeting = await prisma.meeting.findUnique({
      where: { id: meetingId }
    });

    if (!meeting) {
      return NextResponse.json({ error: 'Meeting not found' }, { status: 404 });
    }

    if (meeting.created_by !== userId) {
      return NextResponse.json({ error: 'Not authorized to delete this meeting' }, { status: 403 });
    }

    // Delete meeting (cascade delete will handle participants and comments if configured, otherwise we delete them first)
    // To be safe, we delete participants and comments first
    await prisma.meetingParticipant.deleteMany({
      where: { meeting_id: meetingId }
    });

    await prisma.meetingComment.deleteMany({
      where: { meeting_id: meetingId }
    });

    await prisma.meeting.delete({
      where: { id: meetingId }
    });

    return NextResponse.json({ message: 'Meeting deleted successfully' });
  } catch (error: any) {
    console.error('Delete meeting error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const resolvedParams = await params;
    const meetingId = Number(resolvedParams.id);
    const authUser = await getUserFromRequest(request);
    if (!authUser) return unauthorizedResponse();
    const userId = authUser.userId;

    const body = await request.json();
    const { title, description, date, new_project_ids = [], new_team_ids = [] } = body;

    if (!meetingId) {
      return NextResponse.json({ error: 'Missing meeting id' }, { status: 400 });
    }

    const meeting = await prisma.meeting.findUnique({
      where: { id: meetingId },
      include: { participants: true }
    });

    if (!meeting) {
      return NextResponse.json({ error: 'Meeting not found' }, { status: 404 });
    }

    if (meeting.created_by !== userId) {
      return NextResponse.json({ error: 'Not authorized to edit this meeting' }, { status: 403 });
    }

    let updateData: any = {};
    if (title) updateData.title = title;
    if (description !== undefined) updateData.description = description;
    if (date) updateData.date = new Date(date);

    let targetUserIdsSet = new Set<number>();
    
    // Add users from selected teams
    if (new_team_ids.length > 0) {
      const teamMembers = await prisma.teamMember.findMany({
        where: { team_id: { in: new_team_ids } },
      });
      teamMembers.forEach(m => targetUserIdsSet.add(m.user_id));
    }

    // Add users from selected projects
    if (new_project_ids.length > 0) {
      const projectMembers = await prisma.projectMember.findMany({
        where: { project_id: { in: new_project_ids } },
      });
      projectMembers.forEach(m => targetUserIdsSet.add(m.user_id));
    }

    const existingParticipantIds = new Set(meeting.participants.map(p => p.user_id));
    const newUserIds = Array.from(targetUserIdsSet).filter(id => !existingParticipantIds.has(id));

    let newlyAddedUsers: any[] = [];
    if (newUserIds.length > 0) {
      updateData.participants = {
        create: newUserIds.map(id => ({ user_id: id }))
      };
      newlyAddedUsers = await prisma.user.findMany({
        where: { id: { in: newUserIds } }
      });
    }

    const updatedMeeting = await prisma.meeting.update({
      where: { id: meetingId },
      data: updateData,
      include: { 
        participants: { include: { user: true } },
        creator: true
      }
    });

    if (newUserIds.length > 0) {
      for (const p of newlyAddedUsers) {
        if (p.id !== updatedMeeting.created_by) {
          await prisma.notification.create({
            data: {
              user_id: p.id,
              content: `${updatedMeeting.creator?.name || 'Bir kullanıcı'} sizi sonradan "${updatedMeeting.title}" adlı toplantıya davet etti.`,
              type: 'meeting_invite',
              related_entity_type: 'meeting',
              related_entity_id: updatedMeeting.id,
              email_sent: true
            }
          });
        }

        if (p.email) {
          sendMeetingInviteEmail(
            p.email,
            updatedMeeting.title,
            updatedMeeting.creator?.name || 'Bir kullanıcı',
            updatedMeeting.date.toISOString()
          ).catch(e => console.error("Toplantı daveti maili başarısız:", e));
        }
      }
    }

    return NextResponse.json(updatedMeeting);
  } catch (error: any) {
    console.error('Update meeting error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
