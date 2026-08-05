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
            <div className={styles.logoIcon} style={{ width: '100%', maxWidth: '350px' }}>
              <img src="/logo.png" alt="Divan" style={{ width: '100%', height: 'auto', objectFit: 'contain' }} />
            </div>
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
              {/* <a href="#" className={styles.forgotLink}>Şifremi unuttum</a> */}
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


          <p className={styles.switchText}>
            Hesabın yok mu?{' '}
            <Link href="/register" className={styles.switchLink}>Kayıt Ol</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
