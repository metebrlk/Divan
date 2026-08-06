const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  // Sync Role id sequence
  await prisma.$executeRawUnsafe(`SELECT setval(pg_get_serial_sequence('roles', 'id'), coalesce(max(id),0) + 1, false) FROM roles;`);
  console.log("Role sequence synced");
  
  // Sync other tables just in case
  await prisma.$executeRawUnsafe(`SELECT setval(pg_get_serial_sequence('permissions', 'id'), coalesce(max(id),0) + 1, false) FROM permissions;`);
  console.log("Permission sequence synced");

  await prisma.$executeRawUnsafe(`SELECT setval(pg_get_serial_sequence('teams', 'id'), coalesce(max(id),0) + 1, false) FROM teams;`);
  console.log("Team sequence synced");
}

main()
  .catch(e => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
