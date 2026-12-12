import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { getUserFromRequest, unauthorizedResponse } from '@/app/lib/auth';
import { sendTaskAssignmentEmail } from '@/app/lib/email';
import { hasProjectPermission } from '@/app/lib/permissions';

// GET /api/projects/[id]/tasks — Fetch all tasks for a specific project
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const projectId = Number(id);
    const authUser = await getUserFromRequest(request);
    if (!authUser) return unauthorizedResponse();

    if (!projectId) return NextResponse.json({ error: 'Geçersiz istek' }, { status: 400 });
    const uId = authUser.userId;

    // Yetki kontrolü (Proje var mı, public mi, üye mi veya ekipte mi?)
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      include: { members: true, team: { include: { members: true } } }
    });

    if (!project) return NextResponse.json({ error: 'Proje bulunamadı' }, { status: 404 });
    
    const isProjectMember = project.members.some(m => m.user_id === uId);
    const isTeamMember = project.team.members.some(m => m.user_id === uId);
    
    if (project.visibility !== 'public' && !isProjectMember) {
      return NextResponse.json({ error: 'Bu projeye erişim yetkiniz yok (Kısıtlı)' }, { status: 403 });
    }

    const tasks = await prisma.task.findMany({
      where: { project_id: projectId },
      include: {
        assignees: { include: { user: { select: { id: true, name: true, email: true } } } },
        assigned_teams: { include: { team: { select: { id: true, name: true } } } },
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

    const authUser = await getUserFromRequest(request);
    if (!authUser) return unauthorizedResponse();
    const uId = authUser.userId;

    const body = await request.json();
    const { title, description, assignees, assigned_teams, status, priority, due_date } = body;

    if (!title) {
      return NextResponse.json({ error: 'Başlık zorunludur' }, { status: 400 });
    }

    const project = await prisma.project.findUnique({
      where: { id: projectId },
    });
    if (!project) return NextResponse.json({ error: 'Proje bulunamadı' }, { status: 404 });

    const hasPerm = await hasProjectPermission(uId, projectId, 'task.create');
    if (!hasPerm) {
      return NextResponse.json({ error: 'Bu projede görev oluşturma yetkiniz yok' }, { status: 403 });
    }

    const newTask = await prisma.task.create({
      data: {
        project_id: projectId,
        title,
        description: description || null,
        status: status || 'todo',
        priority: priority || 'medium',
        due_date: due_date ? new Date(due_date) : null,
        created_by: uId,
        assignees: assignees && assignees.length > 0 ? {
          create: assignees.map((id: number) => ({ user_id: id }))
        } : undefined,
        assigned_teams: assigned_teams && assigned_teams.length > 0 ? {
          create: assigned_teams.map((id: number) => ({ team_id: id }))
        } : undefined,
      },
      include: {
        assignees: { include: { user: { select: { id: true, name: true, email: true } } } },
        assigned_teams: { include: { team: { select: { id: true, name: true } } } },
        labels: { include: { label: true } },
        comments: true,
      }
    });

    if (assignees && assignees.length > 0) {
      const creator = await prisma.user.findUnique({ where: { id: uId } });
      let roleName = 'Yönetici';
      const projMem = await prisma.projectMember.findFirst({
        where: { project_id: project.id, user_id: uId },
        include: { role: true }
      });
      if (projMem) {
        roleName = projMem.role.name;
      } else {
        const teamMem = await prisma.teamMember.findFirst({
          where: { team_id: project.team_id, user_id: uId },
          include: { role: true }
        });
        if (teamMem) roleName = teamMem.role.name;
      }
      
      const creatorName = creator?.name ? `${creator.name} (${roleName})` : `Bir yönetici`;
      
      const priorityMap: any = { urgent: 'Acil', high: 'Yüksek', medium: 'Orta', low: 'Düşük' };
      const priorityText = newTask.priority ? ` [${priorityMap[newTask.priority] || newTask.priority}] öncelikle` : '';

      for (const assigneeId of assignees) {
        if (assigneeId !== uId) {
          const userObj = newTask.assignees.find(a => a.user_id === assigneeId)?.user;
          if (userObj) {
            // 1. Create In-App Notification
            await prisma.notification.create({
              data: {
                user_id: assigneeId,
                content: `${creatorName} size ${project.name} projesinde "${newTask.title}" görevini${priorityText} atadı.`,
                type: 'task_assigned',
                related_entity_type: 'task',
                related_entity_id: newTask.id,
                email_sent: true
              }
            });

            // 2. Send Real Email (via SMTP or Ethereal)
            sendTaskAssignmentEmail(
              userObj.email,
              newTask.title,
              project.name,
              creatorName
            ).catch(e => console.error("Görev atama maili başarısız:", e));
          }
        }
      }
    }

    // Aktivite Kaydı oluştur
    const creatorUser = await prisma.user.findUnique({ where: { id: uId } });
    await prisma.activityLog.create({
      data: {
        project_id: projectId,
        user_id: uId,
        action_type: 'TASK_CREATED',
        details: `${creatorUser?.name || 'Bir kullanıcı'} "${title}" görevini oluşturdu.`
      }
    });

    return NextResponse.json(newTask, { status: 201 });
  } catch (error) {
    console.error('Görev oluştururken hata:', error);
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 });
  }
}
