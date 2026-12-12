import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { getUserFromRequest, unauthorizedResponse } from '@/app/lib/auth';
import { hasProjectPermission } from '@/app/lib/permissions';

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
                role: { 
                  include: {
                    role_permissions: {
                      include: {
                        permission: true
                      }
                    }
                  }
                }
              }
            }
          }
        },
        members: {
          include: {
            user: { select: { id: true, name: true, email: true } },
            role: { 
              include: {
                role_permissions: {
                  include: {
                    permission: true
                  }
                }
              }
            }
          }
        }
      }
    });

    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    return NextResponse.json(project);
  } catch (error: any) {
    console.error('Project GET error:', error);
    return NextResponse.json({ error: 'Sunucu hatası oluştu' }, { status: 500 });
  }
}

// DELETE /api/projects/[id] — Soft delete project
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const projectId = Number(id);
    const authUser = await getUserFromRequest(request);
    if (!authUser) return unauthorizedResponse();

    if (!projectId) {
      return NextResponse.json({ error: 'Geçersiz istek' }, { status: 400 });
    }

    const project = await prisma.project.findUnique({
      where: { id: projectId }
    });

    if (!project) {
      return NextResponse.json({ error: 'Proje bulunamadı' }, { status: 404 });
    }

    const cId = authUser.userId;
    const hasPerm = await hasProjectPermission(cId, projectId, 'project.delete');
    
    if (!hasPerm && project.created_by !== cId) {
      return NextResponse.json({ error: 'Projeyi silme yetkiniz yok.' }, { status: 403 });
    }

    const now = new Date();

    // Soft delete project
    await prisma.project.update({
      where: { id: projectId },
      data: { deleted_at: now }
    });

    // Cascade: soft delete all tasks belonging to this project
    await prisma.task.updateMany({
      where: { project_id: projectId, deleted_at: null },
      data: { deleted_at: now }
    });

    return NextResponse.json({ success: true, message: 'Proje başarıyla silindi' });
  } catch (error: any) {
    console.error('Project DELETE error:', error);
    return NextResponse.json({ error: 'Proje silinirken hata oluştu' }, { status: 500 });
  }
}
