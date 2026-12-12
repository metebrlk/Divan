'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { FolderKanban, Plus, Users } from 'lucide-react';
import TopBar from '@/app/components/layout/TopBar/TopBar';
import Modal from '@/app/components/ui/Modal';
import Avatar from '@/app/components/ui/Avatar';
import { api, errorMessage } from '@/app/lib/client/api';
import { avatarColor } from '@/app/lib/client/format';
import styles from './teams.module.css';

interface TeamListItem {
  id: number;
  name: string;
  description: string | null;
  my_role_id: number | null;
  members: { user: { id: number; name: string }; role: { id: number; name: string } }[];
  _count: { projects: number };
}

export default function TeamsPage() {
  const router = useRouter();
  const [teams, setTeams] = useState<TeamListItem[] | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: '', description: '' });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setTeams(await api.get<TeamListItem[]>('/api/teams'));
    } catch (e) {
      toast.error(errorMessage(e));
      setTeams([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const team = await api.post<{ id: number }>('/api/teams', form);
      toast.success('Ekip oluşturuldu');
      router.push(`/teams/${team.id}`);
    } catch (err) {
      toast.error(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <>
      <TopBar title="Ekiplerim" />
      <div className="page-container">
        <div className="page-header">
          <div>
            <h1>Ekiplerim</h1>
            <p>Üyesi olduğun ekipler. Projeler ekiplerin içinde oluşturulur.</p>
          </div>
          <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
            <Plus size={18} /> Yeni ekip
          </button>
        </div>

        {teams && teams.length === 0 && (
          <div className="empty-state">
            <div className="empty-state-icon"><Users size={32} /></div>
            <div className="empty-state-title">Henüz bir ekipte değilsiniz</div>
            <p className="empty-state-desc">Yeni bir ekip oluşturun ya da bir ekip yöneticisinden davet bağlantısı isteyin.</p>
            <button className="btn btn-primary" onClick={() => setShowCreate(true)}><Plus size={18} /> Ekip oluştur</button>
          </div>
        )}

        <div className={styles.teamsGrid}>
          {(teams ?? []).map((team) => (
            <Link key={team.id} href={`/teams/${team.id}`} className={`${styles.teamCard} animate-slide-up`}>
              <div className={styles.cardHeader}>
                <div className={styles.teamIcon} style={{ background: avatarColor(team.id) }}>
                  {team.name.charAt(0).toLocaleUpperCase('tr-TR')}
                </div>
                <span className="badge badge-neutral">
                  {team.members.find((m) => m.role.id === team.my_role_id)?.role.name ?? ''}
                </span>
              </div>
              <h3 className={styles.teamName}>{team.name}</h3>
              <p className={styles.teamDesc}>{team.description || 'Açıklama eklenmemiş.'}</p>
              <div className={styles.cardFooter}>
                <div className={styles.memberAvatars}>
                  {team.members.slice(0, 4).map((m) => (
                    <span key={m.user.id} style={{ marginRight: -8 }}>
                      <Avatar user={m.user} size={28} />
                    </span>
                  ))}
                  {team.members.length > 4 && (
                    <div className={`${styles.memberAvatar} ${styles.memberMore}`}>+{team.members.length - 4}</div>
                  )}
                </div>
                <div className={styles.cardStats}>
                  <span className={styles.cardStat} title="Üye"><Users size={14} /> {team.members.length}</span>
                  <span className={styles.cardStat} title="Proje"><FolderKanban size={14} /> {team._count.projects}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {showCreate && (
        <Modal
          title="Yeni ekip"
          onClose={() => setShowCreate(false)}
          footer={
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setShowCreate(false)}>Vazgeç</button>
              <button type="submit" form="create-team" className="btn btn-primary" disabled={saving || !form.name.trim()}>
                {saving ? 'Oluşturuluyor...' : 'Oluştur'}
              </button>
            </>
          }
        >
          <form id="create-team" onSubmit={create} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="input-group">
              <label className="input-label">Ekip adı</label>
              <input className="input" placeholder="Örn: Yazılım Geliştirme" value={form.name} maxLength={80}
                onChange={(e) => setForm({ ...form, name: e.target.value })} required autoFocus />
            </div>
            <div className="input-group">
              <label className="input-label">Açıklama</label>
              <textarea className="input textarea" placeholder="Ekip hakkında kısa bir açıklama..." value={form.description} maxLength={500}
                onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
