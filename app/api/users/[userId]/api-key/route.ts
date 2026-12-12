import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { getUserFromRequest, unauthorizedResponse } from '@/app/lib/auth';

// API anahtarı yalnızca sahibi tarafından görüntülenebilir / değiştirilebilir
async function authorizeOwner(request: Request, userId: string) {
  const authUser = await getUserFromRequest(request);
  if (!authUser) return unauthorizedResponse();
  if (authUser.userId !== Number(userId)) {
    return Response.json({ error: 'Bu işlem için yetkiniz yok' }, { status: 403 });
  }
  return null;
}

export async function GET(request: Request, { params }: { params: Promise<{ userId: string }> }) {
  try {
    const { userId } = await params;
    if (!userId) {
      return NextResponse.json({ error: 'Eksik bilgi' }, { status: 400 });
    }

    const denied = await authorizeOwner(request, userId);
    if (denied) return denied;

    const user = await prisma.user.findUnique({
      where: { id: Number(userId) },
      select: { gemini_api_key: true }
    });

    if (!user) {
      return NextResponse.json({ error: 'Kullanıcı bulunamadı' }, { status: 404 });
    }

    // Güvenlik için sadece maskelenmiş versiyonu döndür
    const hasKey = !!user.gemini_api_key;
    let maskedKey = '';
    
    if (hasKey && user.gemini_api_key!.length > 10) {
      const key = user.gemini_api_key!;
      maskedKey = key.substring(0, 6) + '...'.padEnd(key.length - 10, '*') + key.slice(-4);
    }

    return NextResponse.json({ hasKey, maskedKey });

  } catch (error) {
    console.error('API Key GET error:', error);
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 });
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ userId: string }> }) {
  try {
    const { userId } = await params;

    const denied = await authorizeOwner(request, userId);
    if (denied) return denied;

    const body = await request.json();
    const { apiKey } = body;

    if (!userId || apiKey === undefined) {
      return NextResponse.json({ error: 'Eksik bilgi' }, { status: 400 });
    }

    await prisma.user.update({
      where: { id: Number(userId) },
      data: { gemini_api_key: apiKey || null } // Boş gelirse null yapar (siler)
    });

    return NextResponse.json({ success: true });

  } catch (error) {
    console.error('API Key POST error:', error);
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 });
  }
}
