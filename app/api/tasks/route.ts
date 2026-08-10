import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';

// GET /api/tasks?projectId=X or ?userId=X — Fetch tasks
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get('projectId');
    const userId = searchParams.get('userId');

    if (!projectId && !userId) {
      return NextResponse.json({ error: 'projectId or userId is required' }, { status: 400 });
    }

    const where: any = { deleted_at: null, project: { deleted_at: null } };
    if (projectId) where.project_id = parseInt(projectId);
    if (userId) {
      const uId = parseInt(userId);
      where.OR = [
        { assignees: { some: { user_id: uId } } },
        { assigned_teams: { some: { team: { members: { some: { user_id: uId } } } } } }
      ];
    }

    const tasks = await prisma.task.findMany({
      where,
      include: {
        assignees: { include: { user: { select: { id: true, name: true, email: true } } } },
        assigned_teams: { include: { team: { select: { id: true, name: true } } } },
        creator: { select: { id: true, name: true } },
        project: { select: { id: true, name: true } },
        labels: { include: { label: true } },
        subtasks: true,
        _count: { select: { comments: true, subtasks: true } }
      },
      orderBy: { created_at: 'desc' }
    });

    return NextResponse.json(tasks);
  } catch (error) {
    console.error('Tasks GET error:', error);
    return NextResponse.json({ error: 'Error loading tasks' }, { status: 500 });
  }
}

// POST /api/tasks — Create a new task
export async function POST(request: Request) {
  try {
    const { project_id, title, description, status, priority, due_date, assignees, assigned_teams, created_by, parent_task_id } = await request.json();

    if (!project_id || !title || !created_by) {
      return NextResponse.json({ error: 'project_id, title, and created_by are required.' }, { status: 400 });
    }

    const task = await prisma.task.create({
      data: {
        project_id: parseInt(project_id),
        title,
        description: description || null,
        status: status || 'todo',
        priority: priority || null,
        due_date: due_date ? new Date(due_date) : null,
        created_by: parseInt(created_by),
        parent_task_id: parent_task_id ? parseInt(parent_task_id) : null,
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
        creator: { select: { id: true, name: true } },
        labels: { include: { label: true } },
        subtasks: true,
        _count: { select: { comments: true, subtasks: true } }
      }
    });

    return NextResponse.json(task, { status: 201 });
  } catch (error) {
    console.error('Tasks POST error:', error);
    return NextResponse.json({ error: 'Error creating task' }, { status: 500 });
  }
}
