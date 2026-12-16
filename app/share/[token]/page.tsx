import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Eye } from 'lucide-react';
import SharedBoard from '@/app/components/projects/SharedBoard';
import { getSharedProject } from '@/app/lib/server/share';
import styles from './share.module.css';

type Props = { params: Promise<{ token: string }> };

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await getSharedProject((await params).token);
  return {
    title: data ? data.name : 'Bağlantı geçersiz',
    robots: { index: false, follow: false },
    referrer: 'no-referrer',
  };
}

/** Giriş gerektirmeyen, salt okunur proje panosu. Bağlantı proje ayarlarından açılıp kapatılır. */
export default async function SharedProjectPage({ params }: Props) {
  const data = await getSharedProject((await params).token);
  if (!data) notFound();

  const top = data.tasks.filter((t) => t.parent_task_id === null);
  const done = top.filter((t) => t.status === 'done').length;
  const pct = top.length ? Math.round((done / top.length) * 100) : 0;

  return (
    <div className={styles.page}>
      <header className={styles.band}>
        <Link href="/login" className={styles.brand} aria-label="Divan">
          <img src="/brand/divan-logo.png" alt="Divan" />
        </Link>
        <span className={styles.chip}>
          <Eye size={13} /> Salt okunur görünüm
        </span>
        <h1 className={styles.title}>{data.name}</h1>
        {data.description && <p className={styles.desc}>{data.description}</p>}
        <div className={styles.progress} aria-label={`${done}/${top.length} görev tamamlandı`}>
          <span className={styles.bar}>
            <i style={{ width: `${pct}%` }} />
          </span>
          <b>%{pct}</b>
          <span>
            {done}/{top.length} görev tamamlandı
          </span>
        </div>
      </header>
      <main className={styles.board}>
        <SharedBoard tasks={data.tasks} />
      </main>
      <footer className={styles.footer}>
        Bu pano <Link href="/login">Divan</Link> ile tutuluyor. Kişi adları kısaltılmıştır; açıklama ve yorumlar paylaşılmaz.
      </footer>
    </div>
  );
}
