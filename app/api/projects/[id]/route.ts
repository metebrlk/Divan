import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const projectId = Number(id);
    
    if (!projectId) {
      return NextResponse.json({ error: 'Invalid project ID' }, { status: 400 });
    }

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      include: {
        team: {
          include: {
            members: {
              include: {
                user: { select: { id: true, name: true, email: true } },
                role: { select: { id: true, name: true } }
              }
            }
          }
        },
        members: {
          include: {
            user: { select: { id: true, name: true, email: true } },
            role: { select: { id: true, name: true } }
          }
        }
      }
    });

    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    return NextResponse.json(project);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// DELETE /api/projects/[id] — Soft delete project
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const projectId = Number(id);
    const url = new URL(request.url);
    const currentUserId = url.searchParams.get('current_user_id');

    if (!projectId || !currentUserId) {
      return NextResponse.json({ error: 'Geçersiz istek' }, { status: 400 });
    }

    const project = await prisma.project.findUnique({
      where: { id: projectId }
    });

    if (!project) {
      return NextResponse.json({ error: 'Proje bulunamadı' }, { status: 404 });
    }

    if (project.created_by !== Number(currentUserId)) {
      return NextResponse.json({ error: 'Projeyi yalnızca kurucusu silebilir.' }, { status: 403 });
    }

    // Soft delete
    await prisma.project.update({
      where: { id: projectId },
      data: { deleted_at: new Date() }
    });

    return NextResponse.json({ success: true, message: 'Proje başarıyla silindi' });
  } catch (error: any) {
    console.error('Project DELETE error:', error);
    return NextResponse.json({ error: 'Proje silinirken hata oluştu' }, { status: 500 });
  }
}
