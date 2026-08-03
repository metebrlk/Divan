'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Mail, Lock, User, ArrowRight } from 'lucide-react';
import styles from '../login/login.module.css';

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      alert('Şifreler eşleşmiyor.');
      return;
    }
    
    setIsLoading(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
      });
      
      if (res.ok) {
        alert('Kayıt başarılı! Şimdi giriş yapabilirsiniz.');
        router.push('/login');
      } else {
        const data = await res.json();
        alert(data.error || 'Kayıt başarısız oldu.');
      }
    } catch (err) {
      alert('Sunucuya bağlanılamadı.');
    } finally {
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
                <rect width="32" height="32" rx="8" fill="url(#logo-gradient2)" />
                <path d="M9 16L14 21L23 11" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                <defs>
                  <linearGradient id="logo-gradient2" x1="0" y1="0" x2="32" y2="32">
                    <stop stopColor="#6366f1" />
                    <stop offset="1" stopColor="#8b5cf6" />
                  </linearGradient>
                </defs>
              </svg>
            </div>
            <span className={styles.logoText}>TaskFlow</span>
          </div>
          <h1 className={styles.brandingTitle}>
            Yeni bir maceraya<br />
            <span className={styles.gradientText}>başlamaya hazır mısın?</span>
          </h1>
          <p className={styles.brandingDesc}>
            Ücretsiz hesap oluştur, ekibini davet et ve projelerini yönetmeye hemen başla.
          </p>
          <div className={styles.socialProof}>
            <div className={styles.avatarGroup}>
              {['SA', 'MA', 'AŞ', 'BÇ'].map((initials, i) => (
                <div
                  key={i}
                  className={styles.proofAvatar}
                  style={{
                    background: ['#8b5cf6', '#ef4444', '#10b981', '#3b82f6'][i],
                    zIndex: 4 - i,
                  }}
                >
                  {initials}
                </div>
              ))}
            </div>
            <span className={styles.proofText}>Bugün 48 yeni ekip katıldı</span>
          </div>
        </div>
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
            <h2>Hesap Oluştur</h2>
            <p className="text-secondary">Hemen başlamak için bilgilerini gir</p>
          </div>

          <form onSubmit={handleSubmit} className={styles.form}>
            <div className="input-group">
              <label className="input-label">Ad Soyad</label>
              <div className={styles.inputWrapper}>
                <User size={18} className={styles.inputIcon} />
                <input
                  type="text"
                  className={`input ${styles.inputWithIcon}`}
                  placeholder="Adınız Soyadınız"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
            </div>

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

            <div className="input-group">
              <label className="input-label">Şifre Tekrar</label>
              <div className={styles.inputWrapper}>
                <Lock size={18} className={styles.inputIcon} />
                <input
                  type="password"
                  className={`input ${styles.inputWithIcon}`}
                  placeholder="••••••••"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>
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
                  Kayıt Ol
                  <ArrowRight size={18} />
                </>
              )}
            </button>
          </form>

          <p className={styles.switchText}>
            Zaten hesabın var mı?{' '}
            <Link href="/login" className={styles.switchLink}>Giriş Yap</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
