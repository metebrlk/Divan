'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import TopBar from '@/app/components/layout/TopBar/TopBar';
import { Users, Mail, Calendar, MessageCircle, Shield } from 'lucide-react';
import styles from './user-profile.module.css';

export default function UserProfilePage() {
  const params = useParams();
  const router = useRouter();
  const targetUserId = params.userId as string;

  const [currentUser, setCurrentUser] = useState<any>(null);
  const [profileUser, setProfileUser] = useState<any>(null);
  const [mutualTeams, setMutualTeams] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const u = localStorage.getItem('currentUser');
    if (u) {
      setCurrentUser(JSON.parse(u));
    }
  }, []);

  useEffect(() => {
    if (!currentUser) return;

    const fetchUserProfile = async () => {
      try {
        const res = await fetch(`/api/users/${targetUserId}?currentUserId=${currentUser.id}`);
        if (res.ok) {
          const data = await res.json();
          setProfileUser(data.user);
          setMutualTeams(data.mutualTeams || []);
        } else {
          const errData = await res.json();
          setError(errData.error || 'Kullanıcı profili yüklenemedi.');
        }
      } catch (err) {
        console.error(err);
        setError('Sunucu bağlantı hatası.');
      } finally {
        setIsLoading(false);
      }
    };

    fetchUserProfile();
  }, [targetUserId, currentUser]);

  const handleSendMessage = async () => {
    if (!currentUser || !profileUser) return;
    try {
      // Initiate a conversation and redirect to messages
      const res = await fetch('/api/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentUserId: currentUser.id,
          targetUserId: profileUser.id
        })
      });
      
      if (res.ok) {
        router.push('/messages');
      } else {
        alert('Mesajlaşma başlatılamadı.');
      }
    } catch (e) {
      console.error(e);
      alert('Sistem hatası.');
    }
  };

  if (isLoading) {
    return (
      <>
        <TopBar breadcrumb="Kullanıcı Profili" title="Yükleniyor..." />
        <div style={{ padding: '48px', textAlign: 'center', color: 'var(--text-tertiary)' }}>Yükleniyor...</div>
      </>
    );
  }

  if (error || !profileUser) {
    return (
      <>
        <TopBar breadcrumb="Kullanıcı Profili" title="Hata" />
        <div style={{ padding: '48px', textAlign: 'center', color: 'var(--accent-danger)' }}>{error || 'Kullanıcı bulunamadı.'}</div>
      </>
    );
  }

  return (
    <>
      <TopBar breadcrumb="Kullanıcı Profili" title={profileUser.name} />
      
      <div className={styles.container}>
        <div className={styles.profileHeader}>
          <div className={styles.cover}></div>
          <div className={styles.avatarContainer}>
            <div className={styles.avatarWrapper}>
              <div className={styles.avatar}>
                {profileUser.name.charAt(0).toUpperCase()}
              </div>
            </div>
            <div className={styles.userInfo}>
              <h2 className={styles.userName}>{profileUser.name}</h2>
              <p className={styles.userEmail}>{profileUser.email}</p>
              {profileUser.bio && (
                <p className={styles.userBio}>{profileUser.bio}</p>
              )}
            </div>
          </div>
          
          {currentUser.id !== profileUser.id && (
            <div className={styles.actionArea}>
              <button className="btn btn-primary" onClick={handleSendMessage} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <MessageCircle size={18} /> Mesaj Gönder
              </button>
            </div>
          )}
        </div>

        <div className={styles.content}>
          <div className={styles.mainColumn}>
            <div className={styles.card}>
              <h3 className={styles.sectionTitle}>
                <Users size={20} className={styles.sectionIcon} /> Ortak Ekipleriniz
              </h3>
              
              {mutualTeams.length > 0 ? (
                <div className={styles.teamList}>
                  {mutualTeams.map((team, idx) => (
                    <div key={idx} className={styles.teamItem}>
                      <div className={styles.teamIcon}>
                        <Shield size={24} />
                      </div>
                      <div className={styles.teamInfo}>
                        <h4 className={styles.teamName}>{team.name}</h4>
                        <p className={styles.teamRole}>Rolü: {team.role}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className={styles.emptyState}>
                  Henüz ortak bir ekibiniz bulunmuyor.
                </div>
              )}
            </div>
          </div>

          <div className={styles.sidebarColumn}>
            <div className={styles.card}>
              <h3 className={styles.sectionTitle}>İletişim Bilgileri</h3>
              <div className={styles.infoList}>
                <div className={styles.infoItem}>
                  <Mail size={18} className={styles.infoIcon} />
                  <div className={styles.infoContent}>
                    <span className={styles.infoLabel}>E-Posta</span>
                    <span className={styles.infoValue}>{profileUser.email}</span>
                  </div>
                </div>
                <div className={styles.infoItem}>
                  <Calendar size={18} className={styles.infoIcon} />
                  <div className={styles.infoContent}>
                    <span className={styles.infoLabel}>Katılma Tarihi</span>
                    <span className={styles.infoValue}>
                      {new Date(profileUser.created_at).toLocaleDateString('tr-TR', { year: 'numeric', month: 'long', day: 'numeric' })}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
