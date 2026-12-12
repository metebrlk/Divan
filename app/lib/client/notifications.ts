export interface AppNotification {
  id: number;
  content: string;
  type: string;
  is_read: boolean;
  related_entity_type: string | null;
  related_entity_id: number | null;
  created_at: string;
}

export const NOTIFICATION_ICONS: Record<string, string> = {
  task_assigned: '📋',
  task_due_soon: '⏰',
  task_overdue: '⚠️',
  task_comment: '💬',
  meeting_invite: '📅',
  team_invite: '✉️',
  team_assigned: '🛡️',
  project_assigned: '🛡️',
  team_member_joined: '👋',
  team_member_left: '🚪',
  new_message: '💬',
};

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
