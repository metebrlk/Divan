import { prisma } from '@/app/lib/prisma';

/**
 * Checks if a user has a specific permission in a specific team.
 * The user must be a member of the team, and their assigned role must have the permission.
 * Admins (role_id = 1) always have all permissions.
 */
export async function hasTeamPermission(userId: number, teamId: number, permissionKey: string): Promise<boolean> {
  const teamMember = await prisma.teamMember.findUnique({
    where: { team_id_user_id: { team_id: teamId, user_id: userId } },
    include: { role: { include: { role_permissions: { include: { permission: true } } } } }
  });

  if (!teamMember) return false;
  
  // Global Admin bypass
  if (teamMember.role_id === 1) return true;

  // Check if role has the specific permission
  const hasPerm = teamMember.role.role_permissions.some(rp => rp.permission.permission_key === permissionKey);
  return hasPerm;
}

/**
 * Checks if a user has a specific permission in a specific project.
 * The user must be a member of the project, and their assigned role must have the permission.
 * Project Managers (role_id = 2) or Admins (role_id = 1) typically bypass this if we define it, 
 * but since we are moving to dynamic permissions, we just check if the role has the permission.
 * We still keep role_id = 1 (Admin) as a global bypass for safety.
 */
export async function hasProjectPermission(userId: number, projectId: number, permissionKey: string): Promise<boolean> {
  const projectMember = await prisma.projectMember.findUnique({
    where: { project_id_user_id: { project_id: projectId, user_id: userId } },
    include: { role: { include: { role_permissions: { include: { permission: true } } } } }
  });

  if (!projectMember) {
    // If not a direct project member, check if they are a team Admin?
    // In many systems, Team Admins implicitly have access to all projects.
    const project = await prisma.project.findUnique({ where: { id: projectId } });
    if (project) {
       const teamAdmin = await prisma.teamMember.findUnique({
         where: { team_id_user_id: { team_id: project.team_id, user_id: userId } }
       });
       if (teamAdmin && teamAdmin.role_id === 1) return true;
    }
    return false;
  }

  if (projectMember.role_id === 1) return true; // Admin bypass

  // For Project Managers (role_id = 2), in case the DB seed didn't give them a specific new permission,
  // we might want a fallback, but assuming seed is perfect, we just check role_permissions.
  const hasPerm = projectMember.role.role_permissions.some(rp => rp.permission.permission_key === permissionKey);
  
  if (hasPerm) return true;
  
  // Fallback: Team Admins override project permissions
  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (project) {
      const teamAdmin = await prisma.teamMember.findUnique({
        where: { team_id_user_id: { team_id: project.team_id, user_id: userId } }
      });
      if (teamAdmin && teamAdmin.role_id === 1) return true;
  }

  return false;
}
