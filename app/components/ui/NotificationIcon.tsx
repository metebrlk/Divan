import { createElement } from 'react';
import { notificationIcon } from '@/app/lib/client/notifications';

/** Bildirim türüne göre çizgi ikon. */
export default function NotificationIcon({ type, size = 16 }: { type: string; size?: number }) {
  return createElement(notificationIcon(type), { size, 'aria-hidden': true });
}
