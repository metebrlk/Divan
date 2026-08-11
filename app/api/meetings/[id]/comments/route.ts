import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// POST: Toplantıya yorum/not ekle
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const meetingId = Number(id);
    const data = await request.json();

    const comment = await prisma.meetingComment.create({
      data: {
        meeting_id: meetingId,
        user_id: data.user_id,
        content: data.content
      }
    });

    return NextResponse.json(comment, { status: 201 });
  } catch (error: any) {
    console.error('API Error:', error);
    return NextResponse.json({ error: 'Sunucu hatası oluştu' }, { status: 500 });
  }
}
