'use client';

import { usePathname } from 'next/navigation';
import MobileNav from '../components/layout/MobileNav/MobileNav';
import { UserProvider } from '@/app/lib/client/user';
import styles from './main-layout.module.css';

export default function MainLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <UserProvider>
      <div className={styles.layout}>
        <main className={styles.main}>
          {/* Sayfa değişince yeni içerik kısa bir solma ve yükselmeyle gelir */}
          <div key={pathname} className={styles.page}>
            {children}
          </div>
        </main>
        <MobileNav />
      </div>
    </UserProvider>
  );
}
