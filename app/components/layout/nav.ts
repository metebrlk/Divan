import { Bell, Calendar, FolderKanban, LayoutDashboard, MessageSquare, Users } from 'lucide-react';

export const NAV_ITEMS = [
  { href: '/dashboard', icon: LayoutDashboard, label: 'Ana Sayfa', short: 'Ana Sayfa' },
  { href: '/projects', icon: FolderKanban, label: 'Projeler', short: 'Projeler' },
  { href: '/teams', icon: Users, label: 'Ekiplerim', short: 'Ekipler' },
  { href: '/meetings', icon: Calendar, label: 'Toplantılar', short: 'Toplantı' },
  { href: '/messages', icon: MessageSquare, label: 'Mesajlar', short: 'Mesajlar' },
  { href: '/notifications', icon: Bell, label: 'Bildirimler', short: 'Bildirim' },
];
