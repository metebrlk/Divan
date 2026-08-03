import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting seed...');

  // ─── 1. Roles ───────────────────────────────
  const roles = await Promise.all([
    prisma.role.upsert({
      where: { id: 1 },
      update: {},
      create: { id: 1, name: 'Admin' },
    }),
    prisma.role.upsert({
      where: { id: 2 },
      update: {},
      create: { id: 2, name: 'Project Manager' },
    }),
    prisma.role.upsert({
      where: { id: 3 },
      update: {},
      create: { id: 3, name: 'Member' },
    }),
    prisma.role.upsert({
      where: { id: 4 },
      update: {},
      create: { id: 4, name: 'Viewer' },
    }),
  ]);
  console.log(`✅ ${roles.length} roles created`);

  // ─── 2. Permissions ──────────────────────────────
  const permissionKeys = [
    'task.create',
    'task.update',
    'task.delete',
    'task.assign',
    'task.view',
    'project.create',
    'project.update',
    'project.delete',
    'project.view',
    'member.invite',
    'member.remove',
    'member.role_change',
    'team.update',
    'team.delete',
    'meeting.create',
    'meeting.update',
    'meeting.delete',
    'comment.create',
    'comment.delete',
    'attachment.upload',
    'attachment.delete',
  ];

  const permissions = [];
  for (let i = 0; i < permissionKeys.length; i++) {
    const p = await prisma.permission.upsert({
      where: { permission_key: permissionKeys[i] },
      update: {},
      create: { permission_key: permissionKeys[i] },
    });
    permissions.push(p);
  }
  console.log(`✅ ${permissions.length} permissions created`);

  // ─── 3. Role-Permissions ───────────────────
  // Admin: all permissions
  for (const p of permissions) {
    await prisma.rolePermission.upsert({
      where: { role_id_permission_id: { role_id: 1, permission_id: p.id } },
      update: {},
      create: { role_id: 1, permission_id: p.id },
    });
  }

  // Project Manager: task.*, project.create/update/view, member.invite, meeting.*, comment.*, attachment.*
  const pmPermissions = permissions.filter(p =>
    p.permission_key.startsWith('task.') ||
    ['project.create', 'project.update', 'project.view', 'member.invite', 'meeting.create', 'meeting.update', 'comment.create', 'comment.delete', 'attachment.upload', 'attachment.delete'].includes(p.permission_key)
  );
  for (const p of pmPermissions) {
    await prisma.rolePermission.upsert({
      where: { role_id_permission_id: { role_id: 2, permission_id: p.id } },
      update: {},
      create: { role_id: 2, permission_id: p.id },
    });
  }

  // Member: task.create/update/view, project.view, comment.create, attachment.upload
  const memberPermissions = permissions.filter(p =>
    ['task.create', 'task.update', 'task.view', 'project.view', 'comment.create', 'attachment.upload'].includes(p.permission_key)
  );
  for (const p of memberPermissions) {
    await prisma.rolePermission.upsert({
      where: { role_id_permission_id: { role_id: 3, permission_id: p.id } },
      update: {},
      create: { role_id: 3, permission_id: p.id },
    });
  }

  // Viewer: only view permissions
  const viewerPermissions = permissions.filter(p =>
    ['task.view', 'project.view'].includes(p.permission_key)
  );
  for (const p of viewerPermissions) {
    await prisma.rolePermission.upsert({
      where: { role_id_permission_id: { role_id: 4, permission_id: p.id } },
      update: {},
      create: { role_id: 4, permission_id: p.id },
    });
  }
  console.log('✅ Role-permission assignments completed');

  // ─── 4. Test Users ───────────────────
  const hashedPassword = await bcrypt.hash('123456', 10);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@taskflow.com' },
    update: {},
    create: {
      name: 'Kemal Can',
      email: 'admin@taskflow.com',
      password_hash: hashedPassword,
      email_verified_at: new Date(),
    },
  });

  const user2 = await prisma.user.upsert({
    where: { email: 'ayse@taskflow.com' },
    update: {},
    create: {
      name: 'Ayşe Yılmaz',
      email: 'ayse@taskflow.com',
      password_hash: hashedPassword,
      email_verified_at: new Date(),
    },
  });

  const user3 = await prisma.user.upsert({
    where: { email: 'mehmet@taskflow.com' },
    update: {},
    create: {
      name: 'Mehmet Demir',
      email: 'mehmet@taskflow.com',
      password_hash: hashedPassword,
      email_verified_at: new Date(),
    },
  });
  console.log('✅ 3 test users created');

  // ─── 5. Test Team ──────────────────────────
  const team = await prisma.team.upsert({
    where: { id: 1 },
    update: {},
    create: {
      name: 'Software Team',
      created_by: admin.id,
    },
  });

  // Add members
  await prisma.teamMember.upsert({
    where: { team_id_user_id: { team_id: team.id, user_id: admin.id } },
    update: {},
    create: { team_id: team.id, user_id: admin.id, role_id: 1 }, // Admin
  });
  await prisma.teamMember.upsert({
    where: { team_id_user_id: { team_id: team.id, user_id: user2.id } },
    update: {},
    create: { team_id: team.id, user_id: user2.id, role_id: 2 }, // Project Manager
  });
  await prisma.teamMember.upsert({
    where: { team_id_user_id: { team_id: team.id, user_id: user3.id } },
    update: {},
    create: { team_id: team.id, user_id: user3.id, role_id: 3 }, // Member
  });
  console.log('✅ Test team + 3 members created');

  // ─── 6. Test Project ─────────────────────────
  const project = await prisma.project.upsert({
    where: { id: 1 },
    update: {},
    create: {
      team_id: team.id,
      name: 'TaskFlow MVP',
      description: 'First release of workflow platform',
      created_by: admin.id,
    },
  });

  // Add members
  await prisma.projectMember.upsert({
    where: { project_id_user_id: { project_id: project.id, user_id: admin.id } },
    update: {},
    create: { project_id: project.id, user_id: admin.id, role_id: 1 },
  });
  await prisma.projectMember.upsert({
    where: { project_id_user_id: { project_id: project.id, user_id: user2.id } },
    update: {},
    create: { project_id: project.id, user_id: user2.id, role_id: 2 },
  });
  console.log('✅ Test project + 2 members created');

  console.log('🎉 Seed completed!');
}

main()
  .catch((e) => {
    console.error('❌ Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
