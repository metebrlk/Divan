import { test, expect, type APIRequestContext } from '@playwright/test';
import { json, newClient, register } from './helpers';

// Yetki modelini gerçek API üzerinden uçtan uca doğrular:
// Ayşe ekip kurar (Yönetici), Burak bağlantıyla "Üye", Cem "İzleyici" olarak katılır.

test.describe.configure({ mode: 'serial' });

let ayse: APIRequestContext, burak: APIRequestContext, cem: APIRequestContext, outsider: APIRequestContext;
let ids: { ayse: number; burak: number; cem: number; team: number; project: number; privateProject: number; task: number };

test.beforeAll(async ({ baseURL }) => {
  [ayse, burak, cem, outsider] = await Promise.all([1, 2, 3, 4].map(() => newClient(baseURL!)));
  const [a, b, c] = await Promise.all([register(ayse, 'Ayşe Test'), register(burak, 'Burak Test'), register(cem, 'Cem Test')]);
  await register(outsider, 'Dışarıdan Biri');
  ids = { ayse: a.id, burak: b.id, cem: c.id, team: 0, project: 0, privateProject: 0, task: 0 };
});

test.afterAll(async () => {
  await Promise.all([ayse, burak, cem, outsider].map((c) => c?.dispose()));
});

test('oturumsuz API çağrısı 401 döner', async ({ request }) => {
  expect((await request.get('/api/projects')).status()).toBe(401);
  expect((await request.get('/api/auth/me')).status()).toBe(401);
});

test('zayıf şifreyle kayıt reddedilir', async ({ baseURL }) => {
  const client = await newClient(baseURL!);
  const res = await client.post('/api/auth/register', { data: { name: 'Zayıf', email: `zayif${Date.now()}@test.divan`, password: '123456' } });
  expect(res.status()).toBe(400);
  await client.dispose();
});

test('hatalı şifre denemeleri hız sınırına takılır', async ({ baseURL }) => {
  const client = await newClient(baseURL!);
  const email = `yok${Date.now()}@test.divan`;
  const statuses: number[] = [];
  for (let i = 0; i < 11; i++) {
    statuses.push((await client.post('/api/auth/login', { data: { email, password: 'Yanlis1234' } })).status());
  }
  expect(statuses.slice(0, 10).every((s) => s === 401)).toBe(true);
  expect(statuses[10]).toBe(429);
  await client.dispose();
});

test('ekip ve proje oluşturma, davet bağlantısıyla katılım', async () => {
  const team = await json(await ayse.post('/api/teams', { data: { name: 'Test Ekibi', description: 'e2e' } }), 201);
  ids.team = team.id;
  const project = await json(await ayse.post('/api/projects', { data: { team_id: team.id, name: 'Açık Proje' } }), 201);
  ids.project = project.id;
  const priv = await json(await ayse.post('/api/projects', { data: { team_id: team.id, name: 'Gizli Proje', visibility: 'private' } }), 201);
  ids.privateProject = priv.id;

  const memberLink = await json(await ayse.post('/api/invitations', { data: { teamId: team.id, roleId: 3 } }), 201);
  const viewerLink = await json(await ayse.post('/api/invitations', { data: { teamId: team.id, roleId: 4 } }), 201);
  await json(await burak.post(`/api/invitations/${memberLink.token}/accept`));
  await json(await cem.post(`/api/invitations/${viewerLink.token}/accept`));

  // Tek kullanımlık bağlantı ikinci kez kullanılamaz
  expect((await outsider.post(`/api/invitations/${memberLink.token}/accept`)).status()).toBe(400);

  const detail = await json(await ayse.get(`/api/teams/${team.id}`));
  expect(detail.members).toHaveLength(3);
});

test('üye, Yönetici rolüyle davet bağlantısı oluşturamaz', async () => {
  const res = await burak.post('/api/invitations', { data: { teamId: ids.team, roleId: 1 } });
  expect([403]).toContain(res.status());
});

test('proje görünürlüğü: gizli proje yalnızca eklenen kişilere açık', async () => {
  const burakProjects = await json<{ id: number }[]>(await burak.get('/api/projects'));
  expect(burakProjects.map((p) => p.id)).toContain(ids.project);
  expect(burakProjects.map((p) => p.id)).not.toContain(ids.privateProject);
  expect((await burak.get(`/api/projects/${ids.privateProject}`)).status()).toBe(404);
  expect((await outsider.get(`/api/projects/${ids.project}`)).status()).toBe(404);
  expect((await outsider.get(`/api/teams/${ids.team}`)).status()).toBe(404);
});

test('görev akışı: üye oluşturur, izleyici değiştiremez', async () => {
  const task = await json(
    await burak.post(`/api/projects/${ids.project}/tasks`, { data: { title: 'Giriş ekranı', priority: 'high', assignees: [ids.burak] } }),
    201,
  );
  ids.task = task.id;

  // Üye başkasına görev atayamaz (task.assign yok)
  expect((await burak.patch(`/api/tasks/${task.id}`, { data: { assignees: [ids.ayse] } })).status()).toBe(403);

  // İzleyici görevi görür ama değiştiremez, yorum yazamaz
  await json(await cem.get(`/api/tasks/${task.id}`));
  expect((await cem.patch(`/api/tasks/${task.id}`, { data: { status: 'done' } })).status()).toBe(403);
  expect((await cem.post(`/api/projects/${ids.project}/tasks`, { data: { title: 'x' } })).status()).toBe(403);
  expect((await cem.post(`/api/tasks/${task.id}/comments`, { data: { content: 'x' } })).status()).toBe(403);
  expect((await outsider.get(`/api/tasks/${task.id}`)).status()).toBe(404);

  // Atanan kişi durumu değiştirebilir
  const moved = await json(await burak.patch(`/api/tasks/${task.id}`, { data: { status: 'in_progress' } }));
  expect(moved.status).toBe('in_progress');
  expect(moved.started_at).not.toBeNull();

  // Yönetici atayabilir; İzleyici atanamaz
  expect((await ayse.patch(`/api/tasks/${task.id}`, { data: { assignees: [ids.burak, ids.cem] } })).status()).toBe(400);
  const assigned = await json(await ayse.patch(`/api/tasks/${task.id}`, { data: { assignees: [ids.burak, ids.ayse] } }));
  expect(assigned.assignees).toHaveLength(2);

  // Yorum bildirim üretir
  await json(await ayse.post(`/api/tasks/${task.id}/comments`, { data: { content: 'Tasarımı Figma’ya ekledim' } }), 201);
  const notes = await json<{ type: string }[]>(await burak.get('/api/notifications'));
  expect(notes.some((n) => n.type === 'task_comment')).toBe(true);

  // Bağlantı eki: yalnızca http(s)
  expect((await burak.post('/api/attachments', { data: { entity_type: 'task', entity_id: task.id, file_url: 'javascript:alert(1)' } })).status()).toBe(400);
  await json(await burak.post('/api/attachments', { data: { entity_type: 'task', entity_id: task.id, file_url: 'https://figma.com/file/abc' } }), 201);

  // Üye görevi silemez, yönetici silebilir
  expect((await burak.delete(`/api/tasks/${task.id}`)).status()).toBe(403);
});

test('yapay zekâ görev planı: anahtar yoksa kapalı, onaylanan plan yetkiye göre eklenir', async () => {
  // Test ortamında ne kullanıcı anahtarı ne GEMINI_API_KEY var
  const status = await json(await burak.get('/api/ai/task-plan'));
  expect(status.available).toBe(false);
  expect((await burak.post('/api/ai/task-plan', { data: { projectId: ids.project, goal: 'Giriş sayfasını yeniden tasarla' } })).status()).toBe(400);

  const plan = [
    { title: 'Tasarım taslağı', description: 'Figma taslağı', priority: 'high', subtasks: ['Renkler', 'Yazı tipleri'] },
    { title: 'Uygula', priority: 'bilinmeyen' },
    { title: '' },
  ];
  // İzleyici ekleyemez, proje dışındaki kişi projeyi göremez
  expect((await cem.post('/api/ai/task-plan/create', { data: { projectId: ids.project, tasks: plan } })).status()).toBe(403);
  expect((await outsider.post('/api/ai/task-plan/create', { data: { projectId: ids.project, tasks: plan } })).status()).toBe(404);
  expect((await burak.post('/api/ai/task-plan/create', { data: { projectId: ids.project, tasks: [] } })).status()).toBe(400);

  const { tasks } = await json(await burak.post('/api/ai/task-plan/create', { data: { projectId: ids.project, tasks: plan } }));
  expect(tasks).toHaveLength(4);
  const [parent, sub1, sub2, second] = tasks;
  expect([sub1.parent_task_id, sub2.parent_task_id]).toEqual([parent.id, parent.id]);
  expect(second.priority).toBe('medium');
  expect(tasks.every((t: { status: string; assignees: unknown[] }) => t.status === 'todo' && t.assignees.length === 0)).toBe(true);
  for (const t of [parent, second]) await json(await ayse.delete(`/api/tasks/${t.id}`));
});

test('yorumda bahsetme: yalnızca projeyi görenlere bildirim gider', async () => {
  const task = await json(await ayse.post(`/api/projects/${ids.project}/tasks`, { data: { title: 'Bahsetme denemesi' } }), 201);
  const content = `@[Burak Test](${ids.burak}) ve @[Cem Test](${ids.cem}) bakar mısınız? @[Biri](999999)`;
  const comment = await json(await ayse.post(`/api/tasks/${task.id}/comments`, { data: { content } }), 201);
  expect(comment.content).toBe(content);

  type Note = { type: string; related_entity_id: number };
  const mentions = async (c: APIRequestContext) =>
    (await json<Note[]>(await c.get('/api/notifications'))).filter((n) => n.type === 'task_mention' && n.related_entity_id === task.id);
  expect(await mentions(burak)).toHaveLength(1);
  expect(await mentions(cem)).toHaveLength(1);
  expect(await mentions(outsider)).toHaveLength(0);
  await json(await ayse.delete(`/api/tasks/${task.id}`));
});

test('pano sırası: üye sütunu sıralar, izleyici sıralayamaz, yabancı liste reddedilir', async () => {
  const make = async (title: string) => (await json(await burak.post(`/api/projects/${ids.project}/tasks`, { data: { title } }), 201)).id as number;
  const [a, b, c] = [await make('Sıra A'), await make('Sıra B'), await make('Sıra C')];
  const url = `/api/projects/${ids.project}/tasks/order`;

  expect((await cem.put(url, { data: { status: 'todo', ids: [c, a, b] } })).status()).toBe(403);
  expect((await outsider.put(url, { data: { status: 'todo', ids: [c, a, b] } })).status()).toBe(404);
  // Başka sütundaki ya da başka projedeki görev listeye karışamaz
  expect((await burak.put(url, { data: { status: 'done', ids: [c, a, b] } })).status()).toBe(400);
  expect((await burak.put(url, { data: { status: 'todo', ids: [c, a, 999999] } })).status()).toBe(400);

  await json(await burak.put(url, { data: { status: 'todo', ids: [c, a, b] } }));
  const list = await json<{ id: number }[]>(await burak.get(`/api/projects/${ids.project}/tasks`));
  const order = list.map((t) => t.id).filter((id) => [a, b, c].includes(id));
  expect(order).toEqual([c, a, b]);

  // Durum değişince eski sıra silinir (yeni sütunda sona düşer)
  const moved = await json(await burak.patch(`/api/tasks/${c}`, { data: { status: 'review' } }));
  expect(moved.position).toBeNull();
  for (const id of [a, b, c]) await json(await ayse.delete(`/api/tasks/${id}`));
});

test('tekrarlayan görev: bitince bir kez sıradaki açılır, alt görevler kopyalanır', async () => {
  const due = new Date(Date.now() + 2 * 86_400_000);
  const task = await json(
    await ayse.post(`/api/projects/${ids.project}/tasks`, { data: { title: 'Haftalık rapor', due_date: due.toISOString(), recurrence: 'weekly' } }),
    201,
  );
  expect(task.recurrence).toBe('weekly');
  const sub = await json(await ayse.post(`/api/projects/${ids.project}/tasks`, { data: { title: 'Rakamları topla', parent_task_id: task.id } }), 201);
  expect((await ayse.patch(`/api/tasks/${sub.id}`, { data: { recurrence: 'daily' } })).status()).toBe(400);
  expect((await cem.patch(`/api/tasks/${task.id}`, { data: { recurrence: 'daily' } })).status()).toBe(403);
  expect((await ayse.patch(`/api/tasks/${task.id}`, { data: { recurrence: 'yearly' } })).status()).toBe(400);

  const done = await json(await burak.patch(`/api/tasks/${task.id}`, { data: { status: 'done' } }));
  const next = done.next_task;
  expect(next.title).toBe('Haftalık rapor');
  expect(next.status).toBe('todo');
  expect(new Date(next.due_date).getTime() - due.getTime()).toBe(7 * 86_400_000);

  const all = await json<{ id: number; parent_task_id: number | null; title: string }[]>(await ayse.get(`/api/projects/${ids.project}/tasks`));
  expect(all.filter((t) => t.parent_task_id === next.id).map((t) => t.title)).toEqual(['Rakamları topla']);

  // Geri alıp tekrar bitirmek ikinci kopya açmaz
  await json(await burak.patch(`/api/tasks/${task.id}`, { data: { status: 'todo' } }));
  const again = await json(await burak.patch(`/api/tasks/${task.id}`, { data: { status: 'done' } }));
  expect(again.next_task).toBeUndefined();
  for (const id of [task.id, next.id]) await json(await ayse.delete(`/api/tasks/${id}`));
});

test('görev bağımlılığı: önündeki bitmeden başlamaz, döngü ve proje dışı reddedilir', async () => {
  const make = async (title: string) => (await json(await burak.post(`/api/projects/${ids.project}/tasks`, { data: { title } }), 201)).id as number;
  const [design, build, ship] = [await make('Tasarla'), await make('Kodla'), await make('Yayınla')];
  const dep = (task: number) => `/api/tasks/${task}/dependencies`;

  const linked = await json(await burak.post(dep(build), { data: { depends_on_id: design } }), 201);
  expect(linked.blocked_by.map((b: { depends_on: { id: number } }) => b.depends_on.id)).toEqual([design]);
  await json(await burak.post(dep(ship), { data: { depends_on_id: build } }), 201);

  expect((await burak.post(dep(design), { data: { depends_on_id: ship } })).status()).toBe(400); // döngü
  expect((await burak.post(dep(design), { data: { depends_on_id: design } })).status()).toBe(400);
  expect((await burak.post(dep(build), { data: { depends_on_id: design } })).status()).toBe(400); // tekrar
  expect((await burak.post(dep(build), { data: { depends_on_id: ids.task + 999999 } })).status()).toBe(400);
  expect((await cem.post(dep(design), { data: { depends_on_id: ship } })).status()).toBe(403);

  // Önündeki bitmeden başlatılamaz; bitince başlar
  expect((await burak.patch(`/api/tasks/${build}`, { data: { status: 'in_progress' } })).status()).toBe(409);
  await json(await burak.patch(`/api/tasks/${design}`, { data: { status: 'done' } }));
  expect((await json(await burak.patch(`/api/tasks/${build}`, { data: { status: 'in_progress' } }))).status).toBe('in_progress');

  // Kaldırma
  const unlinked = await json(await burak.delete(`${dep(ship)}?depends_on_id=${build}`));
  expect(unlinked.blocked_by).toHaveLength(0);
  for (const id of [design, build, ship]) await json(await ayse.delete(`/api/tasks/${id}`));
});

test('paylaşım bağlantısı: girişsiz salt okunur, dar veri, kapatılınca geçersiz', async ({ request }) => {
  const url = `/api/projects/${ids.project}/share`;
  expect((await burak.post(url)).status()).toBe(403);
  expect((await outsider.get(url)).status()).toBe(404);
  const { token } = await json<{ token: string }>(await ayse.post(url));
  expect(token).toMatch(/^[A-Za-z0-9_-]{32}$/);
  expect((await json<{ token: string }>(await ayse.get(url))).token).toBe(token);

  const task = await json(
    await ayse.post(`/api/projects/${ids.project}/tasks`, { data: { title: 'Paylaşılan görev', description: 'gizli-aciklama-123', assignees: [ids.burak] } }),
    201,
  );
  const page = await request.get(`/share/${token}`, { maxRedirects: 0 });
  expect(page.status()).toBe(200);
  const html = await page.text();
  expect(html).toContain('Paylaşılan görev');
  expect(html).not.toContain('gizli-aciklama-123');
  expect(html).not.toContain('Burak Test'); // yalnızca "Burak T."

  // Yenilenince eski bağlantı, kapatılınca yenisi açılmaz
  const { token: rotated } = await json<{ token: string }>(await ayse.post(url));
  expect((await request.get(`/share/${token}`)).status()).toBe(404);
  await json(await ayse.delete(url));
  expect((await request.get(`/share/${rotated}`)).status()).toBe(404);
  await json(await ayse.delete(`/api/tasks/${task.id}`));
});

test('proje rolü: yönetici bir üyeyi izleyiciye düşürebilir', async () => {
  await json(await ayse.post(`/api/projects/${ids.project}/members`, { data: { user_id: ids.burak, role_id: 4 } }));
  const members = await json<{ user: { id: number }; project_role_id: number }[]>(await ayse.get(`/api/projects/${ids.project}/members`));
  expect(members.find((m) => m.user.id === ids.burak)?.project_role_id).toBe(4);
  expect(JSON.stringify(members)).not.toContain('password');
  expect((await burak.post(`/api/projects/${ids.project}/tasks`, { data: { title: 'x' } })).status()).toBe(403);
  // Kendi rolünü değiştiremez
  expect((await burak.post(`/api/projects/${ids.project}/members`, { data: { user_id: ids.burak, role_id: 3 } })).status()).toBe(403);
  await json(await ayse.post(`/api/projects/${ids.project}/members`, { data: { user_id: ids.burak, role_id: 3 } }));
});

test('mesajlaşma yalnızca ortak ekipteki kişilerle ve sohbet silme tek taraflı', async () => {
  const outsiderMe = await json(await outsider.get('/api/auth/me'));
  expect((await ayse.post('/api/conversations', { data: { targetUserId: outsiderMe.id } })).status()).toBe(404);

  const convo = await json(await ayse.post('/api/conversations', { data: { targetUserId: ids.burak } }));
  const sent = await json(await ayse.post(`/api/conversations/${convo.id}/messages`, { data: { content: 'Merhaba Burak' } }), 201);
  const list = await json<{ id: number; unread_count: number }[]>(await burak.get('/api/conversations'));
  expect(list.find((c) => c.id === convo.id)?.unread_count).toBe(1);

  const messages = await json<{ id: number }[]>(await burak.get(`/api/conversations/${convo.id}/messages`));
  expect(messages.map((m) => m.id)).toContain(sent.id);
  expect(await json(await burak.get(`/api/conversations/${convo.id}/messages?after=${sent.id}`))).toHaveLength(0);
  expect((await cem.get(`/api/conversations/${convo.id}/messages`)).status()).toBe(404);

  await json(await burak.delete(`/api/conversations/${convo.id}`));
  const burakList = await json<{ id: number }[]>(await burak.get('/api/conversations'));
  expect(burakList.map((c) => c.id)).not.toContain(convo.id);
  const ayseMessages = await json<unknown[]>(await ayse.get(`/api/conversations/${convo.id}/messages`));
  expect(ayseMessages).toHaveLength(1);
});

test('toplantı: kişisel notlar başkasına gönderilmez', async () => {
  const meeting = await json(
    await ayse.post('/api/meetings', {
      data: { title: 'Planlama', date: new Date(Date.now() + 864e5).toISOString(), team_ids: [ids.team] },
    }),
    201,
  );
  expect(meeting.participants).toHaveLength(3);
  await json(await ayse.post('/api/meetings/notes', { data: { meeting_id: meeting.id, personal_notes: 'Gizli notum' } }));
  const seenByBurak = await json(await burak.get(`/api/meetings/${meeting.id}`));
  expect(JSON.stringify(seenByBurak)).not.toContain('Gizli notum');
  expect((await burak.put(`/api/meetings/${meeting.id}`, { data: { title: 'x' } })).status()).toBe(403);
  expect((await outsider.get(`/api/meetings/${meeting.id}`)).status()).toBe(404);
  // İzleyici ekipte toplantı oluşturamaz
  expect(
    (await cem.post('/api/meetings', { data: { title: 'x', date: new Date().toISOString(), team_ids: [ids.team] } })).status(),
  ).toBe(403);
});

test('teslim tarihi yaklaşan görev için bildirim istek anında üretilir', async () => {
  const task = await json(
    await ayse.post(`/api/projects/${ids.project}/tasks`, {
      data: { title: 'Acil teslim', assignees: [ids.burak], due_date: new Date(Date.now() - 3600e3).toISOString() },
    }),
    201,
  );
  const notes = await json<{ type: string; related_entity_id: number }[]>(await burak.get('/api/notifications'));
  expect(notes.some((n) => n.type === 'task_overdue' && n.related_entity_id === task.id)).toBe(true);
  // İkinci çağrıda aynı bildirim tekrar oluşmaz
  const again = await json<{ type: string; related_entity_id: number }[]>(await burak.get('/api/notifications'));
  expect(again.filter((n) => n.type === 'task_overdue' && n.related_entity_id === task.id)).toHaveLength(1);
});

test('kullanıcı araması yalnızca ortak ekiptekileri ya da tam e-postayı gösterir', async () => {
  const results = await json<{ title: string }[]>(await outsider.get('/api/search?type=user&q=Test'));
  expect(results).toHaveLength(0);
  const byName = await json<{ title: string }[]>(await ayse.get('/api/search?type=user&q=Burak'));
  expect(byName.some((r) => r.title.includes('Burak'))).toBe(true);
});

test('demo hesabı: şifresiz giriş, şifre ve API anahtarı değiştirilemez', async ({ baseURL }) => {
  const demo = await newClient(baseURL!);
  const me = await json(await demo.post('/api/auth/demo'));
  expect(me.is_demo).toBe(true);
  expect((await demo.put('/api/user/profile', { data: { currentPassword: 'Demo1234', newPassword: 'Yeni12345' } })).status()).toBe(403);
  expect((await demo.post('/api/user/api-key', { data: { apiKey: 'x'.repeat(39) } })).status()).toBe(403);
  const projects = await json<{ name: string }[]>(await demo.get('/api/projects'));
  expect(projects.length).toBeGreaterThanOrEqual(2);
  await demo.dispose();
});

test('cron uç noktası gizli anahtar olmadan çalışmaz', async ({ request }) => {
  expect((await request.get('/api/cron/reset-demo')).status()).toBe(401);
  expect((await request.get('/api/cron/reset-demo', { headers: { authorization: 'Bearer yanlis' } })).status()).toBe(401);
});

test('yönetici ekibi silince üyeler erişimi kaybeder', async () => {
  expect((await burak.delete(`/api/teams/${ids.team}`)).status()).toBe(403);
  await json(await ayse.delete(`/api/tasks/${ids.task}`));
  await json(await ayse.delete(`/api/teams/${ids.team}`));
  expect((await burak.get(`/api/projects/${ids.project}`)).status()).toBe(404);
});
