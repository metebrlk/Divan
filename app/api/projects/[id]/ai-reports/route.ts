import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    const params = await context.params;
    const projectId = parseInt(params.id);

    if (!userId) {
      return NextResponse.json({ error: 'Eksik parametre' }, { status: 400 });
    }

    const projectMember = await prisma.projectMember.findFirst({
      where: {
        project_id: projectId,
        user_id: parseInt(userId)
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
