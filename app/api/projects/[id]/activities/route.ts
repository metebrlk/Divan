import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';

// GET /api/projects/[id]/activities?days=7
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const projectId = Number(id);
    if (!projectId) return NextResponse.json({ error: 'Geçersiz proje ID' }, { status: 400 });

    const { searchParams } = new URL(request.url);
    const daysParam = searchParams.get('days') || '7'; // Varsayılan 7 günlük rapor
    const days = Number(daysParam);
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json({ error: 'Kullanıcı kimliği eksik' }, { status: 400 });
    }

    const membership = await prisma.projectMember.findFirst({
      where: { project_id: projectId, user_id: Number(userId), role_id: 1 } // Sadece Yönetici
    });

    if (!membership) {
      return NextResponse.json({ error: 'Aktivite raporunu sadece proje yöneticileri görebilir.' }, { status: 403 });
    }

    const fromDate = new Date();
    fromDate.setDate(fromDate.getDate() - days);

    const activities = await prisma.activityLog.findMany({
      where: {
        project_id: projectId,
        created_at: { gte: fromDate }
      },
      include: {
        user: { select: { id: true, name: true, email: true } }
      },
      orderBy: { created_at: 'desc' }
    });

    return NextResponse.json(activities);
  } catch (error) {
    console.error('Aktiviteleri getirirken hata:', error);
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 });
  }
}
