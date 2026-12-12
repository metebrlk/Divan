'use client';

import { useEffect, useState } from 'react';
import Sidebar from '../components/layout/Sidebar/Sidebar';
import MobileNav from '../components/layout/MobileNav/MobileNav';
import { UserProvider } from '@/app/lib/client/user';
import styles from './main-layout.module.css';

export default function MainLayout({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    setCollapsed(localStorage.getItem('sidebar_collapsed') === '1');
  }, []);

  const toggle = () => {
    setCollapsed((c) => {
      localStorage.setItem('sidebar_collapsed', c ? '0' : '1');
      return !c;
    });
  };

  return (
    <UserProvider>
      <div className={`${styles.layout} ${collapsed ? styles.collapsed : ''}`}>
        <Sidebar collapsed={collapsed} onToggle={toggle} />
        <main className={styles.main}>{children}</main>
        <MobileNav />
      </div>
    </UserProvider>
  );
}
