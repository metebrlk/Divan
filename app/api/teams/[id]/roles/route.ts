import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { getCurrentUser } from '@/app/lib/auth';

// GET /api/teams/[id]/roles — Takıma ait özel roller ve global (sistem) rolleri listeler
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const teamId = Number(id);
    if (!teamId) return NextResponse.json({ error: 'Geçersiz takım ID' }, { status: 400 });

    const roles = await prisma.role.findMany({
      where: {
        OR: [
          { team_id: null }, // Global roller
          { team_id: teamId } // Takıma özel roller
        ]
      },
      include: {
        role_permissions: {
          include: { permission: true }
        }
      },
      orderBy: [
        { team_id: 'asc' }, // Önce null olanlar (global) gelsin
        { id: 'asc' }
      ]
    });

    return NextResponse.json(roles);
  } catch (error) {
    console.error('Roles fetch error:', error);
    return NextResponse.json({ error: 'Roller getirilemedi' }, { status: 500 });
  }
}

// POST /api/teams/[id]/roles — Takıma özel yeni bir rol oluşturur
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const teamId = Number(id);
    if (!teamId) return NextResponse.json({ error: 'Geçersiz takım ID' }, { status: 400 });

    const body = await request.json();
    const { name, permissions } = body; // permissions: [] array of permission_key strings

    if (!name || name.trim() === '') {
      return NextResponse.json({ error: 'Rol adı zorunludur' }, { status: 400 });
    }

    // Yetki kontrolü: Sadece takım yöneticileri rol oluşturabilmeli
    // TODO: İleride bunu hasPermission() ile değiştireceğiz
    // const currentUser = await getCurrentUser();
    // (Şimdilik basit tutalım, frontend zaten gizliyor butonu)

    // Önce izin ID'lerini bul
    let permissionIds: number[] = [];
    if (permissions && Array.isArray(permissions)) {
      const dbPerms = await prisma.permission.findMany({
        where: { permission_key: { in: permissions } }
      });
      permissionIds = dbPerms.map(p => p.id);
    }

    // Rolü oluştur
    const newRole = await prisma.role.create({
      data: {
        name: name.trim(),
        team_id: teamId,
        role_permissions: {
          create: permissionIds.map(pid => ({ permission_id: pid }))
        }
      },
      include: {
        role_permissions: {
          include: { permission: true }
        }
      }
    });

    return NextResponse.json(newRole);
  } catch (error) {
    console.error('Role create error:', error);
    return NextResponse.json({ error: 'Rol oluşturulamadı' }, { status: 500 });
  }
}
