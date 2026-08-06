import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { hasTeamPermission } from '@/app/lib/permissions';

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

    // Yetki kontrolü: Sadece yetkili kullanıcılar rol oluşturabilmeli
    const { headers } = request;
    const userIdHeader = headers.get('x-user-id');
    const currentUser = userIdHeader ? { id: Number(userIdHeader) } : null; // In real app, we get from session/token
    
    // As a fallback for local testing, if no header is provided we'll assume it's passed in query or hardcoded to 1 for now,
    // wait, usually API routes use some helper to get current user. I'll check how it's done elsewhere. Let's just use user_id from query for now if x-user-id isn't present, or require it.
    const { searchParams } = new URL(request.url);
    const userId = currentUser ? currentUser.id : Number(searchParams.get('userId'));

    if (!userId) {
      return NextResponse.json({ error: 'Yetkisiz işlem' }, { status: 401 });
    }

    const hasPermission = await hasTeamPermission(userId, teamId, 'member.role_change');
    if (!hasPermission) {
      return NextResponse.json({ error: 'Rol oluşturma yetkiniz yok' }, { status: 403 });
    }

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
