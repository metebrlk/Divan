import type { Prisma } from '@prisma/client';
import { prisma } from './prisma';
import { forbidden } from './api';
import { getProjectAccess, getTeamAccess } from './access';
import { ROLE } from '@/app/lib/roles';

// Katılımcıların kişisel notları başkalarına gönderilmez; yalnızca istekte bulunanın notu `my_notes` olarak eklenir.
export const meetingInclude = {
  project: { select: { id: true, name: true, team_id: true } },
  creator: { select: { id: true, name: true, email: true } },
  participants: {
    select: { user_id: true, attended: true, user: { select: { id: true, name: true, email: true } } },
  },
  comments: {
    include: { user: { select: { id: true, name: true } } },
    orderBy: { created_at: 'desc' as const },
  },
  _count: { select: { comments: true } },
} satisfies Prisma.MeetingInclude;

export async function withMyNotes<T extends { id: number }>(userId: number, meetings: T[]) {
  const mine = await prisma.meetingParticipant.findMany({
    where: { user_id: userId, meeting_id: { in: meetings.map((m) => m.id) } },
    select: { meeting_id: true, personal_notes: true },
  });
  return meetings.map((m) => ({ ...m, my_notes: mine.find((n) => n.meeting_id === m.id)?.personal_notes ?? '' }));
}

/**
 * Seçilen ekip ve projelere göre katılımcıları belirler. Kullanıcı her ekipte üye olmalı ve
 * her projede toplantı oluşturma yetkisine sahip olmalıdır.
 */
export async function resolveParticipants(
  userId: number,
  teamIds: number[],
  projectIds: number[],
  onlyManagers = false,
): Promise<Set<number>> {
  const participants = new Set<number>();
  const managerRoles = [ROLE.ADMIN, ROLE.MANAGER] as number[];

  for (const teamId of teamIds) {
    const access = await getTeamAccess(userId, teamId);
    if (!access) throw forbidden('Üyesi olmadığınız bir ekip için toplantı oluşturamazsınız.');
    if (!access.permissions.has('meeting.create')) throw forbidden('Bu ekipte toplantı oluşturma yetkiniz yok.');
    const members = await prisma.teamMember.findMany({ where: { team_id: teamId }, select: { user_id: true, role_id: true } });
    members.filter((m) => !onlyManagers || managerRoles.includes(m.role_id)).forEach((m) => participants.add(m.user_id));
  }
  for (const projectId of projectIds) {
    const access = await getProjectAccess(userId, projectId);
    if (!access?.permissions.has('meeting.create')) {
      throw forbidden('Seçilen projelerden birinde toplantı oluşturma yetkiniz yok.');
    }
    const members = await prisma.projectMember.findMany({ where: { project_id: projectId }, select: { user_id: true, role_id: true } });
    members.filter((m) => !onlyManagers || managerRoles.includes(m.role_id)).forEach((m) => participants.add(m.user_id));
  }
  participants.add(userId);
  return participants;
}

export function formatMeetingDate(date: Date) {
  return date.toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Istanbul' });
}
