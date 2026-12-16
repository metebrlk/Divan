'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bell, ChevronDown, LogOut, Moon, Search, Settings, Sun, User } from 'lucide-react';
import { usePathname } from 'next/navigation';
import Avatar from '@/app/components/ui/Avatar';
import { useCurrentUser, logout } from '@/app/lib/client/user';
import { NAV_LEFT, NAV_RIGHT, prefetchNav } from '../nav';
import { api } from '@/app/lib/client/api';
import { relativeTime } from '@/app/lib/client/format';
import NotificationIcon from '@/app/components/ui/NotificationIcon';
import { notificationHref, type AppNotification } from '@/app/lib/client/notifications';
import CommandPalette from '../CommandPalette/CommandPalette';
import { isTyping } from '@/app/lib/client/keys';
import styles from './TopBar.module.css';

interface TopBarProps {
  title?: string;
  breadcrumb?: string;
  leftContent?: React.ReactNode;
}

const POLL_MS = 30_000;

export default function TopBar({ title, breadcrumb, leftContent }: TopBarProps) {
  const router = useRouter();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [theme, setTheme] = useState('light');
  const pathname = usePathname();
  const { user } = useCurrentUser();
  const notifRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);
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
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) setAccountOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  // Ctrl+K / ⌘K her yerde, "/" yazı alanı dışındayken komut paletini açar
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !isTyping(e.target)) {
        e.preventDefault();
        setPaletteOpen(true);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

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

  return (
    <header className={styles.topbar}>
      {/* Sol kanat: arama + ilk üç bağlantı */}
      <div className={styles.wing}>
        <button className={styles.iconBtn} onClick={() => setPaletteOpen(true)} aria-label="Ara" title="Ara (Ctrl+K)">
          <Search size={18} />
        </button>
        <nav className={`${styles.nav} ${styles.navLeft}`} aria-label="Gezinme">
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
      {paletteOpen && <CommandPalette onClose={() => setPaletteOpen(false)} onToggleTheme={toggleTheme} />}
    </header>
  );
}
