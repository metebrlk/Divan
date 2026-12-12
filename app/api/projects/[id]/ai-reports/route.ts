import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { getUserFromRequest, unauthorizedResponse } from '@/app/lib/auth';

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const authUser = await getUserFromRequest(request);
    if (!authUser) return unauthorizedResponse();
    const userId = authUser.userId;
    const params = await context.params;
    const projectId = parseInt(params.id);

    const projectMember = await prisma.projectMember.findFirst({
      where: {
        project_id: projectId,
        user_id: userId
      }
    });

    if (!projectMember) {
      const project = await prisma.project.findUnique({ where: { id: projectId } });
      if (project?.visibility !== 'public') {
        return NextResponse.json({ error: 'Bu projeyi görme yetkiniz yok' }, { status: 403 });
      }
    }

    const reports = await prisma.aIReport.findMany({
      where: { project_id: projectId },
      orderBy: { created_at: 'desc' },
      include: {
        creator: {
          select: { name: true }
        }
      }
    });

    return NextResponse.json(reports);
  } catch (error) {
    console.error('Fetch AI Reports error:', error);
    return NextResponse.json({ error: 'Raporlar getirilemedi' }, { status: 500 });
  }
}
