import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  const teams = await prisma.team.findMany({
    where: { team_code: null }
  });

  console.log(`Found ${teams.length} teams without a team_code.`);

  for (const team of teams) {
    const code = 'TEAM-' + Math.random().toString(36).substring(2, 8).toUpperCase();
    await prisma.team.update({
      where: { id: team.id },
      data: { team_code: code }
    });
    console.log(`Updated team ${team.name} with code ${code}`);
  }
}

main()
  .catch(e => console.error(e))
  .finally(() => prisma.$disconnect());
