import { AlarmClock, AlertTriangle, AtSign, Bell, CalendarDays, ClipboardList, DoorOpen, Mail, MessageSquare, ShieldCheck, UserPlus, type LucideIcon } from 'lucide-react';

export interface AppNotification {
  id: number;
  content: string;
  type: string;
  is_read: boolean;
  related_entity_type: string | null;
  related_entity_id: number | null;
  created_at: string;
}


const NOTIFICATION_ICONS: Record<string, LucideIcon> = {
  task_assigned: ClipboardList,
  task_due_soon: AlarmClock,
  task_overdue: AlertTriangle,
  task_comment: MessageSquare,
  task_mention: AtSign,
  meeting_invite: CalendarDays,
  team_invite: Mail,
  team_assigned: ShieldCheck,
  project_assigned: ShieldCheck,
  team_member_joined: UserPlus,
  team_member_left: DoorOpen,
  new_message: MessageSquare,
};

/** Bildirim türünün simgesi (emoji yerine çizgi ikon). */
export function notificationIcon(type: string): LucideIcon {
  return NOTIFICATION_ICONS[type] ?? Bell;
}

/** Bildirime tıklanınca gidilecek sayfa. */
export function notificationHref(n: AppNotification): string | null {
  switch (n.related_entity_type) {
    case 'task':
      return `/tasks/${n.related_entity_id}`;
    case 'project':
      return `/projects/${n.related_entity_id}`;
    case 'team':
      return `/teams/${n.related_entity_id}`;
    case 'meeting':
      return `/meetings?id=${n.related_entity_id}`;
    case 'conversation':
      return `/messages?c=${n.related_entity_id}`;
    case 'invitation':
      return '/notifications';
    default:
      return null;
  }
}
