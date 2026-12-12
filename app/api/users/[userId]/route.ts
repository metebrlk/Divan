import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { getUserFromRequest, unauthorizedResponse } from '@/app/lib/auth';

export async function GET(request: Request, context: { params: Promise<{ userId: string }> | { userId: string } }) {
  try {
    const authUser = await getUserFromRequest(request);
    if (!authUser) return unauthorizedResponse();
    
    // In Next.js 15+, params is a Promise. We'll handle both.
    const resolvedParams = await context.params;
    const targetUserId = parseInt(resolvedParams.userId);
    if (isNaN(targetUserId)) {
      return NextResponse.json({ error: 'Geçersiz kullanıcı ID' }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
      where: { id: targetUserId, deleted_at: null },
      select: { id: true, name: true, email: true, created_at: true, bio: true }
    });

    if (!user) {
      return NextResponse.json({ error: 'Kullanıcı bulunamadı' }, { status: 404 });
    }

    // Get mutual teams
    let mutualTeams: any[] = [];
    {
      const currentUserId = authUser.userId;
      
      const currentUserTeams = await prisma.teamMember.findMany({
        where: { user_id: currentUserId },
        select: { team_id: true }
      });
      const currentUserTeamIds = currentUserTeams.map(t => t.team_id);

      const targetUserTeams = await prisma.teamMember.findMany({
        where: { 
          user_id: targetUserId,
          team_id: { in: currentUserTeamIds }
        },
        include: {
          team: {
            select: { id: true, name: true }
          },
          role: {
            select: { name: true }
          }
        }
      });
      
      mutualTeams = targetUserTeams.map(t => ({
        id: t.team.id,
        name: t.team.name,
        role: t.role.name
      }));
    }

    return NextResponse.json({ user, mutualTeams });
  } catch (error) {
    console.error('User GET error:', error);
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 });
  }
}
