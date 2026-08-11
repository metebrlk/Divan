import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

export const dynamic = 'force-dynamic';

const prisma = new PrismaClient();

// POST: Katılımcının kişisel notunu kaydet/güncelle
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { meeting_id, user_id, personal_notes } = body;

    if (!meeting_id || !user_id) {
      return NextResponse.json({ error: 'meeting_id and user_id are required' }, { status: 400 });
    }

    // MeetingParticipant kaydını bul ve güncelle
    const updated = await prisma.meetingParticipant.update({
      where: {
        meeting_id_user_id: {
          meeting_id: Number(meeting_id),
          user_id: Number(user_id)
        }
      },
      data: {
        personal_notes: personal_notes
      }
    });

    return NextResponse.json(updated);
  } catch (error: any) {
    if (error.code === 'P2025') {
      return NextResponse.json({ error: 'Participant not found' }, { status: 404 });
    }
    console.error('API Error:', error);
    return NextResponse.json({ error: 'Sunucu hatası oluştu' }, { status: 500 });
  }
}
