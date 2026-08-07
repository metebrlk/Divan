import { NextResponse, NextRequest } from 'next/server';
import { getUserFromRequest } from '@/app/lib/auth';
import { prisma } from '@/app/lib/prisma';

// GET /api/auth/me — Cookie'deki token'dan kullanıcı bilgisini döndür
export async function GET(request: NextRequest) {
  try {
    const authUser = await getUserFromRequest(request);

    if (!authUser) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    // Güncel kullanıcı bilgilerini veritabanından çek
    const user = await prisma.user.findUnique({
      where: { id: authUser.userId },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        team_memberships: {
          include: {
            team: { select: { id: true, name: true } },
            role: { select: { id: true, name: true } },
          },
        },
      },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    return NextResponse.json({
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      teams: user.team_memberships.map(m => ({
        team_id: m.team.id,
        name: m.team.name,
        role: m.role.name,
      })),
    });
  } catch (error) {
    console.error('Auth/me error:', error);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
