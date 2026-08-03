'use client';

import { TrendingUp } from 'lucide-react';
import TopBar from '@/app/components/layout/TopBar/TopBar';
import { useEffect, useState } from 'react';
import styles from './dashboard.module.css';

export default function DashboardPage() {
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    const u = localStorage.getItem('currentUser');
    if (u) {
      try { setUser(JSON.parse(u)); } catch(e) {}
    }
  }, []);

  if (!user) return <div style={{ padding: '2rem' }}>Yükleniyor...</div>;

  return (
    <>
      <TopBar title={`Hoş geldin, ${user.name.split(' ')[0]} 👋`} />
      <div className={styles.content}>
        <div className={styles.mainGrid}>
          <div className={styles.leftCol}>
            <div className={styles.section}>
              <div className={styles.sectionHeader}>
                <h3>Dashboard</h3>
              </div>
              <div style={{ padding: '3rem', background: '#fff', borderRadius: '12px', border: '1px solid #e2e8f0', textAlign: 'center', marginTop: '1rem' }}>
                <TrendingUp size={64} color="#6366f1" style={{ margin: '0 auto 1.5rem', opacity: 0.8 }} />
                <h4 style={{ fontSize: '1.25rem', marginBottom: '0.75rem', fontWeight: 600 }}>İstatistikler ve Aktiviteler Yakında!</h4>
                <p style={{ color: '#64748b', maxWidth: '400px', margin: '0 auto', lineHeight: 1.6 }}>Bu ekran Faz 3 ile birlikte gerçek veritabanına bağlanacak. Şimdilik "Ekipler" sekmesinden yeni ekip oluşturarak işlemlerine devam edebilirsin.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
