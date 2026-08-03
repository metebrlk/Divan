'use client';

import { useState } from 'react';
import { User, Bell, Palette, Shield, Camera } from 'lucide-react';
import TopBar from '@/app/components/layout/TopBar/TopBar';
import { currentUser } from '@/app/lib/mockData';
import styles from './settings.module.css';

export default function SettingsPage() {
  const [activeSection, setActiveSection] = useState('profile');
  const [name, setName] = useState(currentUser.name);
  const [email, setEmail] = useState(currentUser.email);
  const [theme, setTheme] = useState('dark');

  const sections = [
    { key: 'profile', label: 'Profil', icon: User },
    { key: 'notifications', label: 'Bildirimler', icon: Bell },
    { key: 'theme', label: 'Tema', icon: Palette },
    { key: 'security', label: 'Güvenlik', icon: Shield },
  ];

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
                <div className={styles.avatarLarge} style={{ background: currentUser.color }}>
                  {currentUser.initials}
                  <div className={styles.avatarOverlay}>
                    <Camera size={20} />
                  </div>
                </div>
                <div>
                  <h3>{currentUser.name}</h3>
                  <p className="text-secondary text-sm">{currentUser.email}</p>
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
                />
              </div>

              <div className={styles.formActions}>
                <button className="btn btn-primary">Değişiklikleri Kaydet</button>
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
                  { key: 'system', label: 'Sistem', desc: 'İşletim sistemi ayarını takip et', emoji: '💻' },
                ].map(t => (
                  <button
                    key={t.key}
                    className={`${styles.themeCard} ${theme === t.key ? styles.themeActive : ''}`}
                    onClick={() => setTheme(t.key)}
                  >
                    <span className={styles.themeEmoji}>{t.emoji}</span>
                    <strong>{t.label}</strong>
                    <span className={styles.themeDesc}>{t.desc}</span>
                  </button>
                ))}
              </div>

              <div className={styles.accentSection}>
                <h3>Accent Renk</h3>
                <div className={styles.accentColors}>
                  {['#6366f1', '#ec4899', '#14b8a6', '#f59e0b', '#3b82f6', '#8b5cf6', '#ef4444', '#10b981'].map(color => (
                    <button
                      key={color}
                      className={`${styles.accentColor} ${color === '#6366f1' ? styles.accentActive : ''}`}
                      style={{ background: color }}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeSection === 'notifications' && (
            <div className={styles.section}>
              <h2>Bildirim Tercihleri</h2>
              <p className="text-secondary text-sm">Hangi bildirimleri almak istediğinizi seçin.</p>

              <div className={styles.notifOptions}>
                {[
                  { label: 'Görev atamaları', desc: 'Bir görev size atandığında bildirim alın' },
                  { label: 'Yorumlar', desc: 'Görevlerinize yorum yapıldığında bildirim alın' },
                  { label: 'Ekip davetleri', desc: 'Bir ekibe davet edildiğinizde bildirim alın' },
                  { label: 'Etiketlemeler', desc: 'Bir yorumda etiketlendiğinizde bildirim alın' },
                  { label: 'E-posta bildirimleri', desc: 'Önemli güncellemeler için e-posta alın' },
                ].map((opt, i) => (
                  <div key={i} className={styles.notifOption}>
                    <div>
                      <strong>{opt.label}</strong>
                      <p className="text-secondary text-sm">{opt.desc}</p>
                    </div>
                    <div
                      className={`toggle ${i < 4 ? 'active' : ''}`}
                      onClick={e => (e.target as HTMLElement).classList.toggle('active')}
                    />
                  </div>
                ))}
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
                    <input type="password" className="input" placeholder="••••••••" />
                  </div>
                  <div className="input-group">
                    <label className="input-label">Yeni Şifre</label>
                    <input type="password" className="input" placeholder="••••••••" />
                  </div>
                </div>
                <button className="btn btn-primary" style={{ marginTop: '16px' }}>Şifreyi Güncelle</button>
              </div>

              <div className={styles.dangerZone}>
                <h3>Tehlikeli Alan</h3>
                <p className="text-secondary text-sm">Bu işlem geri alınamaz.</p>
                <button className="btn btn-danger" style={{ marginTop: '12px' }}>Hesabımı Sil</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
