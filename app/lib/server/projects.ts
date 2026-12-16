import { prisma } from './prisma';
import { badRequest } from './api';
import { getProjectAccess } from './access';
import { ROLE } from '@/app/lib/roles';

/** Projede görev atanabilecek / rol verilebilecek kullanıcılar: sahibi ekip + misafir ekiplerin üyeleri. */
export async function projectTeamIds(projectId: number): Promise<number[]> {
  const project = await prisma.project.findUniqueOrThrow({
    where: { id: projectId },
    select: { team_id: true, guest_teams: { where: { team: { deleted_at: null } }, select: { team_id: true } } },
  });
  return [project.team_id, ...project.guest_teams.map((g) => g.team_id)];
}

export async function eligibleUserIds(projectId: number): Promise<Set<number>> {
  const teamIds = await projectTeamIds(projectId);
  const members = await prisma.teamMember.findMany({ where: { team_id: { in: teamIds } }, select: { user_id: true } });
  return new Set(members.map((m) => m.user_id));
}

export async function assertAssignable(projectId: number, userIds: number[], teamIds: number[]) {
  if (userIds.length > 0) {
    const eligible = await eligibleUserIds(projectId);
    if (userIds.some((id) => !eligible.has(id))) throw badRequest('Görev yalnızca projedeki ekiplerin üyelerine atanabilir.');
    for (const id of userIds) {
      const access = await getProjectAccess(id, projectId);
      if (!access || access.roleId === ROLE.VIEWER) throw badRequest('İzleyiciler ve projeye erişimi olmayanlar göreve atanamaz.');
    }
  }
  if (teamIds.length > 0) {
    const allowed = new Set(await projectTeamIds(projectId));
    if (teamIds.some((id) => !allowed.has(id))) throw badRequest('Görev yalnızca projedeki ekiplere atanabilir.');
  }
}

export const taskInclude = {
  assignees: { include: { user: { select: { id: true, name: true, email: true } } } },
  assigned_teams: { include: { team: { select: { id: true, name: true } } } },
  labels: { include: { label: true } },
  creator: { select: { id: true, name: true } },
  project: { select: { id: true, name: true } },
  comments: {
    include: { user: { select: { id: true, name: true } } },
    orderBy: { created_at: 'desc' as const },
  },
  _count: { select: { comments: true } },
  blocked_by: {
    where: { depends_on: { deleted_at: null } },
    select: { depends_on: { select: { id: true, title: true, status: true } } },
  },
  blocking: {
    where: { task: { deleted_at: null } },
    select: { task: { select: { id: true, title: true, status: true } } },
  },
};

export async function logActivity(projectId: number, userId: number | null, action: string, details: string) {
  await prisma.activityLog.create({ data: { project_id: projectId, user_id: userId, action_type: action, details } });
}
