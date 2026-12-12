'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bell, CheckSquare, FolderKanban, Search, Settings, User, X } from 'lucide-react';
import { api } from '@/app/lib/client/api';
import { relativeTime } from '@/app/lib/client/format';
import NotificationIcon from '@/app/components/ui/NotificationIcon';
import { notificationHref, type AppNotification } from '@/app/lib/client/notifications';
import styles from './TopBar.module.css';

interface TopBarProps {
  title?: string;
  breadcrumb?: string;
  leftContent?: React.ReactNode;
}

interface SearchResult {
  type: 'project' | 'task' | 'user';
  id: number;
  title: string;
  subtitle: string;
  url: string;
}

const RESULT_META = {
  project: { icon: <FolderKanban size={16} />, label: 'Proje', className: styles.badgeProject },
  task: { icon: <CheckSquare size={16} />, label: 'Görev', className: styles.badgeTask },
  user: { icon: <User size={16} />, label: 'Kişi', className: styles.badgeUser },
};

const POLL_MS = 30_000;

export default function TopBar({ title, breadcrumb, leftContent }: TopBarProps) {
  const router = useRouter();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false); // telefonda arama kutusu
  const notifRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const unread = notifications.filter((n) => !n.is_read).length;

  const loadNotifications = useCallback(async () => {
    try {
      setNotifications(await api.get<AppNotification[]>('/api/notifications'));
    } catch {
      /* geçici ağ hatası: bir sonraki turda tekrar denenir */
    }
  }, []);

  useEffect(() => {
    loadNotifications();
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') loadNotifications();
    }, POLL_MS);
    return () => clearInterval(interval);
  }, [loadNotifications]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setShowNotifications(false);
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setShowResults(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      setShowResults(false);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        setResults(await api.get<SearchResult[]>(`/api/search?q=${encodeURIComponent(q)}`));
        setShowResults(true);
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  const markAllRead = async () => {
    await api.patch('/api/notifications', { markAll: true }).catch(() => undefined);
    loadNotifications();
  };

  const openNotification = async (n: AppNotification) => {
    if (!n.is_read) {
      await api.patch('/api/notifications', { notificationId: n.id }).catch(() => undefined);
      loadNotifications();
    }
    const href = notificationHref(n);
    if (href) {
      setShowNotifications(false);
      router.push(href);
    }
  };

  const clearSearch = () => {
    setQuery('');
    setResults([]);
    setShowResults(false);
    setSearchOpen(false);
  };

  return (
    <header className={styles.topbar}>
      <Link href="/dashboard" className={styles.mobileLogo} aria-label="Divan">
        <img src="/brand/divan-mark.png" alt="" />
      </Link>

      <div className={`${styles.left} ${searchOpen ? styles.hiddenOnMobile : ''}`}>
        {breadcrumb && <span className={styles.breadcrumb}>{breadcrumb}</span>}
        {title && <h1 className={styles.title}>{title}</h1>}
        {leftContent}
      </div>

      <div className={styles.right}>
        <div className={`${styles.searchWrapper} ${searchOpen ? styles.searchOpen : ''}`} ref={searchRef}>
          <Search size={16} className={styles.searchIcon} />
          <input
            type="search"
            className={styles.searchInput}
            placeholder="Görev, proje veya kişi ara..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => results.length > 0 && setShowResults(true)}
            aria-label="Ara"
          />
          {query && (
            <button className={styles.searchClear} onClick={clearSearch} aria-label="Aramayı temizle">
              <X size={14} />
            </button>
          )}

          {showResults && (
            <div className={styles.searchDropdown}>
              {searching && results.length === 0 ? (
                <div className={styles.dropdownEmpty}>Aranıyor...</div>
              ) : results.length > 0 ? (
                results.map((r) => (
                  <Link key={`${r.type}-${r.id}`} href={r.url} className={styles.searchResultItem} onClick={clearSearch}>
                    <div className={styles.searchResultIcon}>{RESULT_META[r.type].icon}</div>
                    <div className={styles.searchResultContent}>
                      <div className={styles.searchResultTitle}>{r.title}</div>
                      <div className={styles.searchResultSubtitle}>{r.subtitle}</div>
                    </div>
                    <span className={`${styles.searchResultBadge} ${RESULT_META[r.type].className}`}>
                      {RESULT_META[r.type].label}
                    </span>
                  </Link>
                ))
              ) : (
                <div className={styles.dropdownEmpty}>Sonuç bulunamadı.</div>
              )}
            </div>
          )}
        </div>

        <button className={`${styles.notifBtn} ${styles.mobileOnly}`} onClick={() => (searchOpen ? clearSearch() : setSearchOpen(true))} aria-label="Ara">
          {searchOpen ? <X size={20} /> : <Search size={20} />}
        </button>

        <div className={styles.notifWrapper} ref={notifRef}>
          <button className={styles.notifBtn} onClick={() => setShowNotifications((s) => !s)} aria-label="Bildirimler">
            <Bell size={20} />
            {unread > 0 && <span className={styles.notifBadge}>{unread > 99 ? '99+' : unread}</span>}
          </button>

          {showNotifications && (
            <div className={styles.notifDropdown}>
              <div className={styles.notifHeader}>
                <h4>Bildirimler</h4>
                {unread > 0 && (
                  <button className={styles.markAllRead} onClick={markAllRead}>
                    Tümünü okundu işaretle
                  </button>
                )}
              </div>
              <div className={styles.notifList}>
                {notifications.length === 0 && <div className={styles.dropdownEmpty}>Henüz bildiriminiz yok.</div>}
                {notifications.slice(0, 15).map((n) => (
                  <button
                    key={n.id}
                    className={`${styles.notifItem} ${!n.is_read ? styles.notifUnread : ''}`}
                    onClick={() => openNotification(n)}
                  >
                    <span className={styles.notifIcon}><NotificationIcon type={n.type} /></span>
                    <div className={styles.notifContent}>
                      <p className={styles.notifMessage}>{n.content}</p>
                      <span className={styles.notifTime}>{relativeTime(n.created_at)}</span>
                    </div>
                  </button>
                ))}
              </div>
              <Link href="/notifications" className={styles.notifFooter} onClick={() => setShowNotifications(false)}>
                Tüm bildirimler
              </Link>
            </div>
          )}
        </div>

        <Link href="/settings" className={`${styles.notifBtn} ${styles.hiddenOnMobile}`} title="Ayarlar" aria-label="Ayarlar">
          <Settings size={20} />
        </Link>
      </div>
    </header>
  );
}
