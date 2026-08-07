import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  const deletedProjects = await prisma.project.findMany({
    where: { deleted_at: { not: null } },
    select: { id: true, deleted_at: true }
  });

  let totalUpdated = 0;
  for (const p of deletedProjects) {
    const res = await prisma.task.updateMany({
      where: { project_id: p.id, deleted_at: null },
      data: { deleted_at: p.deleted_at }
    });
    totalUpdated += res.count;
  }
  console.log(`Cleanup done. Updated ${totalUpdated} tasks.`);
}

main()
  .catch(e => console.error(e))
  .finally(async () => {
    await prisma.$disconnect();
  });
