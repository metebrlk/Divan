import type { Prisma } from '@prisma/client';
import { prisma } from '@/app/lib/server/prisma';
import { authed, badRequest, notFound, optionalId, readJson, requiredText, toId } from '@/app/lib/server/api';
import { requireMeetingAccess } from '@/app/lib/server/access';

const COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function color(value: unknown) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || !COLOR_RE.test(value)) throw badRequest('Renk #RRGGBB biçiminde olmalı.');
  return value;
}

async function meetingId(userId: number, value: unknown) {
  const id = optionalId(value, 'toplantı');
  if (id) await requireMeetingAccess(userId, id);
  return id;
}

const include = { meeting: { select: { id: true, title: true, date: true } } };

// GET /api/notes — kişisel notlarım (sabitlenenler önce)
export const GET = authed(async (_request, { session }) =>
  prisma.personalNote.findMany({
    where: { user_id: session.userId },
    orderBy: [{ pinned: 'desc' }, { created_at: 'desc' }],
    include,
  }),
);

// POST /api/notes
export const POST = authed(async (request, { session }) => {
  const body = await readJson(request);
  const note = await prisma.personalNote.create({
    data: {
      user_id: session.userId,
      title: requiredText(body.title, 'Başlık', 200),
      content: requiredText(body.content, 'İçerik', 10000),
      color: color(body.color),
      meeting_id: await meetingId(session.userId, body.meeting_id),
    },
    include,
  });
  return Response.json(note, { status: 201 });
});

// PATCH /api/notes — { id, ...güncellenecek alanlar }
export const PATCH = authed(async (request, { session }) => {
  const body = await readJson(request);
  const id = toId(body.id, 'not');
  const existing = await prisma.personalNote.findFirst({ where: { id, user_id: session.userId } });
  if (!existing) throw notFound('Not bulunamadı');

  const data: Prisma.PersonalNoteUncheckedUpdateInput = {};
  if (body.title !== undefined) data.title = requiredText(body.title, 'Başlık', 200);
  if (body.content !== undefined) data.content = requiredText(body.content, 'İçerik', 10000);
  if (body.color !== undefined) data.color = color(body.color);
  if (body.pinned !== undefined) data.pinned = body.pinned === true;
  if (body.meeting_id !== undefined) data.meeting_id = await meetingId(session.userId, body.meeting_id);
  return prisma.personalNote.update({ where: { id }, data, include });
});

// DELETE /api/notes?id=X
export const DELETE = authed(async (request, { session }) => {
  const id = toId(new URL(request.url).searchParams.get('id'), 'not');
  const result = await prisma.personalNote.deleteMany({ where: { id, user_id: session.userId } });
  if (result.count === 0) throw notFound('Not bulunamadı');
  return { success: true };
});

