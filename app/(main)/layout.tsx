'use client';

import MobileNav from '../components/layout/MobileNav/MobileNav';
import { UserProvider } from '@/app/lib/client/user';
import styles from './main-layout.module.css';

export default function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <UserProvider>
      <div className={styles.layout}>
        <main className={styles.main}>{children}</main>
        <MobileNav />
      </div>
    </UserProvider>
  );
}
