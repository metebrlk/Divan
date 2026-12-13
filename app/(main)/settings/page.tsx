'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { KeyRound, LogOut, Palette, Shield, Sparkles, User } from 'lucide-react';
import TopBar from '@/app/components/layout/TopBar/TopBar';
import PageHero from '@/app/components/ui/PageHero';
import Avatar from '@/app/components/ui/Avatar';
import { api, errorMessage } from '@/app/lib/client/api';
import { logout, useCurrentUser } from '@/app/lib/client/user';
import { passwordProblem } from '@/app/lib/validation';
import styles from './settings.module.css';

type Section = 'profile' | 'security' | 'appearance' | 'ai';

const SECTIONS: { key: Section; label: string; icon: React.ReactNode }[] = [
  { key: 'profile', label: 'Profil', icon: <User size={16} /> },
  { key: 'security', label: 'Güvenlik', icon: <Shield size={16} /> },
  { key: 'appearance', label: 'Görünüm', icon: <Palette size={16} /> },
  { key: 'ai', label: 'Yapay zekâ', icon: <Sparkles size={16} /> },
];

export default function SettingsPage() {
  const { user } = useCurrentUser();
  const [section, setSection] = useState<Section>('profile');

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get('s');
    if (q && SECTIONS.some((x) => x.key === q)) setSection(q as Section);
  }, []);

  const choose = (key: Section) => {
    setSection(key);
    window.history.replaceState(null, '', key === 'profile' ? '/settings' : `/settings?s=${key}`);
  };

  return (
    <>
      <TopBar title="Ayarlar" />
      <PageHero
        overlap
        above={<span className={styles.heroAvatar}><Avatar user={user} size={88} /></span>}
        title={user?.name ?? 'Hesabın'}
        subtitle={user ? `${user.is_demo ? 'Demo hesabı' : user.email}, ${user.teams.length} ekibin üyesi` : ' '}
      />
      <div className="page-container" style={{ maxWidth: 760 }}>
        <nav className={styles.tabs} aria-label="Ayar bölümleri">
          {SECTIONS.map((x) => (
            <button key={x.key} className={section === x.key ? styles.active : ''} aria-current={section === x.key ? 'page' : undefined} onClick={() => choose(x.key)}>
              {x.icon} <span>{x.label}</span>
            </button>
          ))}
        </nav>
        {section === 'profile' && <ProfileSection />}
        {section === 'security' && <SecuritySection />}
        {section === 'appearance' && <AppearanceSection />}
        {section === 'ai' && <AiSection />}
        <div className={styles.signOut}>
          <button className="btn btn-ghost" onClick={logout}>
            <LogOut size={16} /> Bu cihazda çıkış yap
          </button>
        </div>
      </div>
    </>
  );
}

function ProfileSection() {
  const { user, refresh } = useCurrentUser();
  const [form, setForm] = useState({ name: '', email: '', phone: '', bio: '' });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user) setForm({ name: user.name, email: user.email, phone: user.phone ?? '', bio: user.bio ?? '' });
  }, [user]);

  if (!user) return <div className={styles.card}>Yükleniyor…</div>;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.put('/api/user/profile', form);
      await refresh();
      toast.success('Profil kaydedildi');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className={styles.card} onSubmit={save}>
      <h2>Profil</h2>
      <p>Ekip arkadaşların adını ve kısa tanıtımını görür.</p>
      {user.is_demo && <div className="demo-banner" style={{ marginBottom: 16 }}>Demo hesabında e-posta ve şifre değiştirilemez; veriler her gece sıfırlanır.</div>}
      <div className="form-row">
        <div className="input-group">
          <label className="input-label" htmlFor="s-name">Ad soyad</label>
          <input id="s-name" className="input" required maxLength={100} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </div>
        <div className="input-group">
          <label className="input-label" htmlFor="s-email">E-posta</label>
          <input id="s-email" type="email" className="input" required disabled={user.is_demo} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </div>
      </div>
      <div className="input-group">
        <label className="input-label" htmlFor="s-phone">Telefon</label>
        <input id="s-phone" className="input" maxLength={30} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
      </div>
      <div className="input-group">
        <label className="input-label" htmlFor="s-bio">Hakkımda</label>
        <textarea id="s-bio" className="input textarea" maxLength={500} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
      </div>
      <div className={styles.actions}>
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Kaydediliyor…' : 'Kaydet'}</button>
      </div>
    </form>
  );
}

function SecuritySection() {
  const { user } = useCurrentUser();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const problem = passwordProblem(next);
    if (problem) return void toast.error(problem);
    if (next !== repeat) return void toast.error('Yeni şifreler eşleşmiyor.');
    setBusy(true);
    try {
      await api.put('/api/user/profile', { currentPassword: current, newPassword: next });
      setCurrent('');
      setNext('');
      setRepeat('');
      toast.success('Şifre değiştirildi');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className={styles.card} onSubmit={save}>
      <h2>Güvenlik</h2>
      <p>Şifre en az 8 karakter olmalı; büyük harf, küçük harf ve rakam içermeli.</p>
      {user?.is_demo ? (
        <div className="demo-banner">Demo hesabının şifresi değiştirilemez.</div>
      ) : (
        <>
          <div className="input-group">
            <label className="input-label" htmlFor="pw-current">Mevcut şifre</label>
            <input id="pw-current" type="password" className="input" required autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
          </div>
          <div className="form-row">
            <div className="input-group">
              <label className="input-label" htmlFor="pw-new">Yeni şifre</label>
              <input id="pw-new" type="password" className="input" required autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
            </div>
            <div className="input-group">
              <label className="input-label" htmlFor="pw-repeat">Yeni şifre (tekrar)</label>
              <input id="pw-repeat" type="password" className="input" required autoComplete="new-password" value={repeat} onChange={(e) => setRepeat(e.target.value)} />
            </div>
          </div>
          <div className={styles.actions}>
            <button className="btn btn-primary" disabled={busy}>Şifreyi değiştir</button>
          </div>
        </>
      )}
    </form>
  );
}

function AppearanceSection() {
  const [theme, setTheme] = useState('light');
  const [fontSize, setFontSize] = useState('16px');

  useEffect(() => {
    setTheme(localStorage.getItem('app_theme') || 'light');
    setFontSize(localStorage.getItem('app_fontsize') || '16px');
  }, []);

  const applyTheme = (value: string) => {
    setTheme(value);
    localStorage.setItem('app_theme', value);
    document.documentElement.setAttribute('data-theme', value);
  };

  const applyFont = (value: string) => {
    setFontSize(value);
    localStorage.setItem('app_fontsize', value);
    document.documentElement.style.setProperty('font-size', value);
  };

  return (
    <div className={styles.card}>
      <h2>Görünüm</h2>
      <p>Bu ayarlar yalnızca bu cihazda saklanır.</p>
      <div className={styles.options}>
        {[
          { key: 'light', label: 'Açık', desc: 'Varsayılan' },
          { key: 'dark', label: 'Koyu', desc: 'Loş ortamlar için' },
        ].map((t) => (
          <button key={t.key} className={`${styles.option} ${theme === t.key ? styles.optionActive : ''}`} onClick={() => applyTheme(t.key)}>
            <strong>{t.label}</strong>
            <span>{t.desc}</span>
          </button>
        ))}
      </div>
      <h3 className={styles.subheading}>Yazı boyutu</h3>
      <div className={styles.options}>
        {[
          { key: '14px', label: 'Küçük' },
          { key: '16px', label: 'Orta' },
          { key: '18px', label: 'Büyük' },
        ].map((f) => (
          <button key={f.key} className={`${styles.option} ${fontSize === f.key ? styles.optionActive : ''}`} onClick={() => applyFont(f.key)}>
            <strong style={{ fontSize: f.key }}>{f.label}</strong>
          </button>
        ))}
      </div>
    </div>
  );
}

function AiSection() {
  const { user } = useCurrentUser();
  const [status, setStatus] = useState<{ hasKey: boolean; maskedKey: string } | null>(null);
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get<{ hasKey: boolean; maskedKey: string }>('/api/user/api-key').then(setStatus).catch(() => setStatus({ hasKey: false, maskedKey: '' }));
  }, []);

  const save = async (value: string | null) => {
    setBusy(true);
    try {
      await api.post('/api/user/api-key', { apiKey: value });
      setStatus(await api.get('/api/user/api-key'));
      setKey('');
      toast.success(value ? 'Anahtar kaydedildi' : 'Anahtar silindi');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={styles.card}>
      <h2>Yapay zekâ</h2>
      <p>
        Proje sağlık raporu ve toplantıdan görev çıkarma, Google Gemini ile çalışır. Ücretsiz bir anahtarı{' '}
        <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer" className="text-accent">Google AI Studio</a>
        {' '}üzerinden alabilirsiniz. Anahtar sunucuda şifrelenmiş saklanır ve yalnızca sizin isteklerinizde kullanılır.
      </p>
      {user?.is_demo ? (
        <div className="demo-banner">Demo hesabına anahtar eklenemez. Yapay zekâ özelliklerini denemek için kendi hesabınızı açıp anahtarınızı ekleyin.</div>
      ) : (
        <>
          {status?.hasKey && (
            <div className={styles.keyBox}>
              <span><KeyRound size={14} /> {status.maskedKey}</span>
              <button className="btn btn-ghost btn-sm text-danger" onClick={() => save(null)} disabled={busy}>Sil</button>
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              save(key.trim());
            }}
            style={{ display: 'flex', gap: 8 }}
          >
            <input className="input" type="password" autoComplete="off" placeholder={status?.hasKey ? 'Yeni anahtar ile değiştir' : 'Gemini API anahtarı'} value={key} onChange={(e) => setKey(e.target.value)} />
            <button className="btn btn-primary" disabled={busy || key.trim().length < 20}>Kaydet</button>
          </form>
        </>
      )}
    </div>
  );
}
