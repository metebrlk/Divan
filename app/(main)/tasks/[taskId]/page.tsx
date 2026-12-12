'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import TopBar from '@/app/components/layout/TopBar/TopBar';
import { api, errorMessage } from '@/app/lib/client/api';

/** Bildirimlerden gelen görev bağlantısı: görevin projesini açar ve görev panelini gösterir. */
export default function TaskRedirect() {
  const { taskId } = useParams<{ taskId: string }>();
  const router = useRouter();
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get<{ id: number; project_id: number }>(`/api/tasks/${taskId}`)
      .then((task) => router.replace(`/projects/${task.project_id}?taskId=${task.id}`))
      .catch((e) => setError(errorMessage(e)));
  }, [taskId, router]);

  return (
    <>
      <TopBar title="Görev" />
      <div className="page-container">
        {error ? (
          <div className="empty-state">
            <h3>{error}</h3>
            <Link href="/dashboard" className="btn btn-primary">Ana sayfaya dön</Link>
          </div>
        ) : (
          <p className="text-secondary">Görev açılıyor...</p>
        )}
      </div>
    </>
  );
}
