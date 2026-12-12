'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowRight, Lock, Mail, Phone, User } from 'lucide-react';
import AuthLayout, { authStyles as styles } from '@/app/components/auth/AuthLayout';
import { api, errorMessage } from '@/app/lib/client/api';
import { passwordProblem } from '@/app/lib/validation';

function RegisterForm() {
  const nextParam = useSearchParams().get('next');
  const next = nextParam && nextParam.startsWith('/') && !nextParam.startsWith('//') ? nextParam : '/dashboard';
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirm: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const problem = passwordProblem(form.password);
    if (problem) return setError(problem);
    if (form.password !== form.confirm) return setError('Şifreler eşleşmiyor.');
    setLoading(true);
    setError('');
    try {
      await api.post('/api/auth/register', { name: form.name, email: form.email, phone: form.phone, password: form.password });
      window.location.href = next;
    } catch (err) {
      setError(errorMessage(err));
      setLoading(false);
    }
  };

  return (
    <>
      <h2>Hesap oluştur</h2>
      <p className={styles.subtitle}>Bir dakikada başlayın, ekibinizi davet edin.</p>

      <form onSubmit={submit} className={styles.form}>
        <div className={styles.field}>
          <label htmlFor="name">Ad soyad</label>
          <div className={styles.inputWrap}>
            <User size={18} />
            <input id="name" className="input" placeholder="Adınız Soyadınız" autoComplete="name" value={form.name} onChange={set('name')} required maxLength={100} />
          </div>
        </div>
        <div className={styles.field}>
          <label htmlFor="email">E-posta</label>
          <div className={styles.inputWrap}>
            <Mail size={18} />
            <input id="email" type="email" className="input" placeholder="ornek@email.com" autoComplete="email" value={form.email} onChange={set('email')} required />
          </div>
        </div>
        <div className={styles.field}>
          <label htmlFor="phone">Telefon (isteğe bağlı)</label>
          <div className={styles.inputWrap}>
            <Phone size={18} />
            <input id="phone" type="tel" className="input" placeholder="05xx xxx xx xx" autoComplete="tel" value={form.phone} onChange={set('phone')} maxLength={30} />
          </div>
        </div>
        <div className={styles.field}>
          <label htmlFor="password">Şifre</label>
          <div className={styles.inputWrap}>
            <Lock size={18} />
            <input id="password" type="password" className="input" placeholder="••••••••" autoComplete="new-password" value={form.password} onChange={set('password')} required />
          </div>
          <span className={styles.hint}>En az 8 karakter; büyük harf, küçük harf ve rakam içermeli.</span>
        </div>
        <div className={styles.field}>
          <label htmlFor="confirm">Şifre (tekrar)</label>
          <div className={styles.inputWrap}>
            <Lock size={18} />
            <input id="confirm" type="password" className="input" placeholder="••••••••" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} required />
          </div>
        </div>
        {error && <div className={styles.error}>{error}</div>}
        <button type="submit" className={`btn btn-primary ${styles.submit}`} disabled={loading}>
          {loading ? <span className={styles.spinner} /> : <>Kayıt ol <ArrowRight size={18} /></>}
        </button>
      </form>

      <p className={styles.switch}>
        Zaten hesabın var mı? <Link href="/login">Giriş yap</Link>
      </p>
    </>
  );
}

export default function RegisterPage() {
  return (
    <AuthLayout>
      <Suspense>
        <RegisterForm />
      </Suspense>
    </AuthLayout>
  );
}
