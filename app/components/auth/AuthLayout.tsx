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
        <div className={styles.brandBody}>
          <h1>Ekibinin işleri tek bir divanda.</h1>
          <p>Projeleri, görevleri ve toplantıları planla. Kimin neyi ne zaman yaptığını tek ekrandan takip et.</p>
          <ul className={styles.features}>
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <li key={title}>
                <Icon size={20} aria-hidden />
                <div>
                  <strong>{title}</strong>
                  <span>{text}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div className={styles.brandFoot}>Next.js, Prisma ve PostgreSQL ile yapılmış bir portföy projesi.</div>
      </section>
      <section className={styles.formSide}>
        <div className={styles.card}>
          <img src="/brand/divan-mark.png" alt="Divan" className={styles.mobileLogo} />
          {children}
        </div>
      </section>
    </div>
  );
}

export { styles as authStyles };
