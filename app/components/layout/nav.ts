import { api } from '@/app/lib/client/api';
import { Bell, Calendar, FolderKanban, LayoutDashboard, MessageSquare, Users } from 'lucide-react';

export const NAV_ITEMS = [
  { href: '/dashboard', icon: LayoutDashboard, label: 'Ana Sayfa', short: 'Ana Sayfa' },
  { href: '/projects', icon: FolderKanban, label: 'Projeler', short: 'Projeler' },
  { href: '/teams', icon: Users, label: 'Ekiplerim', short: 'Ekipler' },
  { href: '/meetings', icon: Calendar, label: 'Toplantılar', short: 'Toplantı' },
  { href: '/messages', icon: MessageSquare, label: 'Mesajlar', short: 'Mesajlar' },
  { href: '/notifications', icon: Bell, label: 'Bildirimler', short: 'Bildirim' },
];

/** Üst çubukta logonun iki yanına simetrik olarak dağılan bağlantılar. */
export const NAV_LEFT = NAV_ITEMS.slice(0, 3);
export const NAV_RIGHT = NAV_ITEMS.slice(3);

/** Her sayfanın açılışta istediği veriler: bağlantının üstüne gelince önceden çekilir. */
const NAV_DATA: Record<string, string[]> = {
  '/dashboard': ['/api/tasks', '/api/meetings', '/api/notes'],
  '/projects': ['/api/projects', '/api/teams'],
  '/teams': ['/api/teams'],
  '/meetings': ['/api/meetings', '/api/teams', '/api/projects'],
  '/messages': ['/api/conversations'],
  '/notifications': ['/api/notifications', '/api/invitations'],
};

export function prefetchNav(href: string) {
  const urls = NAV_DATA[href];
  if (urls) api.prefetch(...urls);
}
