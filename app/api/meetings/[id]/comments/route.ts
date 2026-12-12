import { prisma } from '@/app/lib/server/prisma';
import { authed, readJson, requiredText, toId } from '@/app/lib/server/api';
import { requireMeetingAccess } from '@/app/lib/server/access';

// POST /api/meetings/[id]/comments — toplantıya ortak not / yorum ekle
export const POST = authed<{ id: string }>(async (request, { session, params }) => {
  const meeting = await requireMeetingAccess(session.userId, toId(params.id, 'toplantı ID'));
  const body = await readJson(request);
  const comment = await prisma.meetingComment.create({
    data: { meeting_id: meeting.id, user_id: session.userId, content: requiredText(body.content, 'Yorum', 5000) },
    include: { user: { select: { id: true, name: true } } },
  });
  return Response.json(comment, { status: 201 });
});
