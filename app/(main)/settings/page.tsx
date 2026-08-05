'use client';

import { useState, useEffect } from 'react';
import { User, Bell, Palette, Shield, Camera, Bot } from 'lucide-react';
import TopBar from '@/app/components/layout/TopBar/TopBar';
import styles from './settings.module.css';

export default function SettingsPage() {
  const [activeSection, setActiveSection] = useState('profile');
  const [user, setUser] = useState<any>(null);
  
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [bio, setBio] = useState('');
  
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [theme, setTheme] = useState('dark');
  const [fontSize, setFontSize] = useState('16px');
  const [isSaving, setIsSaving] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [hasApiKey, setHasApiKey] = useState(false);
  const [maskedKey, setMaskedKey] = useState('');

  useEffect(() => {
    // Load current user from localStorage to get ID
    const stored = localStorage.getItem('currentUser');
    if (stored) {
      const parsed = JSON.parse(stored);
      fetchUserData(parsed.id);
      fetchApiKey(parsed.id);
    }
    
    // Load theme preferences
    const storedTheme = localStorage.getItem('app_theme') || 'dark';
    const storedFontSize = localStorage.getItem('app_fontsize') || '16px';
    setTheme(storedTheme);
    setFontSize(storedFontSize);
    document.documentElement.style.fontSize = storedFontSize;
  }, []);

  const fetchUserData = async (userId: number) => {
    try {
      const res = await fetch(`/api/user/profile?userId=${userId}`);
      if (res.ok) {
        const data = await res.json();
        setUser(data);
        setName(data.name || '');
        setEmail(data.email || '');
        setBio(data.bio || '');
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchApiKey = async (userId: number) => {
    try {
      const res = await fetch(`/api/users/${userId}/api-key`);
      if (res.ok) {
        const data = await res.json();
        setHasApiKey(data.hasKey);
        setMaskedKey(data.maskedKey || '');
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleSaveApiKey = async () => {
    if (!user) return;
    setIsSaving(true);
    try {
      const res = await fetch(`/api/users/${user.id}/api-key`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey })
      });
      if (res.ok) {
        alert('API Anahtarı başarıyla güncellendi.');
        setApiKey('');
        fetchApiKey(user.id);
      } else {
        const data = await res.json();
        alert(data.error || 'Hata oluştu');
      }
    } catch (e) {
      console.error(e);
      alert('Sunucu hatası');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveProfile = async () => {
    if (!user) return;
    setIsSaving(true);
    try {
      const res = await fetch('/api/user/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          name,
          email,
          bio
        })
      });
      const data = await res.json();
      if (res.ok) {
        alert('Profil başarıyla güncellendi.');
        // Update local storage so top right avatar updates if needed
        const stored = JSON.parse(localStorage.getItem('currentUser') || '{}');
        stored.name = data.user.name;
        stored.email = data.user.email;
        localStorage.setItem('currentUser', JSON.stringify(stored));
        window.dispatchEvent(new Event('storage'));
      } else {
        alert(data.error || 'Hata oluştu');
      }
    } catch (e) {
      console.error(e);
      alert('Sunucu hatası');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSavePassword = async () => {
    if (!user || !currentPassword || !newPassword) return;
    setIsSaving(true);
    try {
      const res = await fetch('/api/user/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          currentPassword,
          newPassword
        })
      });
      const data = await res.json();
      if (res.ok) {
        alert('Şifreniz başarıyla güncellendi.');
        setCurrentPassword('');
        setNewPassword('');
      } else {
        alert(data.error || 'Hata oluştu');
      }
    } catch (e) {
      console.error(e);
      alert('Sunucu hatası');
    } finally {
      setIsSaving(false);
    }
  };

  const handleThemeChange = (newTheme: string) => {
    setTheme(newTheme);
    localStorage.setItem('app_theme', newTheme);
    document.documentElement.setAttribute('data-theme', newTheme);
  };

  const handleFontSizeChange = (size: string) => {
    setFontSize(size);
    localStorage.setItem('app_fontsize', size);
    document.documentElement.style.fontSize = size;
  };

  const sections = [
    { key: 'profile', label: 'Profil', icon: User },
    { key: 'theme', label: 'Tema', icon: Palette },
    { key: 'security', label: 'Güvenlik', icon: Shield },
    { key: 'ai', label: 'Yapay Zeka', icon: Bot },
  ];

  const getInitials = (n: string) => n ? n.substring(0, 2).toUpperCase() : 'U';

  return (
    <>
      <TopBar title="Ayarlar" />
      <div className={styles.content}>
        <div className={styles.sidebar}>
          {sections.map(section => {
            const Icon = section.icon;
            return (
              <button
                key={section.key}
                className={`${styles.sidebarItem} ${activeSection === section.key ? styles.sidebarActive : ''}`}
                onClick={() => setActiveSection(section.key)}
              >
                <Icon size={18} />
                {section.label}
              </button>
            );
          })}
        </div>

        <div className={styles.main}>
          {activeSection === 'profile' && (
            <div className={styles.section}>
              <h2>Profil Ayarları</h2>
              <p className="text-secondary text-sm">Kişisel bilgilerinizi güncelleyin.</p>

              <div className={styles.avatarSection}>
                <div className={styles.avatarLarge} style={{ background: '#6366f1' }}>
                  {getInitials(name)}
                  <div className={styles.avatarOverlay}>
                    <Camera size={20} />
                  </div>
                </div>
                <div>
                  <h3>{name || 'Yükleniyor...'}</h3>
                  <p className="text-secondary text-sm">{email}</p>
                </div>
              </div>

              <div className={styles.formGrid}>
                <div className="input-group">
                  <label className="input-label">Ad Soyad</label>
                  <input
                    type="text"
                    className="input"
                    value={name}
                    onChange={e => setName(e.target.value)}
                  />
                </div>
                <div className="input-group">
                  <label className="input-label">E-posta</label>
                  <input
                    type="email"
                    className="input"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                  />
                </div>
              </div>

              <div className="input-group">
                <label className="input-label">Bio</label>
                <textarea
                  className="input textarea"
                  placeholder="Kendinizi kısaca tanıtın..."
                  rows={3}
                  value={bio}
                  onChange={e => setBio(e.target.value)}
                />
              </div>

              <div className={styles.formActions}>
                <button className="btn btn-primary" onClick={handleSaveProfile} disabled={isSaving}>
                  {isSaving ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}
                </button>
              </div>
            </div>
          )}

          {activeSection === 'theme' && (
            <div className={styles.section}>
              <h2>Tema Ayarları</h2>
              <p className="text-secondary text-sm">Arayüz görünümünü kişiselleştirin.</p>

              <div className={styles.themeOptions}>
                {[
                  { key: 'dark', label: 'Koyu Tema', desc: 'Göz yormayan karanlık arayüz', emoji: '🌙' },
                  { key: 'light', label: 'Açık Tema', desc: 'Klasik aydınlık arayüz', emoji: '☀️' },
                ].map(t => (
                  <button
                    key={t.key}
                    className={`${styles.themeCard} ${theme === t.key ? styles.themeActive : ''}`}
                    onClick={() => handleThemeChange(t.key)}
                  >
                    <span className={styles.themeEmoji}>{t.emoji}</span>
                    <strong>{t.label}</strong>
                    <span className={styles.themeDesc}>{t.desc}</span>
                  </button>
                ))}
              </div>

              <div className={styles.accentSection} style={{ marginTop: '24px' }}>
                <h3>Yazı Boyutu</h3>
                <div style={{ display: 'flex', gap: '12px', marginTop: '12px' }}>
                  {[
                    { key: '14px', label: 'Küçük' },
                    { key: '16px', label: 'Orta' },
                    { key: '18px', label: 'Büyük' },
                  ].map(fs => (
                    <button
                      key={fs.key}
                      className="btn btn-secondary"
                      style={{ 
                        border: fontSize === fs.key ? '2px solid var(--accent-primary)' : '1px solid var(--border-default)',
                        padding: '8px 16px'
                      }}
                      onClick={() => handleFontSizeChange(fs.key)}
                    >
                      {fs.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeSection === 'security' && (
            <div className={styles.section}>
              <h2>Güvenlik</h2>
              <p className="text-secondary text-sm">Hesap güvenlik ayarlarınız.</p>

              <div className={styles.securitySection}>
                <h3>Şifre Değiştir</h3>
                <div className={styles.formGrid}>
                  <div className="input-group">
                    <label className="input-label">Mevcut Şifre</label>
                    <input type="password" className="input" placeholder="••••••••" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} />
                  </div>
                  <div className="input-group">
                    <label className="input-label">Yeni Şifre</label>
                    <input type="password" className="input" placeholder="••••••••" value={newPassword} onChange={e => setNewPassword(e.target.value)} />
                  </div>
                </div>
                <button className="btn btn-primary" style={{ marginTop: '16px' }} onClick={handleSavePassword} disabled={isSaving || !currentPassword || !newPassword}>
                  {isSaving ? 'Güncelleniyor...' : 'Şifreyi Güncelle'}
                </button>
              </div>
            </div>
          )}

          {activeSection === 'ai' && (
            <div className={styles.section}>
              <h2>Yapay Zeka (AI) Ayarları</h2>
              <p className="text-secondary text-sm">
                Kendi Google Gemini API anahtarınızı (BYOK) girerek projenizdeki AI özelliklerini aktif edin.
              </p>

              <div className={styles.securitySection} style={{ marginTop: '24px' }}>
                <h3>Gemini API Anahtarı</h3>
                
                {hasApiKey && (
                  <div style={{ marginBottom: '16px', padding: '12px', background: 'rgba(16, 185, 129, 0.1)', borderRadius: '8px', border: '1px solid rgba(16, 185, 129, 0.2)' }}>
                    <p style={{ margin: 0, color: 'var(--text-primary)', fontSize: '0.875rem' }}>
                      <span style={{ color: '#10b981', marginRight: '8px' }}>✓</span>
                      Mevcut API Anahtarı: <strong>{maskedKey}</strong>
                    </p>
                  </div>
                )}

                <div className="input-group">
                  <label className="input-label">Yeni API Anahtarı Girin</label>
                  <input 
                    type="password" 
                    className="input" 
                    placeholder="AIzaSy..." 
                    value={apiKey} 
                    onChange={e => setApiKey(e.target.value)} 
                  />
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)', marginTop: '8px' }}>
                    * Güvenliğiniz için anahtarınız veritabanında saklanacak ve arayüzde maskelenmiş şekilde gösterilecektir. Google AI Studio üzerinden ücretsiz anahtar alabilirsiniz.
                  </p>
                </div>
                
                <button 
                  className="btn btn-primary" 
                  style={{ marginTop: '16px' }} 
                  onClick={handleSaveApiKey} 
                  disabled={isSaving || !apiKey}
                >
                  {isSaving ? 'Kaydediliyor...' : 'Anahtarı Kaydet / Güncelle'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
