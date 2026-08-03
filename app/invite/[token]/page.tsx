'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { CheckCircle, XCircle, Loader2 } from 'lucide-react';
import Link from 'next/link';

export default function InviteAcceptPage() {
  const params = useParams();
  const router = useRouter();
  const token = params.token as string;

  const [status, setStatus] = useState<'loading' | 'success' | 'error' | 'idle'>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [currentUser, setCurrentUser] = useState<any>(null);

  useEffect(() => {
    const userStr = localStorage.getItem('currentUser');
    if (userStr) {
      setCurrentUser(JSON.parse(userStr));
    }
  }, []);

  const handleAccept = async () => {
    if (!currentUser) {
      router.push('/login');
      return;
    }

    setStatus('loading');
    try {
      const res = await fetch(`/api/invitations/${token}/accept`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: currentUser.id })
      });

      const data = await res.json();

      if (res.ok) {
        setStatus('success');
        setTimeout(() => {
          if (data.projectId) {
            router.push(`/projects/${data.projectId}`);
          } else {
            router.push(`/teams/${data.teamId}`);
          }
        }, 2000);
      } else {
        setStatus('error');
        setErrorMessage(data.error || 'Bir hata oluştu.');
      }
    } catch (e) {
      setStatus('error');
      setErrorMessage('Bağlantı hatası.');
    }
  };

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: '#0f172a' }}>
      <div style={{ background: '#1e293b', padding: '40px', borderRadius: '16px', maxWidth: '400px', width: '100%', textAlign: 'center', boxShadow: '0 10px 25px rgba(0,0,0,0.5)' }}>
        
        {status === 'idle' && (
          <>
            <h2 style={{ color: 'white', marginBottom: '16px' }}>Ekip / Proje Daveti</h2>
            <p style={{ color: '#94a3b8', marginBottom: '24px', lineHeight: '1.5' }}>
              Size gönderilen bir daveti kabul etmek üzeresiniz.
            </p>
            
            {!currentUser ? (
              <div style={{ padding: '16px', background: 'rgba(239, 68, 68, 0.1)', borderRadius: '8px', color: '#ef4444', marginBottom: '24px' }}>
                Daveti kabul etmek için lütfen önce sisteme giriş yapın.
              </div>
            ) : (
              <div style={{ padding: '16px', background: 'rgba(99, 102, 241, 0.1)', borderRadius: '8px', color: '#818cf8', marginBottom: '24px' }}>
                Şu an <strong>{currentUser.email}</strong> olarak giriş yaptınız.
              </div>
            )}

            <button 
              onClick={handleAccept} 
              disabled={!currentUser}
              style={{
                background: currentUser ? '#6366f1' : '#475569',
                color: 'white',
                border: 'none',
                padding: '12px 24px',
                borderRadius: '8px',
                fontSize: '16px',
                fontWeight: 'bold',
                cursor: currentUser ? 'pointer' : 'not-allowed',
                width: '100%',
                transition: 'all 0.2s'
              }}
            >
              Daveti Kabul Et
            </button>
            
            {!currentUser && (
              <Link href="/login" style={{ display: 'block', marginTop: '16px', color: '#818cf8', textDecoration: 'none' }}>
                Giriş sayfasına git
              </Link>
            )}
          </>
        )}

        {status === 'loading' && (
          <div style={{ color: '#818cf8', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <Loader2 className="animate-spin" size={48} style={{ marginBottom: '16px' }} />
            <h3>İşleniyor...</h3>
          </div>
        )}

        {status === 'success' && (
          <div style={{ color: '#10b981', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <CheckCircle size={48} style={{ marginBottom: '16px' }} />
            <h3 style={{ color: 'white', marginBottom: '8px' }}>Başarılı!</h3>
            <p style={{ color: '#94a3b8' }}>Daveti kabul ettiniz. Yönlendiriliyorsunuz...</p>
          </div>
        )}

        {status === 'error' && (
          <div style={{ color: '#ef4444', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <XCircle size={48} style={{ marginBottom: '16px' }} />
            <h3 style={{ color: 'white', marginBottom: '8px' }}>Davet Kabul Edilemedi</h3>
            <p style={{ color: '#94a3b8', marginBottom: '24px' }}>{errorMessage}</p>
            <button 
              onClick={() => router.push('/dashboard')}
              style={{
                background: '#334155', color: 'white', border: 'none', padding: '10px 20px', borderRadius: '6px', cursor: 'pointer'
              }}
            >
              Ana Sayfaya Dön
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
