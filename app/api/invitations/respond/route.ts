import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { notifId, invitationId, action } = body;

    if (!notifId || !invitationId || !action) {
      return NextResponse.json({ error: 'Eksik parametreler' }, { status: 400 });
    }

    const invitation = await prisma.invitation.findUnique({ where: { id: invitationId } });
    if (!invitation) {
      return NextResponse.json({ error: 'Davet bulunamadı' }, { status: 404 });
    }

    if (invitation.status !== 'pending') {
      return NextResponse.json({ error: 'Bu davet zaten cevaplanmış veya süresi dolmuş' }, { status: 400 });
    }

    if (action === 'accept') {
      // Ekibe ekle
      await prisma.teamMember.create({
        data: {
          team_id: invitation.team_id,
          user_id: invitation.invited_user_id!,
          role_id: invitation.role_id
        }
      });
      // Invitation statüsünü güncelle
      await prisma.invitation.update({
        where: { id: invitationId },
        data: { status: 'accepted' }
      });
    } else if (action === 'reject') {
      // Invitation statüsünü güncelle
      await prisma.invitation.update({
        where: { id: invitationId },
        data: { status: 'rejected' }
      });
    } else {
      return NextResponse.json({ error: 'Geçersiz eylem' }, { status: 400 });
    }

    // Bildirimi okundu olarak işaretle
    await prisma.notification.update({
      where: { id: notifId },
      data: { is_read: true }
    });

    return NextResponse.json({ success: true });

  } catch (error) {
    console.error('Respond invite error:', error);
    return NextResponse.json({ error: 'İşlem sırasında bir hata oluştu' }, { status: 500 });
  }
}
