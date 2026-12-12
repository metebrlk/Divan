import type { Prisma } from '@prisma/client';
import { prisma } from '@/app/lib/server/prisma';
import { authed, forbidden, readJson, requiredText, text, toDate, toId, toIdList } from '@/app/lib/server/api';
import { requireMeetingAccess } from '@/app/lib/server/access';
import { formatMeetingDate, meetingInclude, resolveParticipants, withMyNotes } from '@/app/lib/server/meetings';
import { deleteMeeting } from '@/app/lib/server/meeting-delete';
import { notify } from '@/app/lib/server/notify';

type Params = { id: string };

// GET /api/meetings/[id]
export const GET = authed<Params>(async (_request, { session, params }) => {
  const meeting = await requireMeetingAccess(session.userId, toId(params.id, 'toplantı ID'));
  const full = await prisma.meeting.findUniqueOrThrow({ where: { id: meeting.id }, include: meetingInclude });
  return (await withMyNotes(session.userId, [full]))[0];
});

// PUT /api/meetings/[id] — bilgileri güncelle / ertele / yeni katılımcı ekle (yalnızca oluşturan)
export const PUT = authed<Params>(async (request, { session, params }) => {
  const meeting = await requireMeetingAccess(session.userId, toId(params.id, 'toplantı ID'));
  if (meeting.created_by !== session.userId) throw forbidden('Toplantıyı yalnızca oluşturan kişi düzenleyebilir.');
  const body = await readJson(request);

  const data: Prisma.MeetingUpdateInput = {};
  if (body.title !== undefined) data.title = requiredText(body.title, 'Başlık', 200);
  if (body.description !== undefined) data.description = text(body.description, { max: 5000, field: 'Açıklama' });
  const newDate = body.date !== undefined ? toDate(body.date, 'toplantı tarihi') : null;
  if (newDate) data.date = newDate;

  const projectIds = toIdList(body.new_project_ids, 'projeler');
  const teamIds = toIdList(body.new_team_ids, 'ekipler');
  let added: number[] = [];
  if (projectIds.length > 0 || teamIds.length > 0) {
    const wanted = await resolveParticipants(session.userId, teamIds, projectIds);
    const existing = await prisma.meetingParticipant.findMany({ where: { meeting_id: meeting.id }, select: { user_id: true } });
    added = Array.from(wanted).filter((id) => !existing.some((e) => e.user_id === id));
    if (added.length > 0) data.participants = { create: added.map((user_id) => ({ user_id })) };
  }

  const updated = await prisma.meeting.update({ where: { id: meeting.id }, data, include: meetingInclude });
  const when = formatMeetingDate(updated.date);

  if (added.length > 0) {
    await notify(added, {
      content: `${session.name} sizi "${updated.title}" toplantısına ekledi (${when}).`,
      type: 'meeting_invite',
      entityType: 'meeting',
      entityId: updated.id,
    }, session.userId);
  }
  if (newDate && newDate.getTime() !== meeting.date.getTime()) {
    const others = updated.participants.map((p) => p.user_id).filter((id) => !added.includes(id));
    await notify(others, {
      content: `"${updated.title}" toplantısının zamanı ${when} olarak değişti.`,
      type: 'meeting_invite',
      entityType: 'meeting',
      entityId: updated.id,
    }, session.userId);
  }
  return (await withMyNotes(session.userId, [updated]))[0];
});

// DELETE /api/meetings/[id]
export const DELETE = authed<Params>(async (_request, { session, params }) => {
  await deleteMeeting(session.userId, toId(params.id, 'toplantı ID'));
  return { success: true };
});
