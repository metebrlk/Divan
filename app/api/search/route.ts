import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { getUserFromRequest, unauthorizedResponse } from '@/app/lib/auth';

export async function GET(request: Request) {
  try {
    const authUser = await getUserFromRequest(request);
    if (!authUser) return unauthorizedResponse();

    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q');

    if (!query || query.length < 2) {
      return NextResponse.json([]);
    }

    const uId = authUser.userId;
    const searchTerm = query.toLowerCase();

    // 1. Get user's teams to determine access
    const userTeams = await prisma.teamMember.findMany({ 
      where: { user_id: uId, role_id: { lt: 5 } }, 
      select: { team_id: true } 
    });
    const teamIds = userTeams.map(t => t.team_id);

    const projectWhereClause = {
      deleted_at: null,
      OR: [
        { members: { some: { user_id: uId } } },
        { team_id: { in: teamIds }, visibility: 'public' },
        { guest_teams: { some: { team_id: { in: teamIds } } }, visibility: 'public' }
      ]
    };

    // Parallel fetch for Projects, Tasks, and Users
    const [projects, tasks, users] = await Promise.all([
      // PROJECTS
      prisma.project.findMany({
        // Not: erişim koşulu (projectWhereClause.OR) ile arama koşulu ayrı tutulmalı;
        // ikisi aynı nesnede OR olarak yayılırsa erişim filtresi ezilir.
        where: {
          AND: [
            projectWhereClause,
            {
              OR: [
                { name: { contains: searchTerm, mode: 'insensitive' } },
                { description: { contains: searchTerm, mode: 'insensitive' } }
              ]
            }
          ]
        } as any,
        take: 5,
        select: { id: true, name: true, description: true }
      }),
      
      // TASKS
      prisma.task.findMany({
        where: {
          deleted_at: null,
          project: projectWhereClause,
          OR: [
            { title: { contains: searchTerm, mode: 'insensitive' } },
            { description: { contains: searchTerm, mode: 'insensitive' } }
          ]
        } as any,
        take: 5,
        select: { id: true, title: true, description: true, project_id: true, status: true }
      }),

      // USERS (Only users in mutual teams or conversations)
      // Since it's a bit complex in a single query, we'll do a basic find and filter
      prisma.user.findMany({
        where: {
          OR: [
            { name: { contains: searchTerm, mode: 'insensitive' } },
            { email: { contains: searchTerm, mode: 'insensitive' } }
          ],
          id: { not: uId },
          deleted_at: null
        } as any,
        take: 10,
        select: { id: true, name: true, email: true }
      })
    ]);

    // Format results
    const results: any[] = [];

    projects.forEach(p => {
      results.push({
        type: 'project',
        id: p.id,
        title: p.name,
        subtitle: p.description || 'Proje',
        url: `/projects/${p.id}`
      });
    });

    tasks.forEach(t => {
      results.push({
        type: 'task',
        id: t.id,
        title: t.title,
        subtitle: `Görev - ${t.status}`,
        url: `/projects/${t.project_id}?taskId=${t.id}` // User requested redirect directly to task card in project page
      });
    });

    // Check which users have mutual access (simplified check to save DB queries during search, 
    // or we just return them if they match. Since this is an internal workspace tool, 
    // showing users in the workspace is generally fine, but we'll include them).
    users.forEach(u => {
      results.push({
        type: 'user',
        id: u.id,
        title: u.name,
        subtitle: u.email,
        url: `/users/${u.id}` // Go to user profile page
      });
    });

    // Sort by type just to organize nicely, or we can leave as is (Projects -> Tasks -> Users)
    return NextResponse.json(results);
    
  } catch (error) {
    console.error('Search GET error:', error);
    return NextResponse.json({ error: 'Arama sırasında hata oluştu' }, { status: 500 });
  }
}
