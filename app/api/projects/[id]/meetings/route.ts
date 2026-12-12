import { prisma } from '@/app/lib/server/prisma';
import { authed, badRequest, readJson, requiredText, text, toDate, toId } from '@/app/lib/server/api';
import { requireProjectAccess } from '@/app/lib/server/access';
import { formatMeetingDate, meetingInclude, resolveParticipants, withMyNotes } from '@/app/lib/server/meetings';
import { notify } from '@/app/lib/server/notify';

type Params = { id: string };

// GET /api/projects/[id]/meetings — projenin toplantıları
export const GET = authed<Params>(async (_request, { session, params }) => {
  const projectId = toId(params.id, 'proje ID');
  await requireProjectAccess(session.userId, projectId);
  const meetings = await prisma.meeting.findMany({ where: { project_id: projectId }, include: meetingInclude, orderBy: { date: 'asc' } });
  return withMyNotes(session.userId, meetings);
});

// POST /api/projects/[id]/meetings — proje toplantısı; projenin doğrudan üyeleri katılımcı olur
export const POST = authed<Params>(async (request, { session, params }) => {
  const projectId = toId(params.id, 'proje ID');
  const body = await readJson(request);
  const date = toDate(body.date, 'toplantı tarihi');
  if (!date) throw badRequest('Toplantı tarihi zorunludur.');
  const participants = await resolveParticipants(session.userId, [], [projectId]);

  const meeting = await prisma.meeting.create({
    data: {
      project_id: projectId,
      title: requiredText(body.title, 'Başlık', 200),
      description: text(body.description, { max: 5000, field: 'Açıklama' }),
      date,
      created_by: session.userId,
      participants: { create: Array.from(participants).map((user_id) => ({ user_id })) },
    },
    include: meetingInclude,
  });
  await notify(participants, {
    content: `${session.name} sizi "${meeting.title}" toplantısına davet etti (${formatMeetingDate(meeting.date)}).`,
    type: 'meeting_invite',
    entityType: 'meeting',
    entityId: meeting.id,
  }, session.userId);
  return Response.json(meeting, { status: 201 });
});
