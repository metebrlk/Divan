import { prisma } from '@/app/lib/server/prisma';
import { authed, badRequest, readJson, requiredText, text, toDate, toId, toIdList } from '@/app/lib/server/api';
import { formatMeetingDate, meetingInclude, resolveParticipants, withMyNotes } from '@/app/lib/server/meetings';
import { notify } from '@/app/lib/server/notify';
import { deleteMeeting } from '@/app/lib/server/meeting-delete';

// GET /api/meetings — oluşturduğum ya da katılımcısı olduğum toplantılar
export const GET = authed(async (_request, { session }) => {
  const uid = session.userId;
  const meetings = await prisma.meeting.findMany({
    where: {
      OR: [{ created_by: uid }, { participants: { some: { user_id: uid } } }],
      AND: [{ OR: [{ project_id: null }, { project: { deleted_at: null } }] }],
    },
    include: meetingInclude,
    orderBy: { date: 'asc' },
  });
  return withMyNotes(uid, meetings);
});

// POST /api/meetings — ekip(ler) ve/veya proje(ler) için toplantı oluştur
export const POST = authed(async (request, { session }) => {
  const body = await readJson(request);
  const projectIds = toIdList(body.project_ids, 'projeler');
  const teamIds = toIdList(body.team_ids, 'ekipler');
  if (projectIds.length === 0 && teamIds.length === 0) throw badRequest('En az bir ekip ya da proje seçin.');
  const date = toDate(body.date, 'toplantı tarihi');
  if (!date) throw badRequest('Toplantı tarihi zorunludur.');

  const participants = await resolveParticipants(session.userId, teamIds, projectIds, body.notify_only_managers === true);
  const meeting = await prisma.meeting.create({
    data: {
      title: requiredText(body.title, 'Başlık', 200),
      description: text(body.description, { max: 5000, field: 'Açıklama' }),
      date,
      // Toplantı birden fazla projeyi kapsayabilir; yapay zekâ görev çıkarımı için ilki referans alınır
      project_id: projectIds[0] ?? null,
      created_by: session.userId,
      participants: { create: Array.from(participants).map((user_id) => ({ user_id })) },
    },
    include: meetingInclude,
  });

  await notify(
    participants,
    {
      content: `${session.name} sizi "${meeting.title}" toplantısına davet etti (${formatMeetingDate(meeting.date)}).`,
      type: 'meeting_invite',
      entityType: 'meeting',
      entityId: meeting.id,
    },
    session.userId,
  );
  return Response.json(meeting, { status: 201 });
});

// DELETE /api/meetings?id=X — eski istemciler için; /api/meetings/[id] ile aynı
export const DELETE = authed(async (request, { session }) => {
  await deleteMeeting(session.userId, toId(new URL(request.url).searchParams.get('id'), 'toplantı'));
  return { success: true };
});
