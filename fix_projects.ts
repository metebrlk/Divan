import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  const deletedTeams = await prisma.team.findMany({
    where: { deleted_at: { not: null } },
    select: { id: true, deleted_at: true }
  });

  let projectsUpdated = 0;
  let tasksUpdated = 0;

  for (const team of deletedTeams) {
    // Find projects in this team that are not soft-deleted
    const projects = await prisma.project.findMany({
      where: { team_id: team.id, deleted_at: null },
      select: { id: true }
    });

    if (projects.length > 0) {
      const projectIds = projects.map(p => p.id);
      
      const resProj = await prisma.project.updateMany({
        where: { id: { in: projectIds } },
        data: { deleted_at: team.deleted_at }
      });
      projectsUpdated += resProj.count;

      const resTask = await prisma.task.updateMany({
        where: { project_id: { in: projectIds }, deleted_at: null },
        data: { deleted_at: team.deleted_at }
      });
      tasksUpdated += resTask.count;
    }
  }

  console.log(`Cleanup done. Updated ${projectsUpdated} projects and ${tasksUpdated} tasks.`);
}

main()
  .catch(e => console.error(e))
  .finally(async () => {
    await prisma.$disconnect();
  });
