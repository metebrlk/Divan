import { prisma } from '@/app/lib/server/prisma';
import { authed, notFound, readJson, text, toId } from '@/app/lib/server/api';

// POST /api/meetings/notes — katılımcının toplantıya dair kişisel notunu kaydet
export const POST = authed(async (request, { session }) => {
  const body = await readJson(request);
  const meetingId = toId(body.meeting_id, 'toplantı');
  const result = await prisma.meetingParticipant.updateMany({
    where: { meeting_id: meetingId, user_id: session.userId },
    data: { personal_notes: text(body.personal_notes, { max: 10000, field: 'Not' }) },
  });
  if (result.count === 0) throw notFound('Bu toplantının katılımcısı değilsiniz.');
  return { success: true };
});
