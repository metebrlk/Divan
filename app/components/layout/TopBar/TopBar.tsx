'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bell, CheckSquare, ChevronDown, FolderKanban, LogOut, Moon, Search, Settings, Sun, User, X } from 'lucide-react';
import { usePathname } from 'next/navigation';
import Avatar from '@/app/components/ui/Avatar';
import { useCurrentUser, logout } from '@/app/lib/client/user';
import { NAV_LEFT, NAV_RIGHT, prefetchNav } from '../nav';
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
  const [accountOpen, setAccountOpen] = useState(false);
  const [theme, setTheme] = useState('light');
  const pathname = usePathname();
  const { user } = useCurrentUser();
  const notifRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);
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
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowResults(false);
        if (!(searchRef.current.querySelector('input') as HTMLInputElement | null)?.value) setSearchOpen(false);
      }
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) setAccountOpen(false);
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

  useEffect(() => {
    setTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');
  }, []);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    localStorage.setItem('app_theme', next);
    document.documentElement.setAttribute('data-theme', next);
  };

  const isActive = (href: string) => pathname === href || pathname.startsWith(href + '/');

  const navLink = ({ href, label }: { href: string; label: string }) => (
    <Link key={href} href={href} onMouseEnter={() => prefetchNav(href)} onFocus={() => prefetchNav(href)} className={`${styles.navLink} ${isActive(href) ? styles.navActive : ''}`} aria-current={isActive(href) ? 'page' : undefined}>
      {label}
      {href === '/notifications' && unread > 0 && <span className={styles.navCount}>{unread > 99 ? '99+' : unread}</span>}
    </Link>
  );

  const clearSearch = () => {
    setQuery('');
    setResults([]);
    setShowResults(false);
    setSearchOpen(false);
  };

  return (
    <header className={styles.topbar}>
      {/* Sol kanat: arama + ilk üç bağlantı */}
      <div className={styles.wing}>
        <div className={`${styles.searchWrapper} ${searchOpen ? styles.searchOpen : ''}`} ref={searchRef}>
          {searchOpen ? (
            <>
              <Search size={16} className={styles.searchIcon} />
              <input
                autoFocus
                type="search"
                className={styles.searchInput}
                placeholder="Görev, proje veya kişi ara"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onFocus={() => results.length > 0 && setShowResults(true)}
                onKeyDown={(e) => e.key === 'Escape' && clearSearch()}
                aria-label="Ara"
              />
              <button className={styles.searchClear} onClick={clearSearch} aria-label="Aramayı kapat">
                <X size={14} />
              </button>
            </>
          ) : (
            <button className={styles.iconBtn} onClick={() => setSearchOpen(true)} aria-label="Ara" title="Ara">
              <Search size={18} />
            </button>
          )}

          {showResults && (
            <div className={styles.searchDropdown}>
              {searching && results.length === 0 ? (
                <div className={styles.dropdownEmpty}>Aranıyor…</div>
              ) : results.length > 0 ? (
                results.map((r) => (
                  <Link key={`${r.type}-${r.id}`} href={r.url} className={styles.searchResultItem} onClick={clearSearch}>
                    <div className={styles.searchResultIcon}>{RESULT_META[r.type].icon}</div>
                    <div className={styles.searchResultContent}>
                      <div className={styles.searchResultTitle}>{r.title}</div>
                      <div className={styles.searchResultSubtitle}>{r.subtitle}</div>
                    </div>
                    <span className={`${styles.searchResultBadge} ${RESULT_META[r.type].className}`}>{RESULT_META[r.type].label}</span>
                  </Link>
                ))
              ) : (
                <div className={styles.dropdownEmpty}>Sonuç bulunamadı.</div>
              )}
            </div>
          )}
        </div>
        <nav className={`${styles.nav} ${styles.navLeft} ${searchOpen ? styles.navHidden : ''}`} aria-label="Gezinme">
          {NAV_LEFT.map(navLink)}
        </nav>
      </div>

      {/* Orta: logo */}
      <Link href="/dashboard" className={styles.brand} aria-label="Divan ana sayfa">
        <img src="/brand/divan-logo.png" alt="Divan" className={styles.brandFull} />
        <img src="/brand/divan-mark.png" alt="" className={styles.brandMark} />
      </Link>

      {/* Sağ kanat: son üç bağlantı + hesap */}
      <div className={`${styles.wing} ${styles.wingRight}`}>
        <nav className={`${styles.nav} ${styles.navRight}`} aria-label="Gezinme (devam)">
          {NAV_RIGHT.map(navLink)}
        </nav>

        <div className={`${styles.notifWrapper} ${styles.mobileOnly}`} ref={notifRef}>
          <button className={styles.iconBtn} onClick={() => setShowNotifications((v) => !v)} aria-label="Bildirimler">
            <Bell size={20} />
            {unread > 0 && <span className={styles.notifBadge}>{unread > 99 ? '99+' : unread}</span>}
          </button>
          {showNotifications && (
            <div className={styles.notifDropdown}>
              <div className={styles.notifHeader}>
                <h4>Bildirimler</h4>
                {unread > 0 && (
                  <button className={styles.markAllRead} onClick={markAllRead}>
                    Tümünü okundu say
                  </button>
                )}
              </div>
              <div className={styles.notifList}>
                {notifications.length === 0 && <div className={styles.dropdownEmpty}>Henüz bildirimin yok.</div>}
                {notifications.slice(0, 15).map((n) => (
                  <button key={n.id} className={`${styles.notifItem} ${!n.is_read ? styles.notifUnread : ''}`} onClick={() => openNotification(n)}>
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

        <div className={styles.account} ref={accountRef}>
          <button className={styles.accountBtn} onClick={() => setAccountOpen((v) => !v)} aria-expanded={accountOpen} aria-label="Hesap menüsü">
            <Avatar user={user} size={32} />
            <span className={styles.accountName}>{user?.name.split(' ')[0] ?? ''}</span>
            <ChevronDown size={14} className={styles.accountChevron} />
          </button>
          {accountOpen && (
            <div className={styles.accountMenu}>
              <div className={styles.accountHead}>
                <Avatar user={user} size={40} />
                <div>
                  <strong>{user?.name}</strong>
                  <span>{user?.is_demo ? 'Demo hesabı' : user?.email}</span>
                </div>
              </div>
              <Link href="/settings" className={styles.accountItem} onClick={() => setAccountOpen(false)}>
                <User size={16} /> Profil
              </Link>
              <Link href="/settings?s=security" className={styles.accountItem} onClick={() => setAccountOpen(false)}>
                <Settings size={16} /> Hesap ayarları
              </Link>
              <button className={styles.accountItem} onClick={toggleTheme}>
                {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />} {theme === 'dark' ? 'Açık temaya geç' : 'Koyu temaya geç'}
              </button>
              <button className={`${styles.accountItem} ${styles.accountDanger}`} onClick={logout}>
                <LogOut size={16} /> Çıkış yap
              </button>
            </div>
          )}
        </div>
      </div>
      {title && <h1 className="sr-only">{breadcrumb ? `${breadcrumb}: ${title}` : title}</h1>}
      {leftContent}
    </header>
  );
}
