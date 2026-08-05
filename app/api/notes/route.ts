import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';

// GET: Kullanıcının tüm notlarını getir
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json({ error: 'userId gerekli' }, { status: 400 });
    }

    const notes = await prisma.personalNote.findMany({
      where: { user_id: parseInt(userId) },
      orderBy: [{ pinned: 'desc' }, { created_at: 'desc' }],
      include: {
        meeting: {
          select: { id: true, title: true, date: true }
        }
      }
    });

    return NextResponse.json(notes);
  } catch (error) {
    console.error('Error fetching notes:', error);
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 });
  }
}

// POST: Yeni not oluştur
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { user_id, title, content, color, meeting_id } = body;

    if (!user_id || !title || !content) {
      return NextResponse.json({ error: 'Eksik parametreler' }, { status: 400 });
    }

    const note = await prisma.personalNote.create({
      data: {
        user_id: parseInt(user_id),
        title,
        content,
        color: color || null,
        meeting_id: meeting_id ? parseInt(meeting_id) : null,
      },
    });

    return NextResponse.json(note, { status: 201 });
  } catch (error) {
    console.error('Error creating note:', error);
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 });
  }
}

// PATCH: Notu güncelle (pin/unpin veya içerik düzenleme)
export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, title, content, color, pinned, meeting_id } = body;

    if (!id) {
      return NextResponse.json({ error: 'id gerekli' }, { status: 400 });
    }

    const data: any = {};
    if (title !== undefined) data.title = title;
    if (content !== undefined) data.content = content;
    if (color !== undefined) data.color = color;
    if (pinned !== undefined) data.pinned = pinned;
    if (meeting_id !== undefined) data.meeting_id = meeting_id ? parseInt(meeting_id) : null;

    const note = await prisma.personalNote.update({
      where: { id: parseInt(id) },
      data,
    });

    return NextResponse.json(note);
  } catch (error) {
    console.error('Error updating note:', error);
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 });
  }
}

// DELETE: Notu sil
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'id gerekli' }, { status: 400 });
    }

    await prisma.personalNote.delete({
      where: { id: parseInt(id) },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting note:', error);
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 });
  }
}
