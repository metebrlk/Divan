'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Mail, Lock, ArrowRight } from 'lucide-react';
import styles from './login.module.css';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      
      const data = await res.json();
      
      if (res.ok) {
        // Gerçek API'den dönen veriyi localStorage'a kaydedelim (şimdilik)
        localStorage.setItem('currentUser', JSON.stringify(data));
        router.push('/dashboard');
      } else {
        alert(data.error || 'Giriş başarısız');
        setIsLoading(false);
      }
    } catch (err) {
      alert('Sunucuya bağlanılamadı.');
      setIsLoading(false);
    }
  };

  return (
    <div className={styles.container}>
      {/* Left - Branding */}
      <div className={styles.branding}>
        <div className={styles.brandingContent}>
          <div className={styles.logo}>
            <div className={styles.logoIcon}>
              <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
                <rect width="32" height="32" rx="8" fill="url(#logo-gradient)" />
                <path d="M9 16L14 21L23 11" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                <defs>
                  <linearGradient id="logo-gradient" x1="0" y1="0" x2="32" y2="32">
                    <stop stopColor="#6366f1" />
                    <stop offset="1" stopColor="#8b5cf6" />
                  </linearGradient>
                </defs>
              </svg>
            </div>
            <span className={styles.logoText}>TaskFlow</span>
          </div>
          <h1 className={styles.brandingTitle}>
            Ekibinle birlikte,<br />
            <span className={styles.gradientText}>her işi takip et.</span>
          </h1>
          <p className={styles.brandingDesc}>
            Projelerini organize et, görevlerini takip et ve ekibinle verimli bir şekilde çalış.
          </p>
          <div className={styles.socialProof}>
            <div className={styles.avatarGroup}>
              {['AY', 'ED', 'CÖ', 'ZK', 'BÇ'].map((initials, i) => (
                <div
                  key={i}
                  className={styles.proofAvatar}
                  style={{
                    background: ['#6366f1', '#ec4899', '#14b8a6', '#f59e0b', '#3b82f6'][i],
                    zIndex: 5 - i,
                  }}
                >
                  {initials}
                </div>
              ))}
            </div>
            <span className={styles.proofText}>1,200+ ekip güveniyor</span>
          </div>
        </div>

        {/* Background decorative elements */}
        <div className={styles.bgDecor}>
          <div className={styles.bgCircle1} />
          <div className={styles.bgCircle2} />
          <div className={styles.bgGrid} />
        </div>
      </div>

      {/* Right - Form */}
      <div className={styles.formSide}>
        <div className={styles.formContainer}>
          <div className={styles.formHeader}>
            <h2>Tekrar Hoş Geldin</h2>
            <p className="text-secondary">Hesabına giriş yap</p>
          </div>

          <form onSubmit={handleSubmit} className={styles.form}>
            <div className="input-group">
              <label className="input-label">E-posta</label>
              <div className={styles.inputWrapper}>
                <Mail size={18} className={styles.inputIcon} />
                <input
                  type="email"
                  className={`input ${styles.inputWithIcon}`}
                  placeholder="ornek@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="input-group">
              <label className="input-label">Şifre</label>
              <div className={styles.inputWrapper}>
                <Lock size={18} className={styles.inputIcon} />
                <input
                  type="password"
                  className={`input ${styles.inputWithIcon}`}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className={styles.formActions}>
              <label className={styles.remember}>
                <input type="checkbox" />
                <span>Beni hatırla</span>
              </label>
              <a href="#" className={styles.forgotLink}>Şifremi unuttum</a>
            </div>

            <button
              type="submit"
              className={`btn btn-primary btn-lg ${styles.submitBtn}`}
              disabled={isLoading}
            >
              {isLoading ? (
                <span className={styles.spinner} />
              ) : (
                <>
                  Giriş Yap
                  <ArrowRight size={18} />
                </>
              )}
            </button>
          </form>

          <div className={styles.divider}>
            <span>veya</span>
          </div>

          <div className={styles.socialButtons}>
            <button className={`btn btn-secondary ${styles.socialBtn}`}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12.24 10.285V13.4h6.887c-.275 1.565-1.88 4.604-6.887 4.604-4.33 0-7.866-3.577-7.866-8s3.536-8 7.866-8c2.46 0 4.105 1.025 5.047 1.926l2.427-2.334C17.955 2.192 15.34 1 12.24 1 6.033 1 1 6.033 1 12.24s5.033 11.24 11.24 11.24c6.478 0 10.793-4.537 10.793-10.986 0-.746-.08-1.32-.176-1.886H12.24z"/>
              </svg>
              Google ile Giriş
            </button>
            <button className={`btn btn-secondary ${styles.socialBtn}`}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/>
              </svg>
              GitHub ile Giriş
            </button>
          </div>

          <p className={styles.switchText}>
            Hesabın yok mu?{' '}
            <Link href="/register" className={styles.switchLink}>Kayıt Ol</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
