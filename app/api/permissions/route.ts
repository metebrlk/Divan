import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';

export async function GET(request: Request) {
  try {
    const permissions = await prisma.permission.findMany({
      orderBy: { permission_key: 'asc' }
    });

    return NextResponse.json(permissions);
  } catch (error) {
    console.error('Permissions fetch error:', error);
    return NextResponse.json({ error: 'İzinler getirilemedi' }, { status: 500 });
  }
}
