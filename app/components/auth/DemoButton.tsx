'use client';

import { useState } from 'react';
import { PlayCircle } from 'lucide-react';
import { api, errorMessage } from '@/app/lib/client/api';
import { authStyles as styles } from './AuthLayout';

export default function DemoButton({ next }: { next: string }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const enter = async () => {
    setLoading(true);
    setError('');
    try {
      await api.post('/api/auth/demo');
      window.location.href = next;
    } catch (e) {
      setError(errorMessage(e));
      setLoading(false);
    }
  };

  return (
    <>
      <button type="button" className={`btn btn-secondary ${styles.demoBtn}`} onClick={enter} disabled={loading}>
        {loading ? <span className={styles.spinner} /> : <PlayCircle size={18} />}
        Demo hesabıyla dene
      </button>
      <p className={styles.demoNote}>Hazır verili bir çalışma alanı açılır. Demo verileri her gece sıfırlanır.</p>
      {error && <div className={styles.error}>{error}</div>}
    </>
  );
}
