import styles from './PageHero.module.css';

interface PageHeroProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  /** Başlığın altında, bandın içinde duran ek içerik (istatistik, ilerleme…) */
  children?: React.ReactNode;
  /** Başlığın üstünde küçük bir satır (ör. proje için ekip adı) */
  above?: React.ReactNode;
  /** Altındaki içerik bandın üstüne taşacaksa alt boşluğu büyütür */
  overlap?: boolean;
}

/** Sayfaların çini mavisi başlık bandı: ortalanmış serif başlık, altında eylemler. */
export default function PageHero({ title, subtitle, actions, children, above, overlap }: PageHeroProps) {
  return (
    <section className={`${styles.hero} ${overlap ? styles.overlap : ''}`}>
      <div className={styles.inner}>
        {above && <div className={styles.above}>{above}</div>}
        <h1 className={styles.title}>{title}</h1>
        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
        {actions && <div className={styles.actions}>{actions}</div>}
        {children}
      </div>
    </section>
  );
}
