import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { getUserFromRequest, unauthorizedResponse } from '@/app/lib/auth';

// GET /api/attachments?entity_type=X&entity_id=Y
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const entity_type = searchParams.get('entity_type');
    const entity_id = searchParams.get('entity_id');

    if (!entity_type || !entity_id) {
      return NextResponse.json({ error: 'entity_type ve entity_id zorunludur' }, { status: 400 });
    }

    const attachments = await prisma.attachment.findMany({
      where: {
        entity_type,
        entity_id: Number(entity_id)
      },
      include: {
        uploader: { select: { id: true, name: true } }
      },
      orderBy: { uploaded_at: 'desc' }
    });

    return NextResponse.json(attachments);
  } catch (error) {
    console.error('Ekleri getirirken hata:', error);
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 });
  }
}

// POST /api/attachments
export async function POST(request: Request) {
  try {
    const authUser = await getUserFromRequest(request);
    if (!authUser) return unauthorizedResponse();

    const body = await request.json();
    const { entity_type, entity_id, file_url } = body;

    if (!entity_type || !entity_id || !file_url) {
      return NextResponse.json({ error: 'Gerekli alanlar eksik' }, { status: 400 });
    }

    const attachment = await prisma.attachment.create({
      data: {
        entity_type,
        entity_id: Number(entity_id),
        file_url,
        uploaded_by: authUser.userId
      },
      include: {
        uploader: { select: { id: true, name: true } }
      }
    });

    return NextResponse.json(attachment, { status: 201 });
  } catch (error) {
    console.error('Ek oluşturulurken hata:', error);
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 });
  }
}
