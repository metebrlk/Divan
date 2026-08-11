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
      <div className={styles.spacer}></div>

      {/* Form */}
      <div className={styles.formSide}>
        <div className={styles.formContainer}>
          <div className={styles.formHeader} style={{ display: 'flex', justifyContent: 'center', marginBottom: '32px' }}>
            <img src="/logo.svg" alt="Aytemiz Makelsan" style={{ width: '100%', maxWidth: '260px', height: 'auto' }} />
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
