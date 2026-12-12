'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { CheckCircle2, Loader2, Users, XCircle } from 'lucide-react';
import AuthLayout, { authStyles as styles } from '@/app/components/auth/AuthLayout';
import { api, errorMessage } from '@/app/lib/client/api';

interface Preview {
  valid: boolean;
  team: { id: number; name: string };
  project: { id: number; name: string } | null;
  role: string;
  inviter: string;
}

export default function InvitePage() {
  const { token } = useParams<{ token: string }>();
  const router = useRouter();
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState('');
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    api.get<Preview>(`/api/invitations/${token}`).then(setPreview).catch((e) => setError(errorMessage(e)));
  }, [token]);

  const accept = async () => {
    setJoining(true);
    try {
      const res = await api.post<{ teamId: number; projectId: number | null }>(`/api/invitations/${token}/accept`);
      router.push(res.projectId ? `/projects/${res.projectId}` : `/teams/${res.teamId}`);
    } catch (e) {
      setError(errorMessage(e));
      setJoining(false);
    }
  };

  return (
    <AuthLayout>
      {!preview && !error && (
        <p className={styles.subtitle}>
          <Loader2 size={18} className="spin" /> Davet yükleniyor...
        </p>
      )}

      {preview && (
        <>
          <h2>
            <Users size={22} style={{ verticalAlign: '-3px', marginRight: 8 }} />
            {preview.team.name}
          </h2>
          <p className={styles.subtitle}>
            {preview.inviter}, sizi <strong>{preview.team.name}</strong> ekibine
            {preview.project && <> ve <strong>{preview.project.name}</strong> projesine</>} <strong>{preview.role}</strong> rolüyle davet etti.
          </p>
          {preview.valid ? (
            <button className={`btn btn-primary ${styles.submit}`} style={{ width: '100%' }} onClick={accept} disabled={joining}>
              {joining ? <span className={styles.spinner} /> : <CheckCircle2 size={18} />} Daveti kabul et
            </button>
          ) : (
            <div className={styles.error}>Bu davet bağlantısının süresi dolmuş ya da kullanım sınırına ulaşılmış.</div>
          )}
        </>
      )}

      {error && (
        <div className={styles.error} style={{ marginTop: 16 }}>
          <XCircle size={16} style={{ verticalAlign: '-3px', marginRight: 6 }} />
          {error}
        </div>
      )}

      <p className={styles.switch}>
        <Link href="/dashboard">Ana sayfaya dön</Link>
      </p>
    </AuthLayout>
  );
}
