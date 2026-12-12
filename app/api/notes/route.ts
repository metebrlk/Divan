import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { getUserFromRequest, unauthorizedResponse } from '@/app/lib/auth';

// GET: Kullanıcının tüm notlarını getir
export async function GET(request: NextRequest) {
  try {
    const authUser = await getUserFromRequest(request);
    if (!authUser) return unauthorizedResponse();

    const notes = await prisma.personalNote.findMany({
      where: { user_id: authUser.userId },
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
    const authUser = await getUserFromRequest(request);
    if (!authUser) return unauthorizedResponse();

    const body = await request.json();
    const { title, content, color, meeting_id } = body;

    if (!title || !content) {
      return NextResponse.json({ error: 'Eksik parametreler' }, { status: 400 });
    }

    const note = await prisma.personalNote.create({
      data: {
        user_id: authUser.userId,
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
    const authUser = await getUserFromRequest(request);
    if (!authUser) return unauthorizedResponse();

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

    const existing = await prisma.personalNote.findUnique({ where: { id: parseInt(id) } });
    if (!existing || existing.user_id !== authUser.userId) {
      return NextResponse.json({ error: 'Not bulunamadı' }, { status: 404 });
    }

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
    const authUser = await getUserFromRequest(request);
    if (!authUser) return unauthorizedResponse();

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'id gerekli' }, { status: 400 });
    }

    const result = await prisma.personalNote.deleteMany({
      where: { id: parseInt(id), user_id: authUser.userId },
    });
    if (result.count === 0) {
      return NextResponse.json({ error: 'Not bulunamadı' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting note:', error);
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 });
  }
}
