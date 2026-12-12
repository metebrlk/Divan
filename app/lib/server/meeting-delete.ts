import { prisma } from './prisma';
import { forbidden } from './api';
import { requireMeetingAccess } from './access';

/** Toplantıyı yalnızca oluşturan kişi silebilir. Katılımcılar ve yorumlar cascade ile silinir. */
export async function deleteMeeting(userId: number, meetingId: number) {
  const meeting = await requireMeetingAccess(userId, meetingId);
  if (meeting.created_by !== userId) throw forbidden('Toplantıyı yalnızca oluşturan kişi silebilir.');
  await prisma.meeting.delete({ where: { id: meeting.id } });
}
