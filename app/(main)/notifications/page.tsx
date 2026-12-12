'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { Bell, Check, CheckCheck, Mail, Trash2 } from 'lucide-react';
import TopBar from '@/app/components/layout/TopBar/TopBar';
import { api, errorMessage } from '@/app/lib/client/api';
import { useCurrentUser } from '@/app/lib/client/user';
import { relativeTime } from '@/app/lib/client/format';
import NotificationIcon from '@/app/components/ui/NotificationIcon';
import { notificationHref, type AppNotification } from '@/app/lib/client/notifications';
import styles from './notifications.module.css';

interface PendingInvitation {
  id: number;
  team: { id: number; name: string };
  project: { id: number; name: string } | null;
  inviter: { id: number; name: string };
  role: { id: number; name: string };
  expires_at: string;
}

export default function NotificationsPage() {
  const router = useRouter();
  const { refresh } = useCurrentUser();
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [invites, setInvites] = useState<PendingInvitation[]>([]);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  useEffect(() => {
    Promise.all([api.get<AppNotification[]>('/api/notifications'), api.get<PendingInvitation[]>('/api/invitations')])
      .then(([n, i]) => {
        setItems(n);
        setInvites(i);
      })
      .catch((err) => toast.error(errorMessage(err)));
  }, []);

  const markRead = async (n: AppNotification) => {
    if (n.is_read) return;
    setItems((prev) => prev?.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)) ?? prev);
    await api.patch('/api/notifications', { notificationId: n.id }).catch(() => undefined);
  };

  const open = async (n: AppNotification) => {
    await markRead(n);
    const href = notificationHref(n);
    if (href && href !== '/notifications') router.push(href);
  };

  const markAll = async () => {
    try {
      await api.patch('/api/notifications', { markAll: true });
      setItems((prev) => prev?.map((x) => ({ ...x, is_read: true })) ?? prev);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const clearRead = async () => {
    try {
      const { count } = await api.delete<{ count: number }>('/api/notifications?read=all');
      setItems((prev) => prev?.filter((x) => !x.is_read) ?? prev);
      toast.success(`${count} bildirim silindi`);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const remove = async (n: AppNotification) => {
    try {
      await api.delete(`/api/notifications?id=${n.id}`);
      setItems((prev) => prev?.filter((x) => x.id !== n.id) ?? prev);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const respond = async (inv: PendingInvitation, action: 'accept' | 'reject') => {
    try {
      const res = await api.post<{ teamId: number }>('/api/invitations/respond', { invitationId: inv.id, action });
      setInvites((prev) => prev.filter((i) => i.id !== inv.id));
      if (action === 'accept') {
        toast.success(`${inv.team.name} ekibine katıldınız`);
        await refresh();
        router.push(inv.project ? `/projects/${inv.project.id}` : `/teams/${res.teamId}`);
      } else {
        toast('Davet reddedildi');
      }
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const shown = (items ?? []).filter((n) => filter === 'all' || !n.is_read);
  const unread = (items ?? []).filter((n) => !n.is_read).length;

  return (
    <>
      <TopBar title="Bildirimler" />
      <div className="page-container" style={{ maxWidth: 820 }}>
        <div className="page-header">
          <div>
            <h1>Bildirimler</h1>
            <p>Görev, toplantı ve ekip hareketleri.</p>
          </div>
        </div>
        {invites.length > 0 && (
          <section className={styles.invites}>
            <h3><Mail size={16} /> Bekleyen davetler</h3>
            {invites.map((inv) => (
              <div key={inv.id} className={styles.invite}>
                <div className={styles.grow}>
                  <strong>{inv.inviter.name}</strong> sizi <strong>{inv.team.name}</strong> ekibine
                  {inv.project && <> (<strong>{inv.project.name}</strong> projesi)</>} &quot;{inv.role.name}&quot; olarak davet etti.
                  <div className={styles.time}>Son geçerlilik: {relativeTime(inv.expires_at)}</div>
                </div>
                <div className={styles.actions}>
                  <button className="btn btn-secondary btn-sm" onClick={() => respond(inv, 'reject')}>Reddet</button>
                  <button className="btn btn-primary btn-sm" onClick={() => respond(inv, 'accept')}>Kabul et</button>
                </div>
              </div>
            ))}
          </section>
        )}

        <div className={styles.toolbar}>
          <div className={styles.tabs} role="tablist">
            <button role="tab" aria-selected={filter === 'all'} className={filter === 'all' ? styles.active : ''} onClick={() => setFilter('all')}>Tümü</button>
            <button role="tab" aria-selected={filter === 'unread'} className={filter === 'unread' ? styles.active : ''} onClick={() => setFilter('unread')}>Okunmamış ({unread})</button>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-secondary btn-sm" onClick={markAll} disabled={unread === 0}>
              <CheckCheck size={14} /> Tümünü okundu say
            </button>
            <button className="btn btn-ghost btn-sm" onClick={clearRead}>
              <Trash2 size={14} /> Okunanları sil
            </button>
          </div>
        </div>

        {items === null ? (
          <p className="text-secondary">Yükleniyor…</p>
        ) : shown.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon"><Bell size={32} /></div>
            <div className="empty-state-title">{filter === 'unread' ? 'Okunmamış bildirim yok' : 'Bildirim yok'}</div>
          </div>
        ) : (
          <div className={styles.list}>
            {shown.map((n) => (
              <div key={n.id} className={`${styles.item} ${n.is_read ? '' : styles.unread}`}>
                <button className={styles.itemMain} onClick={() => open(n)}>
                  <span className={styles.icon}><NotificationIcon type={n.type} /></span>
                  <span className={styles.grow}>
                    <span className={styles.content}>{n.content}</span>
                    <span className={styles.time}>{relativeTime(n.created_at)}</span>
                  </span>
                </button>
                {!n.is_read && (
                  <button className="btn btn-ghost btn-sm" onClick={() => markRead(n)} aria-label="Okundu say">
                    <Check size={14} />
                  </button>
                )}
                <button className="btn btn-ghost btn-sm" onClick={() => remove(n)} aria-label="Sil">
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
