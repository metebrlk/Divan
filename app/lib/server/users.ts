import { prisma } from './prisma';

/** İstemciye gönderilen oturum kullanıcısı (şifre ve API anahtarı hariç). */
export async function publicUser(userId: number) {
  const user = await prisma.user.findFirst({
    where: { id: userId, deleted_at: null },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      bio: true,
      is_demo: true,
      created_at: true,
      team_memberships: {
        where: { team: { deleted_at: null } },
        select: { team: { select: { id: true, name: true } }, role: { select: { id: true, name: true } } },
      },
    },
  });
  if (!user) return null;
  const { team_memberships, ...rest } = user;
  return {
    ...rest,
    teams: team_memberships.map((m) => ({ team_id: m.team.id, name: m.team.name, role_id: m.role.id, role: m.role.name })),
  };
}

export const userSummary = { select: { id: true, name: true, email: true } } as const;
