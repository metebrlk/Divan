'use client';

import { useState, useRef, useEffect } from 'react';
import { Search, Bell, X } from 'lucide-react';
import { formatRelativeTime } from '@/app/lib/mockData';
import styles from './TopBar.module.css';

interface TopBarProps {
  title?: string;
  breadcrumb?: string;
}

export default function TopBar({ title, breadcrumb }: TopBarProps) {
  const [showNotifications, setShowNotifications] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [user, setUser] = useState<any>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Disable mock notifications for now
  const notifications: any[] = [];
  const unreadCount = 0;

  useEffect(() => {
    const u = localStorage.getItem('currentUser');
    if (u) {
      try {
        setUser(JSON.parse(u));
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

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'task_assigned': return '📋';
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
      </div>

      <div className={styles.center}>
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
      </div>

      <div className={styles.right}>
        {/* Notifications */}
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
                <button className={styles.markAllRead}>Tümünü okundu işaretle</button>
              </div>
              <div className={styles.notifList}>
                {notifications.map((notif) => (
                  <div
                    key={notif.id}
                    className={`${styles.notifItem} ${!notif.read ? styles.notifUnread : ''}`}
                  >
                    <span className={styles.notifIcon}>{getNotificationIcon(notif.type)}</span>
                    <div className={styles.notifContent}>
                      <p className={styles.notifMessage}>{notif.message}</p>
                      <span className={styles.notifTime}>
                        {formatRelativeTime(notif.createdAt)}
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
