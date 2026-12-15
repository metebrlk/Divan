import bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import type { PrismaClient } from '@prisma/client';
import { ALL_PERMISSIONS, ROLE, SYSTEM_ROLES } from '@/app/lib/roles';

// ═══════════════════════════════════════════════════════════════
// Sistem verisi (roller, yetkiler) ve herkese açık demo çalışma alanı.
// `npm run db:seed`, her deploy ve günlük cron (/api/cron/reset-demo) bunu çalıştırır.
// Yalnızca demo kullanıcılarına (is_demo = true) ait veriler silinip yeniden kurulur;
// gerçek kullanıcıların verilerine dokunulmaz.
// ═══════════════════════════════════════════════════════════════

export const DEMO_EMAIL = 'demo@divan.app';

/** Sistem rollerini ve yetki tablosunu kurar. Tekrar tekrar çalıştırılabilir. */
export async function ensureSystemData(db: PrismaClient) {
  for (const key of ALL_PERMISSIONS) {
    await db.permission.upsert({ where: { permission_key: key }, update: {}, create: { permission_key: key } });
  }
  // Artık kullanılmayan yetki anahtarlarını temizle
  await db.permission.deleteMany({ where: { permission_key: { notIn: ALL_PERMISSIONS } } });
  const permissions = await db.permission.findMany();
  const idOf = (key: string) => permissions.find((p) => p.permission_key === key)!.id;

  for (const role of SYSTEM_ROLES) {
    await db.role.upsert({ where: { id: role.id }, update: { name: role.name, team_id: null }, create: { id: role.id, name: role.name } });
    await db.rolePermission.deleteMany({ where: { role_id: role.id } });
    if (role.permissions.length > 0) {
      await db.rolePermission.createMany({ data: role.permissions.map((key) => ({ role_id: role.id, permission_id: idOf(key) })) });
    }
  }
  // Rolleri sabit ID ile eklediğimiz için otomatik artan sayaç ileri alınır (özel roller 6'dan başlar)
  await db.$executeRawUnsafe(
    `SELECT setval(pg_get_serial_sequence('roles', 'id'), GREATEST((SELECT MAX(id) FROM roles), ${SYSTEM_ROLES.length}))`,
  );
}

async function wipeDemo(db: PrismaClient) {
  const demoUsers = (await db.user.findMany({ where: { is_demo: true }, select: { id: true } })).map((u) => u.id);
  if (demoUsers.length === 0) return;
  const inDemo = { in: demoUsers };

  await db.conversation.deleteMany({ where: { participants: { some: { user_id: inDemo } } } });
  await db.meeting.deleteMany({ where: { created_by: inDemo } });
  await db.task.deleteMany({ where: { created_by: inDemo, subtasks: { some: {} } } });
  await db.task.deleteMany({ where: { created_by: inDemo } });
  await db.project.deleteMany({ where: { OR: [{ created_by: inDemo }, { team: { created_by: inDemo } }] } });
  await db.team.deleteMany({ where: { created_by: inDemo } });
  await db.user.deleteMany({ where: { id: inDemo } });
}

const day = 24 * 60 * 60 * 1000;
function at(daysFromNow: number, hour = 17) {
  const d = new Date(Date.now() + daysFromNow * day);
  d.setUTCHours(hour - 3, 0, 0, 0); // İstanbul saati
  return d;
}

/** Demo verisini siler ve baştan kurar. Demo kullanıcısının şifresi `DEMO_PASSWORD` ya da varsayılan. */
export async function resetDemo(db: PrismaClient) {
  await ensureSystemData(db);
  await wipeDemo(db);

  const demoPassword = await bcrypt.hash(process.env.DEMO_PASSWORD || 'Demo1234', 10);
  const lockedPassword = await bcrypt.hash(randomBytes(24).toString('hex'), 10); // diğer demo kişileriyle giriş yapılamaz

  const mk = (name: string, email: string, bio: string, main = false) =>
    db.user.create({ data: { name, email, bio, is_demo: true, password_hash: main ? demoPassword : lockedPassword } });

  const deniz = await mk('Deniz Yılmaz', DEMO_EMAIL, 'Ürün yöneticisi. Divan demo hesabı.', true);
  const elif = await mk('Elif Kaya', 'elif@demo.divan.app', 'UI/UX tasarımcısı');
  const mert = await mk('Mert Aydın', 'mert@demo.divan.app', 'Mobil geliştirici (React Native)');
  const zeynep = await mk('Zeynep Arslan', 'zeynep@demo.divan.app', 'Backend geliştirici');
  const can = await mk('Can Öztürk', 'can@demo.divan.app', 'DevOps');
  const selin = await mk('Selin Çelik', 'selin@demo.divan.app', 'Pazarlama uzmanı');

  // ─── Ekipler ───
  const urun = await db.team.create({
    data: {
      name: 'Ürün Ekibi',
      description: 'Mobil uygulama ve web sitesini geliştiren çekirdek ekip.',
      team_code: 'TEAM-URUN' + randomBytes(2).toString('hex').toUpperCase(),
      created_by: deniz.id,
      members: {
        create: [
          { user_id: deniz.id, role_id: ROLE.ADMIN },
          { user_id: mert.id, role_id: ROLE.MANAGER },
          { user_id: zeynep.id, role_id: ROLE.MEMBER },
          { user_id: elif.id, role_id: ROLE.MEMBER },
        ],
      },
    },
  });
  const tasarim = await db.team.create({
    data: {
      name: 'Tasarım Stüdyosu',
      description: 'Marka, arayüz ve kampanya tasarımları.',
      team_code: 'TEAM-TSRM' + randomBytes(2).toString('hex').toUpperCase(),
      created_by: elif.id,
      members: {
        create: [
          { user_id: elif.id, role_id: ROLE.ADMIN },
          { user_id: deniz.id, role_id: ROLE.MEMBER },
          { user_id: selin.id, role_id: ROLE.MEMBER },
        ],
      },
    },
  });
  const altyapi = await db.team.create({
    data: {
      name: 'Altyapı',
      description: 'Sunucular, CI/CD ve izleme.',
      team_code: 'TEAM-ALTY' + randomBytes(2).toString('hex').toUpperCase(),
      created_by: can.id,
      members: { create: [{ user_id: can.id, role_id: ROLE.ADMIN }, { user_id: zeynep.id, role_id: ROLE.MEMBER }] },
    },
  });

  // Ürün Ekibi'ne özel bir rol örneği
  const stajyer = await db.role.create({
    data: {
      name: 'Stajyer',
      team_id: urun.id,
      role_permissions: {
        create: (await db.permission.findMany({ where: { permission_key: { in: ['task.update', 'comment.create'] } } })).map((p) => ({
          permission_id: p.id,
        })),
      },
    },
  });
  void stajyer;

  // ─── Projeler ───
  const mobil = await db.project.create({
    data: {
      team_id: urun.id,
      name: 'Mobil Uygulama v2',
      description: 'iOS ve Android uygulamasının yeni sürümü: yeni onboarding, karanlık mod ve çevrimdışı destek.',
      created_by: deniz.id,
      members: {
        create: [
          { user_id: deniz.id, role_id: ROLE.ADMIN },
          { user_id: mert.id, role_id: ROLE.MANAGER },
          { user_id: zeynep.id, role_id: ROLE.MEMBER },
          { user_id: elif.id, role_id: ROLE.MEMBER },
        ],
      },
      guest_teams: { create: { team_id: tasarim.id } },
    },
  });
  const web = await db.project.create({
    data: {
      team_id: urun.id,
      name: 'Web Sitesi Yenileme',
      description: 'Kurumsal sitenin yeni tasarımla Next.js üzerine taşınması.',
      created_by: deniz.id,
      members: {
        create: [
          { user_id: deniz.id, role_id: ROLE.ADMIN },
          { user_id: zeynep.id, role_id: ROLE.MEMBER },
        ],
      },
    },
  });
  const kampanya = await db.project.create({
    data: {
      team_id: tasarim.id,
      name: 'Bahar Kampanyası',
      description: 'Sosyal medya ve e-posta kampanyası için görseller ve metinler.',
      visibility: 'private',
      created_by: elif.id,
      members: {
        create: [
          { user_id: elif.id, role_id: ROLE.ADMIN },
          { user_id: selin.id, role_id: ROLE.MANAGER },
          { user_id: deniz.id, role_id: ROLE.MEMBER },
        ],
      },
    },
  });

  const labels = {
    bug: await db.label.create({ data: { project_id: mobil.id, name: 'Hata', color: '#b5483a' } }),
    feature: await db.label.create({ data: { project_id: mobil.id, name: 'Özellik', color: '#4f8f3a' } }),
    design: await db.label.create({ data: { project_id: mobil.id, name: 'Tasarım', color: '#7a5a93' } }),
  };

  type Seed = {
    project: number;
    title: string;
    description?: string;
    status: string;
    priority: string;
    due?: Date;
    assignees: number[];
    teams?: number[];
    labels?: number[];
    creator: number;
  };
  const tasks: Seed[] = [
    { project: mobil.id, title: 'Onboarding ekranlarını yeniden tasarla', description: '3 adımlı yeni onboarding akışı. Figma dosyası ekte.', status: 'done', priority: 'high', due: at(-6), assignees: [elif.id], labels: [labels.design.id], creator: deniz.id },
    { project: mobil.id, title: 'Karanlık mod desteği', description: 'Tüm ekranlarda sistem temasını takip et.', status: 'in_progress', priority: 'medium', due: at(4), assignees: [mert.id], labels: [labels.feature.id], creator: deniz.id },
    { project: mobil.id, title: 'Giriş ekranında klavye butonu kapatıyor', description: 'Küçük ekranlı Android cihazlarda klavye "Giriş" butonunu örtüyor.', status: 'todo', priority: 'urgent', due: at(-1), assignees: [deniz.id, mert.id], labels: [labels.bug.id], creator: zeynep.id },
    { project: mobil.id, title: 'Çevrimdışı senkronizasyon API taslağı', description: 'Çakışma çözümü için "son yazan kazanır" yerine sürüm numarası kullan.', status: 'review', priority: 'high', due: at(1, 12), assignees: [zeynep.id], labels: [labels.feature.id], creator: mert.id },
    { project: mobil.id, title: 'App Store ekran görüntülerini hazırla', status: 'todo', priority: 'low', due: at(9), assignees: [], teams: [tasarim.id], labels: [labels.design.id], creator: deniz.id },
    { project: mobil.id, title: 'Push bildirim izin metnini yaz', status: 'todo', priority: 'medium', due: at(0, 23), assignees: [deniz.id], creator: mert.id },
    { project: mobil.id, title: 'Crash raporlarını incele', description: 'Son sürümde en sık görülen 5 çökme.', status: 'in_progress', priority: 'high', assignees: [zeynep.id, mert.id], labels: [labels.bug.id], creator: deniz.id },
    { project: mobil.id, title: 'Beta test grubunu oluştur', status: 'done', priority: 'medium', due: at(-10), assignees: [deniz.id], creator: deniz.id },
    { project: web.id, title: 'Yeni ana sayfa bileşenleri', status: 'in_progress', priority: 'high', due: at(6), assignees: [zeynep.id], creator: deniz.id },
    { project: web.id, title: 'Eski blog yazılarını taşı', description: '120 yazı; yönlendirmeler korunmalı.', status: 'todo', priority: 'medium', due: at(14), assignees: [deniz.id], creator: deniz.id },
    { project: web.id, title: 'Lighthouse skoru 90+', status: 'todo', priority: 'low', assignees: [], creator: deniz.id },
    { project: web.id, title: 'Alan adı ve SSL kontrolü', status: 'done', priority: 'medium', due: at(-3), assignees: [zeynep.id], creator: deniz.id },
    { project: kampanya.id, title: 'Instagram görselleri (6 adet)', status: 'in_progress', priority: 'high', due: at(2), assignees: [elif.id], creator: selin.id },
    { project: kampanya.id, title: 'Kampanya metinlerini gözden geçir', status: 'todo', priority: 'medium', due: at(3), assignees: [deniz.id], creator: selin.id },
    { project: kampanya.id, title: 'Bülten şablonu', status: 'review', priority: 'medium', due: at(5), assignees: [selin.id], creator: elif.id },
  ];

  const created: Record<string, number> = {};
  for (const t of tasks) {
    const task = await db.task.create({
      data: {
        project_id: t.project,
        title: t.title,
        description: t.description ?? null,
        status: t.status,
        priority: t.priority,
        due_date: t.due ?? null,
        created_by: t.creator,
        started_at: t.status !== 'todo' ? at(-8, 10) : null,
        completed_at: t.status === 'done' ? at(-2, 15) : null,
        created_at: at(-12, 9),
        assignees: { create: t.assignees.map((user_id) => ({ user_id })) },
        assigned_teams: { create: (t.teams ?? []).map((team_id) => ({ team_id })) },
        labels: { create: (t.labels ?? []).map((label_id) => ({ label_id })) },
      },
    });
    created[t.title] = task.id;
  }

  await db.task.create({
    data: {
      project_id: mobil.id,
      parent_task_id: created['Karanlık mod desteği'],
      title: 'Renk token’larını ayır',
      status: 'done',
      priority: 'medium',
      created_by: mert.id,
    },
  });

  await db.task.create({
    data: {
      project_id: mobil.id,
      parent_task_id: created['Karanlık mod desteği'],
      title: 'Koyu temada grafik renklerini dene',
      status: 'todo',
      priority: 'medium',
      created_by: mert.id,
    },
  });

  const darkMode = created['Karanlık mod desteği'];
  await db.taskComment.createMany({
    data: [
      { task_id: darkMode, user_id: elif.id, content: 'Renk paletini Figma’da güncelledim, kontrast oranları AA seviyesinde.', created_at: at(-2, 11) },
      { task_id: darkMode, user_id: mert.id, content: 'Teşekkürler! Ayarlar ekranı kaldı, yarın bitiyor.', created_at: at(-1, 16) },
      { task_id: created['Giriş ekranında klavye butonu kapatıyor'], user_id: zeynep.id, content: 'Pixel 4a’da tekrar edebildim, ekran görüntüsü bağlantıda.', created_at: at(-1, 10) },
    ],
  });
  await db.attachment.createMany({
    data: [
      { entity_type: 'task', entity_id: created['Onboarding ekranlarını yeniden tasarla'], file_url: 'https://www.figma.com/', uploaded_by: elif.id },
      { entity_type: 'task', entity_id: darkMode, file_url: 'https://developer.apple.com/design/human-interface-guidelines/dark-mode', uploaded_by: mert.id },
    ],
  });

  await db.activityLog.createMany({
    data: [
      { project_id: mobil.id, user_id: deniz.id, action_type: 'TASK_CREATED', details: 'Deniz Yılmaz, "Karanlık mod desteği" görevini oluşturdu.', created_at: at(-12, 9) },
      { project_id: mobil.id, user_id: elif.id, action_type: 'TASK_COMPLETED', details: 'Elif Kaya, "Onboarding ekranlarını yeniden tasarla" görevini tamamladı (52.0 saatte).', created_at: at(-2, 15) },
      { project_id: mobil.id, user_id: mert.id, action_type: 'TASK_UPDATED', details: 'Mert Aydın, "Karanlık mod desteği" görevini "Devam Ediyor" durumuna taşıdı.', created_at: at(-1, 10) },
      { project_id: mobil.id, user_id: zeynep.id, action_type: 'TASK_UPDATED', details: 'Zeynep Arslan, "Çevrimdışı senkronizasyon API taslağı" görevini "İncelemede" durumuna taşıdı.', created_at: at(0, 9) },
    ],
  });

  // ─── Toplantılar ───
  const sprint = await db.meeting.create({
    data: {
      project_id: mobil.id,
      title: 'Sprint planlama',
      description: 'v2.1 kapsamı ve öncelikler.',
      date: at(1, 10),
      created_by: deniz.id,
      participants: { create: [deniz.id, mert.id, zeynep.id, elif.id].map((user_id) => ({ user_id })) },
    },
  });
  const retro = await db.meeting.create({
    data: {
      project_id: mobil.id,
      title: 'Sprint retrospektifi',
      description: 'Geçen sprintte neler iyi gitti, neler geliştirilmeli?',
      date: at(-3, 14),
      created_by: deniz.id,
      participants: {
        create: [
          { user_id: deniz.id, attended: true, personal_notes: 'Mert ile çevrimdışı mod için ayrıca konuş.' },
          { user_id: mert.id, attended: true },
          { user_id: zeynep.id, attended: true },
        ],
      },
    },
  });
  await db.meetingComment.createMany({
    data: [
      { meeting_id: retro.id, user_id: zeynep.id, content: 'Kod incelemeleri gecikti; PR başına en fazla 1 gün hedefleyelim.' },
      { meeting_id: retro.id, user_id: mert.id, content: 'Karar: Mert, crash raporlarını haftalık özetleyecek. Zeynep, API dokümantasyonunu cuma gününe kadar tamamlayacak.' },
    ],
  });
  await db.meeting.create({
    data: {
      title: 'Tasarım haftalık',
      date: at(3, 11),
      created_by: elif.id,
      participants: { create: [elif.id, deniz.id, selin.id].map((user_id) => ({ user_id })) },
    },
  });

  // ─── Notlar ───
  await db.personalNote.createMany({
    data: [
      { user_id: deniz.id, title: 'Bu haftanın öncelikleri', content: '1. Klavye hatası\n2. Push izin metni\n3. Sprint planlamaya hazırlık', color: '#b8901f', pinned: true },
      { user_id: deniz.id, title: 'Retro notlarım', content: 'İnceleme süresini kısaltmak için PR şablonu ekleyelim.', color: '#3d63a8', meeting_id: retro.id },
      { user_id: deniz.id, title: 'Fikir', content: 'Onboarding’e kısa bir video ekleyebiliriz.', color: '#3f8a64' },
    ],
  });

  // ─── Mesajlar ───
  const convo = async (other: number, lines: [number, string, number][]) => {
    const c = await db.conversation.create({
      data: { participants: { create: [{ user_id: deniz.id }, { user_id: other }] } },
    });
    await db.message.createMany({
      data: lines.map(([sender_id, content, minutesAgo]) => ({
        conversation_id: c.id,
        sender_id,
        content,
        sent_at: new Date(Date.now() - minutesAgo * 60000),
        is_read: sender_id === deniz.id || minutesAgo > 60,
      })),
    });
    return c;
  };
  const elifChat = await convo(elif.id, [
    [deniz.id, 'Selam Elif, onboarding tasarımları harika olmuş 👏', 60 * 26],
    [elif.id, 'Teşekkürler! Karanlık mod paletini de bugün paylaşırım.', 60 * 25],
    [elif.id, 'Paylaştım, karanlık mod görevine bağlantıyı ekledim.', 45],
  ]);
  await convo(mert.id, [
    [mert.id, 'Klavye hatasını yarın sabah ilk iş alıyorum.', 60 * 3],
    [deniz.id, 'Süper, sprint planlamadan önce biterse harika olur.', 60 * 2],
  ]);

  // ─── Bildirimler ve bekleyen davet ───
  const invite = await db.invitation.create({
    data: {
      team_id: altyapi.id,
      invited_user_id: deniz.id,
      invited_email: DEMO_EMAIL,
      invited_by: can.id,
      role_id: ROLE.MEMBER,
      token: randomBytes(32).toString('hex'),
      expires_at: at(7),
    },
  });
  await db.notification.createMany({
    data: [
      { user_id: deniz.id, type: 'team_invite', content: 'Can Öztürk, sizi "Altyapı" ekibine davet etti.', related_entity_type: 'invitation', related_entity_id: invite.id, created_at: at(0, 8) },
      { user_id: deniz.id, type: 'task_assigned', content: 'Zeynep Arslan, size "Mobil Uygulama v2" projesinde "Giriş ekranında klavye butonu kapatıyor" görevini [Acil] öncelikle atadı.', related_entity_type: 'task', related_entity_id: created['Giriş ekranında klavye butonu kapatıyor'], created_at: at(-1, 10) },
      { user_id: deniz.id, type: 'meeting_invite', content: 'Elif Kaya sizi "Tasarım haftalık" toplantısına davet etti.', related_entity_type: 'meeting', related_entity_id: sprint.id, created_at: at(-1, 12), is_read: true },
      { user_id: deniz.id, type: 'new_message', content: 'Elif Kaya size yeni bir mesaj gönderdi.', related_entity_type: 'conversation', related_entity_id: elifChat.id },
    ],
  });

  return { demoUserId: deniz.id };
}
