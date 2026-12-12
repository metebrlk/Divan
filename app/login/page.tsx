'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowRight, Lock, Mail } from 'lucide-react';
import AuthLayout, { authStyles as styles } from '@/app/components/auth/AuthLayout';
import DemoButton from '@/app/components/auth/DemoButton';
import { api, errorMessage } from '@/app/lib/client/api';

function safeNext(value: string | null) {
  return value && value.startsWith('/') && !value.startsWith('//') ? value : '/dashboard';
}

function LoginForm() {
  const next = safeNext(useSearchParams().get('next'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await api.post('/api/auth/login', { email, password });
      window.location.href = next;
    } catch (err) {
      setError(errorMessage(err));
      setLoading(false);
    }
  };

  return (
    <>
      <h2>Tekrar hoş geldiniz</h2>
      <p className={styles.subtitle}>Hesabınıza giriş yapın.</p>

      <form onSubmit={submit} className={styles.form}>
        <div className={styles.field}>
          <label htmlFor="email">E-posta</label>
          <div className={styles.inputWrap}>
            <Mail size={18} />
            <input id="email" type="email" className="input" placeholder="ornek@email.com" autoComplete="email"
              value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
        </div>
        <div className={styles.field}>
          <label htmlFor="password">Şifre</label>
          <div className={styles.inputWrap}>
            <Lock size={18} />
            <input id="password" type="password" className="input" placeholder="••••••••" autoComplete="current-password"
              value={password} onChange={(e) => setPassword(e.target.value)} required />
          </div>
        </div>
        {error && <div className={styles.error}>{error}</div>}
        <button type="submit" className={`btn btn-primary ${styles.submit}`} disabled={loading}>
          {loading ? <span className={styles.spinner} /> : <>Giriş yap <ArrowRight size={18} /></>}
        </button>
      </form>

      <div className={styles.divider}>ya da</div>
      <DemoButton next={next} />

      <p className={styles.switch}>
        Hesabın yok mu? <Link href={`/register${next !== '/dashboard' ? `?next=${encodeURIComponent(next)}` : ''}`}>Kayıt ol</Link>
      </p>
    </>
  );
}

export default function LoginPage() {
  return (
    <AuthLayout>
      <Suspense>
        <LoginForm />
      </Suspense>
    </AuthLayout>
  );
}
