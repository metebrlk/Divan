import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { getUserFromRequest, unauthorizedResponse } from '@/app/lib/auth';

export async function GET(request: NextRequest) {
  try {
    const authUser = await getUserFromRequest(request);
    if (!authUser) return unauthorizedResponse();

    const notifications = await prisma.notification.findMany({
      where: {
        user_id: authUser.userId,
      },
      orderBy: {
        created_at: 'desc',
      },
    });

    return NextResponse.json(notifications);
  } catch (error) {
    console.error('Error fetching notifications:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const authUser = await getUserFromRequest(request);
    if (!authUser) return unauthorizedResponse();

    // Bildirim yalnızca oturumdaki kullanıcının kendisi için oluşturulabilir;
    // başka kullanıcılara bildirim sunucu tarafındaki iş akışları tarafından üretilir.
    const body = await request.json();
    const { content, type, relatedEntityType, relatedEntityId } = body;

    if (!content || !type) {
      return NextResponse.json({ error: 'Missing parameters' }, { status: 400 });
    }

    const notification = await prisma.notification.create({
      data: {
        user_id: authUser.userId,
        content,
        type,
        related_entity_type: relatedEntityType || null,
        related_entity_id: relatedEntityId ? parseInt(relatedEntityId) : null,
      },
    });

    return NextResponse.json(notification, { status: 201 });
  } catch (error) {
    console.error('Error creating notification:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const authUser = await getUserFromRequest(request);
    if (!authUser) return unauthorizedResponse();

    const body = await request.json();
    const { notificationId, markAll } = body;

    if (markAll) {
      const result = await prisma.notification.updateMany({
        where: { user_id: authUser.userId, is_read: false },
        data: { is_read: true },
      });
      return NextResponse.json({ success: true, count: result.count });
    }

    if (!notificationId) {
      return NextResponse.json({ error: 'Missing notificationId' }, { status: 400 });
    }

    const existing = await prisma.notification.findUnique({ where: { id: parseInt(notificationId) } });
    if (!existing || existing.user_id !== authUser.userId) {
      return NextResponse.json({ error: 'Bildirim bulunamadı' }, { status: 404 });
    }

    const notification = await prisma.notification.update({
      where: { id: existing.id },
      data: { is_read: true },
    });

    return NextResponse.json(notification);
  } catch (error) {
    console.error('Error updating notification:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const authUser = await getUserFromRequest(request);
    if (!authUser) return unauthorizedResponse();

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Missing id' }, { status: 400 });
    }

    const result = await prisma.notification.deleteMany({
      where: { id: parseInt(id), user_id: authUser.userId },
    });
    if (result.count === 0) {
      return NextResponse.json({ error: 'Bildirim bulunamadı' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting notification:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
