'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronLeft, ChevronRight, LogOut } from 'lucide-react';
import { useCurrentUser, logout } from '@/app/lib/client/user';
import { avatarColor, initials } from '@/app/lib/client/format';
import { NAV_ITEMS } from '../nav';
import styles from './Sidebar.module.css';

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

export default function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const pathname = usePathname();
  const { user } = useCurrentUser();

  return (
    <aside className={`${styles.sidebar} ${collapsed ? styles.collapsed : ''}`}>
      <div className={styles.logoArea}>
        <Link href="/dashboard" className={styles.logo} aria-label="Divan ana sayfa">
          {collapsed ? (
            <img src="/brand/divan-mark.png" alt="Divan" className={styles.logoMark} />
          ) : (
            <img src="/brand/divan-logo.png" alt="Divan" className={styles.logoFull} />
          )}
        </Link>
      </div>

      <nav className={styles.nav}>
        {NAV_ITEMS.map(({ href, icon: Icon, label }) => {
          const active = pathname === href || pathname.startsWith(href + '/');
          return (
            <Link
              key={href}
              href={href}
              title={collapsed ? label : undefined}
              className={`${styles.navItem} ${active ? styles.navItemActive : ''}`}
            >
              <span className={styles.navIcon}>
                <Icon size={20} />
              </span>
              {!collapsed && <span className={styles.navLabel}>{label}</span>}
            </Link>
          );
        })}
      </nav>

      <button onClick={onToggle} className={styles.toggleBtn} aria-label={collapsed ? 'Menüyü genişlet' : 'Menüyü daralt'}>
        {collapsed ? <ChevronRight size={16} /> : <><ChevronLeft size={16} /> Daralt</>}
      </button>

      <div className={styles.userArea}>
        <Link href="/settings" className={styles.userAvatar} style={{ background: avatarColor(user?.id) }} title="Ayarlar">
          {initials(user?.name)}
        </Link>
        {!collapsed && (
          <>
            <div className={styles.userInfo}>
              <span className={styles.userName}>{user?.name ?? '…'}</span>
              <span className={styles.userEmail}>{user?.is_demo ? 'Demo hesabı' : user?.email}</span>
            </div>
            <button onClick={logout} className={styles.logoutBtn} aria-label="Çıkış yap" title="Çıkış yap">
              <LogOut size={16} />
            </button>
          </>
        )}
      </div>
    </aside>
  );
}
