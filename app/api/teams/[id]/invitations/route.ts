import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { sendInvitationEmail } from '@/app/lib/email';
import crypto from 'crypto';

const prisma = new PrismaClient();

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const teamId = Number(id);
    const body = await request.json();
    const { invitedUserId, invitedBy, roleId } = body;

    if (!teamId || !invitedUserId || !invitedBy || !roleId) {
      return NextResponse.json({ error: 'Eksik bilgi (teamId, invitedUserId, invitedBy, roleId)' }, { status: 400 });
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
    const joinUrl = `${baseUrl}/teams/join?token=${token}`;
    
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
