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

  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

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
  }, []);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowNotifications(false);
      }
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowSearchResults(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!searchQuery.trim() || searchQuery.length < 2) {
      setSearchResults([]);
      setShowSearchResults(false);
      return;
    }

    if (!user) return;

    const delayDebounceFn = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(searchQuery)}&userId=${user.id}`);
        if (res.ok) {
          const data = await res.json();
          setSearchResults(data);
          setShowSearchResults(true);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setIsSearching(false);
      }
    }, 400);

    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery, user]);

  const handleMarkAllRead = async () => {
    if (!user) return;
    try {
      await fetch(`/api/notifications`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, markAll: true })
      });
      fetchNotifications(user.id);
    } catch (e) {
      console.error(e);
    }
  };

  const handleMarkRead = async (notifId: number, isRead: boolean) => {
    if (!user || isRead) return;
    try {
      await fetch(`/api/notifications`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notificationId: notifId })
      });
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

  const getResultIcon = (type: string) => {
    switch (type) {
      case 'project': return '📁';
      case 'task': return '✅';
      case 'user': return '👤';
      default: return '🔍';
    }
  };

  const getResultBadgeClass = (type: string) => {
    switch (type) {
      case 'project': return styles.badgeProject;
      case 'task': return styles.badgeTask;
      case 'user': return styles.badgeUser;
      default: return '';
    }
  };

  const getResultTypeName = (type: string) => {
    switch (type) {
      case 'project': return 'Proje';
      case 'task': return 'Görev';
      case 'user': return 'Kişi';
      default: return 'Sonuç';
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
        <div className={styles.searchWrapper} ref={searchRef}>
          <Search size={16} className={styles.searchIcon} />
          <input
            type="text"
            className={styles.searchInput}
            placeholder="Görev, proje veya kişi ara..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onFocus={() => {
              if (searchResults.length > 0) setShowSearchResults(true);
            }}
          />
          {searchQuery && (
            <button className={styles.searchClear} onClick={() => { setSearchQuery(''); setSearchResults([]); setShowSearchResults(false); }}>
              <X size={14} />
            </button>
          )}

          {showSearchResults && (
            <div className={styles.searchDropdown}>
              {isSearching ? (
                <div style={{ padding: '16px', textAlign: 'center', color: 'var(--text-tertiary)', fontSize: '0.875rem' }}>Aranıyor...</div>
              ) : searchResults.length > 0 ? (
                searchResults.map((result, idx) => (
                  <a key={idx} href={result.url} className={styles.searchResultItem}>
                    <div className={styles.searchResultIcon}>
                      {getResultIcon(result.type)}
                    </div>
                    <div className={styles.searchResultContent}>
                      <div className={styles.searchResultTitle}>{result.title}</div>
                      <div className={styles.searchResultSubtitle}>{result.subtitle}</div>
                    </div>
                    <span className={`${styles.searchResultBadge} ${getResultBadgeClass(result.type)}`}>
                      {getResultTypeName(result.type)}
                    </span>
                  </a>
                ))
              ) : (
                <div style={{ padding: '16px', textAlign: 'center', color: 'var(--text-tertiary)', fontSize: '0.875rem' }}>Sonuç bulunamadı.</div>
              )}
            </div>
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
                    onClick={() => handleMarkRead(notif.id, notif.is_read)}
                    style={{ cursor: !notif.is_read ? 'pointer' : 'default' }}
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
