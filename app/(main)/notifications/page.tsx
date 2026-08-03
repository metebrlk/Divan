'use client';

import { useState, useEffect } from 'react';
import { Bell, CheckCircle2, MessageSquare, Tag, Users } from 'lucide-react';
import TopBar from '@/app/components/layout/TopBar/TopBar';
import styles from './notifications.module.css';

export default function NotificationsPage() {
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [filter, setFilter] = useState('all');
  const [notifs, setNotifs] = useState<any[]>([]);

  useEffect(() => {
    const u = localStorage.getItem('currentUser');
    if (u) {
      const parsedUser = JSON.parse(u);
      setCurrentUser(parsedUser);
      fetchNotifications(parsedUser.id);
    }
  }, []);

  const fetchNotifications = async (userId: number) => {
    try {
      const res = await fetch(`/api/notifications?userId=${userId}`);
      const data = await res.json();
      setNotifs(data);
    } catch (e) {
      console.error(e);
    }
  };

  const filteredNotifs = notifs.filter(n => {
    if (filter === 'unread') return !n.is_read;
    return true;
  });

  const markAllRead = async () => {
    try {
      const unreadNotifs = notifs.filter(n => !n.is_read);
      for (const notif of unreadNotifs) {
        await fetch('/api/notifications', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ notificationId: notif.id })
        });
      }
      setNotifs(prev => prev.map(n => ({ ...n, is_read: true })));
    } catch (e) {
      console.error(e);
    }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'task_assigned': return <CheckCircle2 size={18} />;
      case 'comment': return <MessageSquare size={18} />;
      case 'mention': return <Tag size={18} />;
      case 'team_invite': return <Users size={18} />;
      default: return <Bell size={18} />;
    }
  };

  const getColor = (type: string) => {
    switch (type) {
      case 'task_assigned': return '#6366f1';
      case 'comment': return '#3b82f6';
      case 'mention': return '#f59e0b';
      case 'team_invite': return '#14b8a6';
      default: return '#64748b';
    }
  };

  return (
    <>
      <TopBar title="Bildirimler" />
      <div className={styles.content}>
        <div className={styles.header}>
          <div className={styles.filters}>
            <button
              className={`${styles.filterBtn} ${filter === 'all' ? styles.filterActive : ''}`}
              onClick={() => setFilter('all')}
            >
              Tümü ({notifs.length})
            </button>
            <button
              className={`${styles.filterBtn} ${filter === 'unread' ? styles.filterActive : ''}`}
              onClick={() => setFilter('unread')}
            >
              Okunmamış ({notifs.filter(n => !n.is_read).length})
            </button>
          </div>
          <button className="btn btn-secondary btn-sm" onClick={markAllRead}>
            Tümünü okundu işaretle
          </button>
        </div>

        <div className={styles.notifList}>
          {filteredNotifs.map((notif) => (
            <div
              key={notif.id}
              className={`${styles.notifItem} ${!notif.is_read ? styles.unread : ''}`}
            >
              <div className={styles.notifIcon} style={{ background: `${getColor(notif.type)}15`, color: getColor(notif.type) }}>
                {getIcon(notif.type)}
              </div>
              <div className={styles.notifBody}>
                <div className={styles.notifContent}>
                  <p className={styles.notifMessage}>{notif.content}</p>
                  <span className={styles.notifTime}>
                    {new Date(notif.created_at).toLocaleString()}
                  </span>
                </div>
              </div>
              {!notif.is_read && <div className={styles.unreadDot} />}
            </div>
          ))}
          {filteredNotifs.length === 0 && (
            <div className="empty-state">
              <div className="empty-state-icon"><Bell size={32} /></div>
              <div className="empty-state-title">Bildirim yok</div>
              <p className="empty-state-desc">Tüm bildirimlerinizi okudunuz.</p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
