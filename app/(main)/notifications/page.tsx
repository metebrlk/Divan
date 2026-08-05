'use client';

import { useState, useEffect } from 'react';
import { Bell, CheckCircle2, MessageSquare, Tag, Users } from 'lucide-react';
import TopBar from '@/app/components/layout/TopBar/TopBar';
import styles from './notifications.module.css';

export default function NotificationsPage() {
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [filter, setFilter] = useState('unread');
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
      await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: currentUser?.id, markAll: true })
      });
      setNotifs(prev => prev.map(n => ({ ...n, is_read: true })));
    } catch (e) {
      console.error(e);
    }
  };

  const markAsRead = async (notif: any) => {
    if (notif.is_read) return;
    
    try {
      // Hızlı (optimistic) UI güncellemesi
      setNotifs(prev => prev.map(n => n.id === notif.id ? { ...n, is_read: true } : n));
      await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notificationId: notif.id })
      });
    } catch (e) {
      console.error(e);
    }
  };

  const handleRespondToInvite = async (notifId: number, invitationId: number, action: 'accept' | 'reject') => {
    try {
      const res = await fetch('/api/invitations/respond', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notifId, invitationId, action })
      });
      if (res.ok) {
        setNotifs(prev => prev.map(n => n.id === notifId ? { ...n, is_read: true, action_taken: true } : n));
        alert(action === 'accept' ? 'Ekibe başarıyla katıldınız!' : 'Daveti reddettiniz.');
      } else {
        const data = await res.json();
        alert(data.error || 'İşlem başarısız oldu.');
      }
    } catch (e) {
      console.error(e);
      alert('Bir hata oluştu.');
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
              onClick={() => markAsRead(notif)}
              style={{ cursor: !notif.is_read ? 'pointer' : 'default' }}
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
                  
                  {notif.type === 'team_invite' && notif.related_entity_type === 'invitation' && !notif.is_read && !notif.action_taken && (
                    <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
                      <button 
                        className="btn btn-primary btn-sm" 
                        onClick={(e) => { e.stopPropagation(); handleRespondToInvite(notif.id, notif.related_entity_id, 'accept'); }}
                      >
                        Kabul Et
                      </button>
                      <button 
                        className="btn btn-secondary btn-sm"
                        onClick={(e) => { e.stopPropagation(); handleRespondToInvite(notif.id, notif.related_entity_id, 'reject'); }}
                      >
                        Reddet
                      </button>
                    </div>
                  )}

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
