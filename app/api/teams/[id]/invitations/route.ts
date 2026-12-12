import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { getUserFromRequest, unauthorizedResponse } from '@/app/lib/auth';
import { hasTeamPermission } from '@/app/lib/permissions';
import { sendInvitationEmail } from '@/app/lib/email';
import crypto from 'crypto';

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const teamId = Number(id);
    const authUser = await getUserFromRequest(request);
    if (!authUser) return unauthorizedResponse();
    const invitedBy = authUser.userId;

    const body = await request.json();
    const { invitedUserId, roleId } = body;

    if (!teamId || !invitedUserId || !roleId) {
      return NextResponse.json({ error: 'Eksik bilgi (teamId, invitedUserId, roleId)' }, { status: 400 });
    }

    if (!(await hasTeamPermission(invitedBy, teamId, 'member.invite'))) {
      return NextResponse.json({ error: 'Bu ekibe davet gönderme yetkiniz yok' }, { status: 403 });
    }

    // 1. Ekip ve davet eden kişi bilgilerini al
    const team = await prisma.team.findUnique({ where: { id: teamId }});
    const inviter = await prisma.user.findUnique({ where: { id: invitedBy }});
    const invitee = await prisma.user.findUnique({ where: { id: invitedUserId }});

    if (!team || !inviter || !invitee) {
      return NextResponse.json({ error: 'Ekip, Davet eden veya Edilen kullanıcı bulunamadı' }, { status: 404 });
    }

    // Kullanıcı zaten takımda mı kontrol et
    const existingMember = await prisma.teamMember.findFirst({
      where: { team_id: teamId, user_id: invitedUserId }
    });
    if (existingMember) {
      return NextResponse.json({ error: 'Bu kullanıcı zaten ekipte' }, { status: 400 });
    }

    // Önceden bekleyen davet var mı?
    const existingInvite = await prisma.invitation.findFirst({
      where: { team_id: teamId, invited_user_id: invitedUserId, status: 'pending' }
    });
    if (existingInvite) {
      return NextResponse.json({ error: 'Bu kullanıcıya zaten beklemede olan bir davet gönderilmiş' }, { status: 400 });
    }

    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // 7 gün geçerli

    // 2. Invitation kaydı oluştur
    const invitation = await prisma.invitation.create({
      data: {
        team_id: teamId,
        invited_user_id: invitedUserId,
        invited_email: invitee.email,
        invited_by: invitedBy,
        role_id: roleId,
        token,
        status: 'pending',
        expires_at: expiresAt
      }
    });

    // 3. Bildirim oluştur
    await prisma.notification.create({
      data: {
        user_id: invitedUserId,
        content: `${inviter.name}, sizi "${team.name}" ekibine davet etti.`,
        type: 'team_invite',
        related_entity_type: 'invitation',
        related_entity_id: invitation.id,
        email_sent: true
      }
    });

    // 4. E-posta gönder (kabul linkini /teams/join olarak ayarlıyoruz)
    const host = request.headers.get('host') || 'localhost:3000';
    const protocol = request.headers.get('x-forwarded-proto') || 'http';
    const baseUrl = `${protocol}://${host}`;
    const joinUrl = `${baseUrl}/invite/${token}`;
    
    try {
      await sendInvitationEmail(
        invitee.email,
        inviter.name,
        team.name,
        joinUrl
      );
    } catch (e) {
      console.error("Mail gönderimi başarısız:", e);
    }

    return NextResponse.json({ success: true, invitation });

  } catch (error) {
    console.error('In-app invite error:', error);
    return NextResponse.json({ error: 'Davet gönderilirken bir hata oluştu' }, { status: 500 });
  }
}
