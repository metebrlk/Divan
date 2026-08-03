'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  FolderKanban,
  Bell,
  Settings,
  Calendar,
  MessageSquare,
  ChevronLeft,
  ChevronRight,
  LogOut,
} from 'lucide-react';
import { currentUser } from '@/app/lib/mockData';
import styles from './Sidebar.module.css';

type NavItem = {
  href: string;
  icon: any;
  label: string;
  badge?: string;
};

const navItems: NavItem[] = [
  { href: '/dashboard', icon: LayoutDashboard, label: 'Ana Sayfa' },
  { href: '/teams', icon: Users, label: 'Ekiplerim' },
  { href: '/projects', icon: FolderKanban, label: 'Projeler' },
  { href: '/messages', icon: MessageSquare, label: 'Mesajlar' },
  { href: '/meetings', icon: Calendar, label: 'Toplantılar' },
  { href: '/notifications', icon: Bell, label: 'Bildirimler' },
  { href: '/settings', icon: Settings, label: 'Ayarlar' },
];

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

export default function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const pathname = usePathname();
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    const u = localStorage.getItem('currentUser');
    if (u) {
      try {
        setUser(JSON.parse(u));
      } catch (e) {}
    }
  }, []);

  return (
    <aside className={`${styles.sidebar} ${collapsed ? styles.collapsed : ''}`}>
      {/* Logo */}
      <div className={styles.logoArea}>
        <Link href="/dashboard" className={styles.logo}>
          <div className={styles.logoIcon}>
            <svg width="28" height="28" viewBox="0 0 32 32" fill="none">
              <rect width="32" height="32" rx="8" fill="url(#sidebar-logo)" />
              <path d="M9 16L14 21L23 11" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              <defs>
                <linearGradient id="sidebar-logo" x1="0" y1="0" x2="32" y2="32">
                  <stop stopColor="#6366f1" />
                  <stop offset="1" stopColor="#8b5cf6" />
                </linearGradient>
              </defs>
            </svg>
          </div>
          {!collapsed && <span className={styles.logoText}>TaskFlow</span>}
        </Link>
      </div>

      {/* Navigation */}
      <nav className={styles.nav}>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href || pathname.startsWith(item.href + '/');

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`${styles.navItem} ${isActive ? styles.navItemActive : ''}`}
            >
              <div className={styles.navIcon}>
                <Icon size={20} />
              </div>
              {!collapsed && (
                <>
                  <span className={styles.navLabel}>{item.label}</span>
                  {item.badge && (
                    <span className={styles.navBadge}>{item.badge}</span>
                  )}
                </>
              )}
              {collapsed && item.badge && (
                <span className={styles.navBadgeDot} />
              )}
            </Link>
          );
        })}
      </nav>

      {/* Toggle */}
      <button onClick={onToggle} className={styles.toggleBtn}>
        {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
      </button>

      {/* User */}
      <div className={styles.userArea}>
        <div className={styles.userAvatar} style={{ background: '#6366f1' }}>
          {user ? (user.name ? user.name.charAt(0).toUpperCase() : 'U') : 'U'}
        </div>
        {!collapsed && (
          <div className={styles.userInfo}>
            <span className={styles.userName}>
              {user ? user.name : 'Kullanıcı'}
            </span>
            <span className={styles.userEmail}>
              {user ? user.email : ''}
            </span>
          </div>
        )}
        {!collapsed && (
          <Link href="/login" className={styles.logoutBtn}>
            <LogOut size={16} />
          </Link>
        )}
      </div>
    </aside>
  );
}
