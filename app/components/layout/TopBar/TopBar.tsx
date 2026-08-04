'use client';

import { useState, useRef, useEffect } from 'react';
import { Search, Bell, X } from 'lucide-react';
import { formatRelativeTime } from '@/app/lib/mockData';
import styles from './TopBar.module.css';

interface TopBarProps {
  title?: string;
  breadcrumb?: string;
  leftContent?: React.ReactNode;
}

export default function TopBar({ title, breadcrumb, leftContent }: TopBarProps) {
  const [showNotifications, setShowNotifications] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [user, setUser] = useState<any>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const [notifications, setNotifications] = useState<any[]>([]);
  const unreadCount = notifications.filter(n => !n.is_read).length;

  const fetchNotifications = async (uId: number) => {
    try {
      const res = await fetch(`/api/notifications?userId=${uId}`);
      if (res.ok) {
        const data = await res.json();
        setNotifications(Array.isArray(data) ? data : []);
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    const u = localStorage.getItem('currentUser');
    if (u) {
      try {
        const uObj = JSON.parse(u);
        setUser(uObj);
        fetchNotifications(uObj.id);
        
        // Polling for demo purposes
        const interval = setInterval(() => fetchNotifications(uObj.id), 10000);
        return () => clearInterval(interval);
      } catch (e) {}
    }
    
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowNotifications(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleMarkAllRead = async () => {
    if (!user) return;
    try {
      await fetch(`/api/notifications?userId=${user.id}`, { method: 'PATCH' });
      fetchNotifications(user.id);
    } catch (e) {
      console.error(e);
    }
  };

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'task_assigned': return '📋';
      case 'meeting_invite': return '📅';
      case 'comment': return '💬';
      case 'mention': return '🏷️';
      case 'team_invite': return '👥';
      default: return '🔔';
    }
  };

  return (
    <header className={styles.topbar}>
      <div className={styles.left}>
        {breadcrumb && <span className={styles.breadcrumb}>{breadcrumb}</span>}
        {title && <h1 className={styles.title}>{title}</h1>}
        {leftContent}
      </div>

      {user && (
        <div className={styles.center}>
          <span style={{ fontSize: '15px', fontWeight: 500, color: 'var(--text-secondary)' }}>
            {user.name}
          </span>
        </div>
      )}

      <div className={styles.right}>
        <div className={styles.searchWrapper}>
          <Search size={16} className={styles.searchIcon} />
          <input
            type="text"
            className={styles.searchInput}
            placeholder="Görev, proje veya kişi ara..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button className={styles.searchClear} onClick={() => setSearchQuery('')}>
              <X size={14} />
            </button>
          )}
        </div>

        <div className={styles.notifWrapper} ref={dropdownRef}>
          <button
            className={styles.notifBtn}
            onClick={() => setShowNotifications(!showNotifications)}
          >
            <Bell size={20} />
            {unreadCount > 0 && (
              <span className={styles.notifBadge}>{unreadCount}</span>
            )}
          </button>

          {showNotifications && (
            <div className={styles.notifDropdown}>
              <div className={styles.notifHeader}>
                <h4>Bildirimler</h4>
                <button className={styles.markAllRead} onClick={handleMarkAllRead}>Tümünü okundu işaretle</button>
              </div>
              <div className={styles.notifList}>
                {notifications.length === 0 && (
                  <div style={{ padding: '16px', textAlign: 'center', color: 'var(--text-tertiary)', fontSize: '0.875rem' }}>
                    Henüz bildiriminiz yok.
                  </div>
                )}
                {notifications.map((notif) => (
                  <div
                    key={notif.id}
                    className={`${styles.notifItem} ${!notif.is_read ? styles.notifUnread : ''}`}
                  >
                    <span className={styles.notifIcon}>{getNotificationIcon(notif.type)}</span>
                    <div className={styles.notifContent}>
                      <p className={styles.notifMessage}>{notif.content}</p>
                      <span className={styles.notifTime}>
                        {new Date(notif.created_at).toLocaleString('tr-TR')}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* User Avatar */}
        <div className={styles.userAvatar} style={{ background: '#6366f1' }}>
          {user ? (user.name ? user.name.charAt(0).toUpperCase() : 'U') : 'U'}
        </div>
      </div>
    </header>
  );
}
