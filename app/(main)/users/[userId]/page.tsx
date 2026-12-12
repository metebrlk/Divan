'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Calendar, Mail, MessageSquare, Users } from 'lucide-react';
import TopBar from '@/app/components/layout/TopBar/TopBar';
import Avatar from '@/app/components/ui/Avatar';
import { api, errorMessage } from '@/app/lib/client/api';
import { useCurrentUser } from '@/app/lib/client/user';
import { formatDate } from '@/app/lib/client/format';

interface Profile {
  user: { id: number; name: string; email: string; bio: string | null; created_at: string };
  mutualTeams: { id: number; name: string; role: string }[];
}

export default function UserProfilePage() {
  const { userId } = useParams<{ userId: string }>();
  const { user: me } = useCurrentUser();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.get<Profile>(`/api/users/${userId}`).then(setProfile).catch((err) => setError(errorMessage(err)));
  }, [userId]);

  return (
    <>
      <TopBar breadcrumb="Kişiler" title={profile?.user.name ?? 'Profil'} />
      <div className="page-container" style={{ maxWidth: 720 }}>
        {error && (
          <div className="empty-state">
            <div className="empty-state-title">{error}</div>
          </div>
        )}
        {!error && !profile && <p className="text-secondary">Yükleniyor…</p>}
        {profile && (
          <div className="card" style={{ padding: 24 }}>
            <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
              <Avatar user={profile.user} size={72} />
              <div style={{ flex: 1, minWidth: 200 }}>
                <h2 style={{ fontSize: '1.375rem' }}>{profile.user.name}</h2>
                <div className="text-sm text-secondary" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 4 }}>
                  <span style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}><Mail size={14} /> {profile.user.email}</span>
                  <span style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}><Calendar size={14} /> {formatDate(profile.user.created_at)} tarihinden beri</span>
                </div>
              </div>
              {me && me.id !== profile.user.id && (
                <Link href={`/messages?userId=${profile.user.id}`} className="btn btn-primary">
                  <MessageSquare size={16} /> Mesaj gönder
                </Link>
              )}
            </div>
            {profile.user.bio && <p className="text-secondary" style={{ marginTop: 20, whiteSpace: 'pre-wrap' }}>{profile.user.bio}</p>}
            <h3 style={{ fontSize: '0.9375rem', margin: '24px 0 10px', display: 'flex', gap: 8, alignItems: 'center' }}>
              <Users size={16} /> Ortak ekipler
            </h3>
            {profile.mutualTeams.length === 0 ? (
              <p className="text-sm text-tertiary">Ortak ekip yok.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {profile.mutualTeams.map((t) => (
                  <Link key={t.id} href={`/teams/${t.id}`} className="card" style={{ padding: '10px 14px', display: 'flex', justifyContent: 'space-between' }}>
                    <span>{t.name}</span>
                    <span className="badge">{t.role}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}
