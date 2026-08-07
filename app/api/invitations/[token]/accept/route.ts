import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await params;
    const body = await request.json();
    const { userId } = body;

    if (!userId) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 });
    }

    // Find the invitation
    const invitation = await prisma.invitation.findUnique({
      where: { token },
      include: { team: true, project: true },
    });

    if (!invitation) {
      return NextResponse.json({ error: 'Invalid invitation token' }, { status: 404 });
    }

    if (invitation.status === 'expired' || (invitation.status === 'accepted' && invitation.uses >= invitation.max_uses)) {
      return NextResponse.json({ error: 'Bu davet kodu geçersiz veya süresi dolmuş' }, { status: 400 });
    }

    if (new Date() > new Date(invitation.expires_at)) {
      await prisma.invitation.update({
        where: { id: invitation.id },
        data: { status: 'expired' },
      });
      return NextResponse.json({ error: 'Davet kodunun süresi dolmuş' }, { status: 400 });
    }

    // Check click limit
    if (invitation.uses >= invitation.max_uses) {
      if (invitation.status !== 'accepted') {
        await prisma.invitation.update({ where: { id: invitation.id }, data: { status: 'accepted' } });
      }
      return NextResponse.json({ error: 'Davet kodunun kullanım sınırı dolmuştur.' }, { status: 400 });
    }

    // Skip email check since generic links don't target specific emails anymore
    // Verify user exists
    const user = await prisma.user.findUnique({ where: { id: parseInt(userId) } });
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Check if user is already in the team/project
    const existingTeamMember = await prisma.teamMember.findFirst({
      where: { team_id: invitation.team_id, user_id: user.id },
    });

    let existingProjectMember = null;
    if (invitation.project_id) {
      existingProjectMember = await prisma.projectMember.findFirst({
        where: { project_id: invitation.project_id, user_id: user.id },
      });
    }

    // Run transaction: update invitation and create team/project member
    await prisma.$transaction(async (tx) => {
      const newUses = invitation.uses + 1;
      const newStatus = newUses >= invitation.max_uses ? 'accepted' : 'pending';

      // Mark as accepted if limit reached, otherwise keep pending and increment uses
      await tx.invitation.update({
        where: { id: invitation.id },
        data: { status: newStatus, uses: newUses },
      });

      // Add to team if not already a member
      if (!existingTeamMember) {
        await tx.teamMember.create({
          data: {
            team_id: invitation.team_id,
            user_id: user.id,
            role_id: invitation.role_id,
          },
        });
      }

      // Add to project if project_id is present and not already a member
      if (invitation.project_id && !existingProjectMember) {
        await tx.projectMember.create({
          data: {
            project_id: invitation.project_id,
            user_id: user.id,
            role_id: invitation.role_id,
          },
        });
      }
    });

    // Send notification to team admins if they just joined the team
    if (!existingTeamMember) {
      const teamAdmins = await prisma.teamMember.findMany({
        where: {
          team_id: invitation.team_id,
          role: { name: { in: ['Admin', 'Yönetici'] } }
        }
      });
      
      for (const admin of teamAdmins) {
        if (admin.user_id !== user.id) {
          await prisma.notification.create({
            data: {
              user_id: admin.user_id,
              content: `${user.name || 'Bir kullanıcı'} adlı kişi davet bağlantısı ile "${invitation.team.name}" ekibine katıldı.`,
              type: 'team_member_joined',
              related_entity_type: 'team',
              related_entity_id: invitation.team_id,
              email_sent: false
            }
          });
        }
      }
    }

    return NextResponse.json({ 
      success: true, 
      teamId: invitation.team_id,
      projectId: invitation.project_id 
    });
  } catch (error) {
    console.error('Error accepting invitation:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
