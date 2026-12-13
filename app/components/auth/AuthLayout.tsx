import { CalendarDays, KanbanSquare, MessagesSquare, ShieldCheck } from 'lucide-react';
import styles from './auth.module.css';

const FEATURES = [
  { icon: KanbanSquare, title: 'Kanban panosu', text: 'Alt görevler, etiketler, son tarihler ve bağlantılar.' },
  { icon: ShieldCheck, title: 'Rol tabanlı yetki', text: 'Ekip ve proje düzeyinde kim neyi görür, neyi değiştirir.' },
  { icon: CalendarDays, title: 'Toplantılar', text: 'Gündem, katılımcılar ve kişisel notlar tek yerde.' },
  { icon: MessagesSquare, title: 'Mesajlar', text: 'Ekip arkadaşlarınla birebir yazışma.' },
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={styles.page}>
      <section className={styles.brand}>
        <img src="/brand/divan-logo.png" alt="Divan" className={styles.brandLogo} />
        <h1>Ekibinin işleri tek bir divanda.</h1>
        <p>Projeleri, görevleri ve toplantıları planla. Kimin neyi ne zaman yaptığını tek ekrandan takip et.</p>
      </section>
      <main className={styles.card}>{children}</main>
      <ul className={styles.features}>
        {FEATURES.map(({ icon: Icon, title, text }) => (
          <li key={title}>
            <span className={styles.featureIcon}><Icon size={20} aria-hidden /></span>
            <strong>{title}</strong>
            <span>{text}</span>
          </li>
        ))}
      </ul>
      <footer className={styles.brandFoot}>Next.js, Prisma ve PostgreSQL ile yapılmış bir portföy projesi.</footer>
    </div>
  );
}

export { styles as authStyles };
