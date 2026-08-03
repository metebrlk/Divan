import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { sendTaskAssignmentEmail } from '@/app/lib/email';

// GET /api/projects/[id]/tasks?userId=X — Fetch all tasks for a specific project
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const projectId = Number(id);
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    if (!projectId || !userId) return NextResponse.json({ error: 'Geçersiz istek' }, { status: 400 });
    const uId = Number(userId);

    // Yetki kontrolü (Proje var mı, public mi, üye mi veya ekipte mi?)
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      include: { members: true, team: { include: { members: true } } }
    });

    if (!project) return NextResponse.json({ error: 'Proje bulunamadı' }, { status: 404 });
    
    const isProjectMember = project.members.some(m => m.user_id === uId);
    const isTeamMember = project.team.members.some(m => m.user_id === uId);
    
    if (project.visibility !== 'public' && !isProjectMember && !isTeamMember) {
      return NextResponse.json({ error: 'Bu projeye erişim yetkiniz yok' }, { status: 403 });
    }

    const tasks = await prisma.task.findMany({
      where: { project_id: projectId },
      include: {
        assignee: { select: { id: true, name: true, email: true } },
        labels: { include: { label: true } },
        comments: {
          include: { user: { select: { id: true, name: true } } },
          orderBy: { created_at: 'desc' }
        }
      },
      orderBy: { created_at: 'asc' }
    });

    return NextResponse.json(tasks);
  } catch (error) {
    console.error('Görevleri getirirken hata:', error);
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 });
  }
}

// POST /api/projects/[id]/tasks — Create a new task in a project
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const projectId = Number(id);
    if (!projectId) return NextResponse.json({ error: 'Geçersiz proje ID' }, { status: 400 });

    const body = await request.json();
    const { title, description, assigned_to, status, priority, due_date, created_by } = body;

    if (!title || !created_by) {
      return NextResponse.json({ error: 'Başlık ve oluşturan kişi zorunludur' }, { status: 400 });
    }
    const uId = Number(created_by);

    // Yetki kontrolü
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      include: { members: true }
    });
    if (!project) return NextResponse.json({ error: 'Proje bulunamadı' }, { status: 404 });
    
    // Yalnızca projeye açıkça eklenen kişiler (İzleyici hariç) görev oluşturabilir
    const isProjectMember = project.members.some(m => m.user_id === uId);
    if (!isProjectMember) {
      return NextResponse.json({ error: 'İzleyici rolündesiniz, görev ekleyemezsiniz' }, { status: 403 });
    }

    const newTask = await prisma.task.create({
      data: {
        project_id: projectId,
        title,
        description: description || null,
        assigned_to: assigned_to ? Number(assigned_to) : null,
        status: status || 'todo',
        priority: priority || 'medium',
        due_date: due_date ? new Date(due_date) : null,
        created_by: uId,
      },
      include: {
        assignee: { select: { id: true, name: true, email: true } },
        labels: { include: { label: true } },
        comments: true,
      }
    });

    if (newTask.assignee && newTask.assigned_to !== uId) {
      const creator = await prisma.user.findUnique({ where: { id: uId } });
      const creatorName = creator?.name || 'Bir kullanıcı';
      
      // 1. Create In-App Notification
      await prisma.notification.create({
        data: {
          user_id: newTask.assigned_to!,
          content: `${creatorName} size ${project.name} projesinde "${newTask.title}" görevini atadı.`,
          type: 'task_assigned',
          related_entity_type: 'task',
          related_entity_id: newTask.id,
          email_sent: true
        }
      });

      // 2. Send Real Email (via SMTP or Ethereal)
      await sendTaskAssignmentEmail(
        newTask.assignee.email,
        newTask.title,
        project.name,
        creatorName
      );
    }

    return NextResponse.json(newTask, { status: 201 });
  } catch (error) {
    console.error('Görev oluştururken hata:', error);
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 });
  }
}
