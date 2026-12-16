'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { NAV_ITEMS, prefetchNav } from '../nav';
import styles from './MobileNav.module.css';

/** Telefonda kenar menünün yerini alan alt gezinme çubuğu (bildirimler üst çubukta). */
export default function MobileNav() {
  const pathname = usePathname();
  return (
    <nav className={styles.bar} aria-label="Ana menü">
      {NAV_ITEMS.filter((i) => i.href !== '/notifications').map(({ href, icon: Icon, short }) => {
        const active = pathname === href || pathname.startsWith(href + '/');
        return (
          <Link key={href} href={href} onTouchStart={() => prefetchNav(href)} className={`${styles.item} ${active ? styles.active : ''}`}>
            <Icon size={20} />
            <span>{short}</span>
          </Link>
        );
      })}
    </nav>
  );
}
