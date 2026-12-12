import { CheckCircle2 } from 'lucide-react';
import styles from './auth.module.css';

const FEATURES = [
  'Kanban panosu, alt görevler, etiketler ve bağlantılar',
  'Ekip ve proje bazında özelleştirilebilir roller',
  'Toplantılar, kişisel notlar ve birebir mesajlaşma',
  'Gemini ile proje sağlık raporu ve notlardan görev çıkarma',
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={styles.page}>
      <section className={styles.brand}>
        <img src="/brand/divan-logo.png" alt="Divan" className={styles.brandLogo} />
        <div className={styles.brandBody}>
          <h1>
            Ekibinizin işleri <span>tek bir divanda.</span>
          </h1>
          <p>Projeleri, görevleri ve toplantıları planlayın; kimin neyi ne zaman yaptığını tek ekrandan takip edin.</p>
          <ul className={styles.features}>
            {FEATURES.map((f) => (
              <li key={f}>
                <CheckCircle2 size={18} /> {f}
              </li>
            ))}
          </ul>
        </div>
        <div className={styles.brandFoot}>Portföy projesi · Next.js, Prisma, PostgreSQL</div>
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
