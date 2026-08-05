// ═══════════════════════════════════════════
// TaskFlow — Mock Data
// ═══════════════════════════════════════════

export type User = {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  initials: string;
  color: string;
};

export type Team = {
  id: string;
  name: string;
  description: string;
  visibility: 'public' | 'private';
  memberLimit: number;
  inviteCode: string;
  color: string;
  members: TeamMember[];
  projects: Project[];
  createdAt: string;
};

export type TeamMember = {
  id: string;
  role: 'owner' | 'admin' | 'member' | 'viewer';
  user: User;
  joinedAt: string;
};

export type Project = {
  id: string;
  name: string;
  description: string;
  teamId: string;
  columns: BoardColumn[];
  totalTasks: number;
  completedTasks: number;
  createdAt: string;
};

export type BoardColumn = {
  id: string;
  name: string;
  color: string;
  order: number;
  tasks: Task[];
};

export type Task = {
  id: string;
  taskKey: string;
  title: string;
  description: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: string;
  columnId: string;
  order: number;
  assignee?: User;
  assignees?: any[];
  assigned_teams?: any[];
  creator: User;
  labels: Label[];
  subtasks: Subtask[];
  comments: Comment[];
  dueDate?: string;
  createdAt: string;
  updatedAt: string;
};

export type Subtask = {
  id: string;
  title: string;
  completed: boolean;
};

export type Label = {
  id: string;
  name: string;
  color: string;
};

export type Comment = {
  id: string;
  content: string;
  user: User;
  createdAt: string;
};

export type Notification = {
  id: string;
  type: 'task_assigned' | 'comment' | 'mention' | 'team_invite';
  message: string;
  read: boolean;
  createdAt: string;
  user: User;
};

export type Activity = {
  id: string;
  type: 'task_completed' | 'task_created' | 'comment_added' | 'member_joined' | 'project_created';
  message: string;
  user: User;
  createdAt: string;
};

export type MockMeeting = {
  id: string;
  title: string;
  description?: string;
  date: string;
  notes?: string;
  summary?: string;
  decisions?: string;
  teamId: string;
  teamName: string;
  creator: User;
  participants: User[];
  suggestedTasks?: Array<{ id: string; title: string; assigneeName?: string; isCreated?: boolean }>;
};

// ── Users ──
export const users: User[] = [
  { id: 'u1', name: 'Ahmet Yılmaz', email: 'ahmet@taskflow.com', initials: 'AY', color: '#6366f1' },
  { id: 'u2', name: 'Elif Demir', email: 'elif@taskflow.com', initials: 'ED', color: '#ec4899' },
  { id: 'u3', name: 'Can Öztürk', email: 'can@taskflow.com', initials: 'CÖ', color: '#14b8a6' },
  { id: 'u4', name: 'Zeynep Kaya', email: 'zeynep@taskflow.com', initials: 'ZK', color: '#f59e0b' },
  { id: 'u5', name: 'Burak Çelik', email: 'burak@taskflow.com', initials: 'BÇ', color: '#3b82f6' },
  { id: 'u6', name: 'Seda Arslan', email: 'seda@taskflow.com', initials: 'SA', color: '#8b5cf6' },
  { id: 'u7', name: 'Mert Aydın', email: 'mert@taskflow.com', initials: 'MA', color: '#ef4444' },
  { id: 'u8', name: 'Ayşe Şahin', email: 'ayse@taskflow.com', initials: 'AŞ', color: '#10b981' },
];

export const currentUser = users[0];

// ── Labels ──
export const labels: Label[] = [
  { id: 'l1', name: 'Frontend', color: '#6366f1' },
  { id: 'l2', name: 'Backend', color: '#14b8a6' },
  { id: 'l3', name: 'Design', color: '#ec4899' },
  { id: 'l4', name: 'Bug', color: '#ef4444' },
  { id: 'l5', name: 'Feature', color: '#3b82f6' },
  { id: 'l6', name: 'Docs', color: '#f59e0b' },
  { id: 'l7', name: 'DevOps', color: '#8b5cf6' },
  { id: 'l8', name: 'Testing', color: '#10b981' },
];

// ── Teams ──
export const teams: Team[] = [
  {
    id: 't1',
    name: 'Marketing Ekibi',
    description: 'Dijital pazarlama stratejileri ve kampanya yönetimi',
    visibility: 'private',
    memberLimit: 50,
    inviteCode: 'MKT-2024-XYZ',
    color: '#6366f1',
    members: [
      { id: 'tm1', role: 'owner', user: users[0], joinedAt: '2024-01-15' },
      { id: 'tm2', role: 'admin', user: users[1], joinedAt: '2024-01-16' },
      { id: 'tm3', role: 'member', user: users[2], joinedAt: '2024-02-01' },
      { id: 'tm4', role: 'member', user: users[3], joinedAt: '2024-02-10' },
      { id: 'tm5', role: 'viewer', user: users[4], joinedAt: '2024-03-01' },
    ],
    projects: [],
    createdAt: '2024-01-15',
  },
  {
    id: 't2',
    name: 'Yazılım Geliştirme',
    description: 'Ürün geliştirme ve mühendislik süreçleri',
    visibility: 'private',
    memberLimit: 100,
    inviteCode: 'DEV-2024-ABC',
    color: '#14b8a6',
    members: [
      { id: 'tm6', role: 'owner', user: users[2], joinedAt: '2024-01-10' },
      { id: 'tm7', role: 'admin', user: users[0], joinedAt: '2024-01-11' },
      { id: 'tm8', role: 'member', user: users[4], joinedAt: '2024-01-15' },
      { id: 'tm9', role: 'member', user: users[5], joinedAt: '2024-02-01' },
      { id: 'tm10', role: 'member', user: users[6], joinedAt: '2024-02-15' },
      { id: 'tm11', role: 'member', user: users[7], joinedAt: '2024-03-01' },
    ],
    projects: [],
    createdAt: '2024-01-10',
  },
  {
    id: 't3',
    name: 'Tasarım Stüdyosu',
    description: 'UI/UX tasarım ve kullanıcı araştırmaları',
    visibility: 'public',
    memberLimit: 30,
    inviteCode: 'DSG-2024-QWE',
    color: '#ec4899',
    members: [
      { id: 'tm12', role: 'owner', user: users[1], joinedAt: '2024-02-01' },
      { id: 'tm13', role: 'member', user: users[3], joinedAt: '2024-02-05' },
      { id: 'tm14', role: 'member', user: users[7], joinedAt: '2024-02-10' },
    ],
    projects: [],
    createdAt: '2024-02-01',
  },
  {
    id: 't4',
    name: 'DevOps & Altyapı',
    description: 'Sunucu yönetimi, CI/CD ve bulut altyapısı',
    visibility: 'private',
    memberLimit: 20,
    inviteCode: 'OPS-2024-RST',
    color: '#f59e0b',
    members: [
      { id: 'tm15', role: 'owner', user: users[6], joinedAt: '2024-03-01' },
      { id: 'tm16', role: 'admin', user: users[2], joinedAt: '2024-03-05' },
      { id: 'tm17', role: 'member', user: users[4], joinedAt: '2024-03-10' },
      { id: 'tm18', role: 'member', user: users[5], joinedAt: '2024-03-15' },
    ],
    projects: [],
    createdAt: '2024-03-01',
  },
];

// ── Projects ──
export const projects: Project[] = [
  {
    id: 'p1',
    name: 'Website Redesign',
    description: 'Şirket web sitesinin yeniden tasarımı ve geliştirmesi',
    teamId: 't1',
    totalTasks: 12,
    completedTasks: 5,
    columns: [],
    createdAt: '2024-02-01',
  },
  {
    id: 'p2',
    name: 'Mobil Uygulama v2',
    description: 'Mobil uygulamanın ikinci versiyonu',
    teamId: 't2',
    totalTasks: 24,
    completedTasks: 8,
    columns: [],
    createdAt: '2024-01-20',
  },
  {
    id: 'p3',
    name: 'SEO Optimizasyonu',
    description: 'Arama motoru optimizasyonu ve içerik stratejisi',
    teamId: 't1',
    totalTasks: 8,
    completedTasks: 6,
    columns: [],
    createdAt: '2024-03-01',
  },
  {
    id: 'p4',
    name: 'Design System',
    description: 'Tutarlı UI bileşen kütüphanesi oluşturma',
    teamId: 't3',
    totalTasks: 16,
    completedTasks: 10,
    columns: [],
    createdAt: '2024-02-15',
  },
  {
    id: 'p5',
    name: 'API Gateway',
    description: 'Merkezi API gateway ve microservice mimarisi',
    teamId: 't2',
    totalTasks: 18,
    completedTasks: 3,
    columns: [],
    createdAt: '2024-03-10',
  },
];

// ── Board Columns & Tasks for Project "Website Redesign" ──
export const boardColumns: BoardColumn[] = [
  {
    id: 'col1',
    name: 'Yapılacak',
    color: '#64748b',
    order: 0,
    tasks: [
      {
        id: 'task1',
        taskKey: 'WR-101',
        title: 'Ana sayfa hero section tasarımı',
        description: 'Landing page için etkileyici bir hero bölümü tasarlanacak. Gradient arka plan, animasyonlu elementler ve CTA butonları içerecek.',
        priority: 'high',
        status: 'Yapılacak',
        columnId: 'col1',
        order: 0,
        assignee: users[1],
        creator: users[0],
        labels: [labels[2], labels[0]],
        subtasks: [
          { id: 'st1', title: 'Wireframe çiz', completed: true },
          { id: 'st2', title: 'Renk paleti belirle', completed: true },
          { id: 'st3', title: 'Figma mockup', completed: false },
          { id: 'st4', title: 'Responsive tasarım', completed: false },
        ],
        comments: [
          { id: 'c1', content: 'Gradient tonlarını biraz daha canlı yapabiliriz', user: users[1], createdAt: '2024-07-28T14:30:00' },
          { id: 'c2', content: 'Katılıyorum, turuncu-mor arası güzel olabilir', user: users[0], createdAt: '2024-07-28T15:00:00' },
        ],
        dueDate: '2024-08-05',
        createdAt: '2024-07-25T10:00:00',
        updatedAt: '2024-07-28T15:00:00',
      },
      {
        id: 'task2',
        taskKey: 'WR-102',
        title: 'Footer bileşeni geliştirme',
        description: 'Responsive footer bileşeni. Sitemap linkleri, sosyal medya ikonları ve newsletter formu içerecek.',
        priority: 'low',
        status: 'Yapılacak',
        columnId: 'col1',
        order: 1,
        assignee: users[2],
        creator: users[0],
        labels: [labels[0]],
        subtasks: [
          { id: 'st5', title: 'HTML yapısı', completed: false },
          { id: 'st6', title: 'CSS stilleri', completed: false },
        ],
        comments: [],
        dueDate: '2024-08-12',
        createdAt: '2024-07-26T09:00:00',
        updatedAt: '2024-07-26T09:00:00',
      },
      {
        id: 'task3',
        taskKey: 'WR-103',
        title: 'Blog sayfası şablonu',
        description: 'Blog yazıları için responsive şablon sayfası oluşturulacak.',
        priority: 'medium',
        status: 'Yapılacak',
        columnId: 'col1',
        order: 2,
        creator: users[0],
        labels: [labels[0], labels[2]],
        subtasks: [],
        comments: [],
        dueDate: '2024-08-15',
        createdAt: '2024-07-27T11:00:00',
        updatedAt: '2024-07-27T11:00:00',
      },
    ],
  },
  {
    id: 'col2',
    name: 'Devam Ediyor',
    color: '#3b82f6',
    order: 1,
    tasks: [
      {
        id: 'task4',
        taskKey: 'WR-104',
        title: 'Kullanıcı dashboard UI',
        description: 'Kullanıcı kontrol paneli arayüzü. İstatistik kartları, grafikler ve son aktiviteler bölümü.',
        priority: 'urgent',
        status: 'Devam Ediyor',
        columnId: 'col2',
        order: 0,
        assignee: users[0],
        creator: users[2],
        labels: [labels[0], labels[4]],
        subtasks: [
          { id: 'st7', title: 'Layout tasarımı', completed: true },
          { id: 'st8', title: 'Stat kartları', completed: true },
          { id: 'st9', title: 'Grafik entegrasyonu', completed: false },
          { id: 'st10', title: 'Aktivite feed', completed: false },
          { id: 'st11', title: 'Test', completed: false },
        ],
        comments: [
          { id: 'c3', content: 'Chart.js yerine Recharts kullanalım, daha hafif', user: users[2], createdAt: '2024-07-29T10:00:00' },
        ],
        dueDate: '2024-08-02',
        createdAt: '2024-07-20T08:00:00',
        updatedAt: '2024-07-29T10:00:00',
      },
      {
        id: 'task5',
        taskKey: 'WR-105',
        title: 'Responsive navbar implementasyonu',
        description: 'Mobile-first responsive navigasyon çubuğu. Hamburger menü, arama ve bildirimler.',
        priority: 'high',
        status: 'Devam Ediyor',
        columnId: 'col2',
        order: 1,
        assignee: users[4],
        creator: users[0],
        labels: [labels[0]],
        subtasks: [
          { id: 'st12', title: 'Desktop versiyon', completed: true },
          { id: 'st13', title: 'Mobil menü', completed: false },
        ],
        comments: [],
        dueDate: '2024-08-03',
        createdAt: '2024-07-22T14:00:00',
        updatedAt: '2024-07-28T16:00:00',
      },
    ],
  },
  {
    id: 'col3',
    name: 'İnceleme',
    color: '#f59e0b',
    order: 2,
    tasks: [
      {
        id: 'task6',
        taskKey: 'WR-106',
        title: 'İletişim formu ve validasyon',
        description: 'İletişim sayfasındaki form. Client-side ve server-side validasyon.',
        priority: 'medium',
        status: 'İnceleme',
        columnId: 'col3',
        order: 0,
        assignee: users[3],
        creator: users[0],
        labels: [labels[0], labels[1]],
        subtasks: [
          { id: 'st14', title: 'Form UI', completed: true },
          { id: 'st15', title: 'Validasyon kuralları', completed: true },
          { id: 'st16', title: 'API entegrasyonu', completed: true },
          { id: 'st17', title: 'E-posta gönderimi', completed: false },
        ],
        comments: [
          { id: 'c4', content: 'Validasyon mesajları Türkçe olmalı', user: users[0], createdAt: '2024-07-30T09:00:00' },
          { id: 'c5', content: 'Düzelttim, kontrol edebilirsin', user: users[3], createdAt: '2024-07-30T11:30:00' },
        ],
        dueDate: '2024-07-31',
        createdAt: '2024-07-18T10:00:00',
        updatedAt: '2024-07-30T11:30:00',
      },
    ],
  },
  {
    id: 'col4',
    name: 'Tamamlandı',
    color: '#14b8a6',
    order: 3,
    tasks: [
      {
        id: 'task7',
        taskKey: 'WR-107',
        title: 'Renk paleti ve tipografi sistemi',
        description: 'Proje genelinde kullanılacak renk paleti, font ve spacing kuralları.',
        priority: 'high',
        status: 'Tamamlandı',
        columnId: 'col4',
        order: 0,
        assignee: users[1],
        creator: users[0],
        labels: [labels[2]],
        subtasks: [
          { id: 'st18', title: 'Renk değişkenleri', completed: true },
          { id: 'st19', title: 'Font seçimi', completed: true },
          { id: 'st20', title: 'Spacing scale', completed: true },
        ],
        comments: [],
        createdAt: '2024-07-15T10:00:00',
        updatedAt: '2024-07-20T14:00:00',
      },
      {
        id: 'task8',
        taskKey: 'WR-108',
        title: 'Favicon ve meta tag ayarları',
        description: 'SEO için gerekli meta taglar ve favicon seti.',
        priority: 'low',
        status: 'Tamamlandı',
        columnId: 'col4',
        order: 1,
        assignee: users[5],
        creator: users[0],
        labels: [labels[5]],
        subtasks: [],
        comments: [],
        createdAt: '2024-07-16T08:00:00',
        updatedAt: '2024-07-18T10:00:00',
      },
    ],
  },
];

// Assign columns to projects
projects[0].columns = boardColumns;

// ── Notifications ──
export const notifications: Notification[] = [
  { id: 'n1', type: 'task_assigned', message: 'Elif Demir sana "Ana sayfa hero section tasarımı" görevini atadı', read: false, createdAt: '2024-07-31T10:30:00', user: users[1] },
  { id: 'n2', type: 'comment', message: 'Can Öztürk "Kullanıcı dashboard UI" görevine yorum yaptı', read: false, createdAt: '2024-07-31T09:15:00', user: users[2] },
  { id: 'n3', type: 'mention', message: 'Zeynep Kaya seni bir yorumda etiketledi', read: false, createdAt: '2024-07-30T16:45:00', user: users[3] },
  { id: 'n4', type: 'team_invite', message: 'DevOps & Altyapı ekibine davet edildin', read: true, createdAt: '2024-07-30T14:00:00', user: users[6] },
  { id: 'n5', type: 'task_assigned', message: 'Can Öztürk "API Gateway kurulumu" görevini tamamladı', read: true, createdAt: '2024-07-29T11:00:00', user: users[2] },
  { id: 'n6', type: 'comment', message: 'Seda Arslan "Design System" projesine yorum yaptı', read: true, createdAt: '2024-07-29T09:30:00', user: users[5] },
];

// ── Recent Activity ──
export const recentActivities: Activity[] = [
  { id: 'a1', type: 'task_completed', message: 'Renk paleti ve tipografi sistemi tamamlandı', user: users[1], createdAt: '2024-07-31T10:45:00' },
  { id: 'a2', type: 'comment_added', message: '"Kullanıcı dashboard UI" görevine yorum ekledi', user: users[2], createdAt: '2024-07-31T10:30:00' },
  { id: 'a3', type: 'task_created', message: '"Blog sayfası şablonu" görevini oluşturdu', user: users[0], createdAt: '2024-07-31T09:00:00' },
  { id: 'a4', type: 'member_joined', message: 'Marketing Ekibi\'ne katıldı', user: users[4], createdAt: '2024-07-30T15:00:00' },
  { id: 'a5', type: 'project_created', message: '"API Gateway" projesini oluşturdu', user: users[2], createdAt: '2024-07-30T10:00:00' },
];

// ── Mock Meetings ──
export const mockMeetings: MockMeeting[] = [
  {
    id: 'm1',
    title: 'Haftalık Sprint & Tasarım Değerlendirmesi',
    description: 'Marketing ekibi haftalık durum değerlendirmesi ve tasarım süreçleri.',
    date: '2024-07-31T14:00:00',
    teamId: 't1',
    teamName: 'Marketing Ekibi',
    creator: users[0],
    participants: [users[0], users[1], users[2]],
    notes: `Toplantı Başlıkları:
1. Hero section tasarımı tamamlandı. Renk paleti üzerine konuşuldu.
2. Elif Demir Cuma gününe kadar mobil uyumluluk testlerini tamamlayacak.
3. Can Öztürk backend API endpoint'lerini güncelleyecek.
4. Yeni landing page duyurusu için bütçe onaylandı.`,
    summary: 'Hero section tasarımı ve renk paleti onaylandı. Mobil testler Cuma gününe kadar tamamlanacak. Landing page duyuru bütçesi kabul edildi.',
    decisions: '• Hero section renk paleti onaylandı.\n• Mobil uyumluluk testleri başlatılacak.\n• Pazarlama bütçesi revize edildi.',
    suggestedTasks: [
      { id: 'st1', title: 'Mobil uyumluluk testlerini gerçekleştir', assigneeName: 'Elif Demir', isCreated: false },
      { id: 'st2', title: 'Backend API endpoint dökümantasyonunu güncelle', assigneeName: 'Can Öztürk', isCreated: false },
    ],
  },
  {
    id: 'm2',
    title: 'Mimari & DB Şeması İncelemesi',
    description: 'Yazılım ekibi veritabanı performans ve mikroservis mimarisi.',
    date: '2024-07-29T10:30:00',
    teamId: 't2',
    teamName: 'Yazılım Geliştirme',
    creator: users[2],
    participants: [users[2], users[0], users[4], users[5]],
    notes: `1. SQLite'tan PostgreSQL'e geçiş stratejisi konuşuldu.
2. Prisma ORM şeması optimize edilecek.
3. Burak Çelik Redis önbellekleme katmanını test edecek.`,
    summary: 'Veritabanı şeması ve Redis cache stratejileri belirlendi. Üretim ortamı için PostgreSQL geçiş takvimi netleşti.',
    decisions: '• Production ortamı için PostgreSQL kullanılacak.\n• Redis caching ikinci faza bırakılacak.',
    suggestedTasks: [
      { id: 'st3', title: 'Redis cache katmanı testi', assigneeName: 'Burak Çelik', isCreated: false },
    ],
  },
];

// ── Helper ──
export function getTeamById(id: string): Team | undefined {
  return teams.find(t => t.id === id);
}

export function getProjectById(id: string): Project | undefined {
  return projects.find(p => p.id === id);
}

export function getProjectsByTeamId(teamId: string): Project[] {
  return projects.filter(p => p.teamId === teamId);
}

export function formatRelativeTime(dateStr: string): string {
  const now = new Date();
  const date = new Date(dateStr);
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'az önce';
  if (diffMins < 60) return `${diffMins} dk önce`;
  if (diffHours < 24) return `${diffHours} saat önce`;
  if (diffDays < 7) return `${diffDays} gün önce`;
  return date.toLocaleDateString('tr-TR');
}

export function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'short',
  });
}
