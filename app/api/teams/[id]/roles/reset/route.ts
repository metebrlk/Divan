import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { hasTeamPermission } from '@/app/lib/permissions';

// POST /api/teams/[id]/roles/reset — Fazladan eklenen tüm rolleri siler, 4 temel rolü fabrika ayarlarına (default yetkilere) döndürür
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const teamId = Number(id);
    if (!teamId) return NextResponse.json({ error: 'Geçersiz takım ID' }, { status: 400 });

    const { headers } = request;
    const userIdHeader = headers.get('x-user-id');
    const currentUser = userIdHeader ? { id: Number(userIdHeader) } : null;
    const { searchParams } = new URL(request.url);
    const userId = currentUser ? currentUser.id : Number(searchParams.get('userId'));

    if (!userId) {
      return NextResponse.json({ error: 'Yetkisiz işlem' }, { status: 401 });
    }

    // Sadece rol değiştirme yetkisi olanlar (yani Admin'ler veya yöneticiler) sıfırlama yapabilir
    const hasPermission = await hasTeamPermission(userId, teamId, 'member.role_change');
    if (!hasPermission) {
      return NextResponse.json({ error: 'Rolleri sıfırlama yetkiniz yok' }, { status: 403 });
    }

    await prisma.$transaction(async (tx) => {
      // 2. Takımın özel (custom) rollerini çekelim
      const customRoles = await tx.role.findMany({ where: { team_id: teamId } });

      if (customRoles.length > 0) {
        const customRoleIds = customRoles.map(r => r.id);
        
        // Bu özel rollere sahip kullanıcıları "Üye (3)" rolüne taşıyalım
        await tx.teamMember.updateMany({
          where: { role_id: { in: customRoleIds }, team_id: teamId },
          data: { role_id: 3 } // 3 = Member (Global)
        });

        await tx.projectMember.updateMany({
          where: { role_id: { in: customRoleIds } },
          data: { role_id: 3 }
        });

        // Artık içleri boşaldığı için güvenleilebiliriz
        await tx.role.deleteMany({
          where: { id: { in: customRoleIds } }
        });
      }
    });

    return NextResponse.json({ success: true, message: 'Roller başarıyla sıfırlandı' });
  } catch (error) {
    console.error('Roles reset error:', error);
    return NextResponse.json({ error: 'Roller sıfırlanamadı' }, { status: 500 });
  }
}
