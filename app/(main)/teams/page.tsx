'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { FolderKanban, Plus, Users } from 'lucide-react';
import TopBar from '@/app/components/layout/TopBar/TopBar';
import PageHero from '@/app/components/ui/PageHero';
import Modal from '@/app/components/ui/Modal';
import Avatar from '@/app/components/ui/Avatar';
import { api, errorMessage } from '@/app/lib/client/api';
import styles from './teams.module.css';

interface TeamListItem {
  id: number;
  name: string;
  description: string | null;
  my_role_id: number | null;
  members: { user: { id: number; name: string }; role: { id: number; name: string } }[];
  _count: { projects: number };
}

const TILES = ['var(--deep-garnet)', 'var(--deep-pine)', 'var(--deep-erguvan)', 'var(--deep-saffron)'];

export default function TeamsPage() {
  const router = useRouter();
  const [teams, setTeams] = useState<TeamListItem[] | null>(() => api.peek<TeamListItem[]>('/api/teams') ?? null);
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
      <PageHero
        title="Ekiplerim"
        subtitle="Üyesi olduğun ekipler. Projeler ekiplerin içinde oluşturulur."
        actions={<button className="btn btn-primary" onClick={() => setShowCreate(true)}><Plus size={18} /> Yeni ekip</button>}
        overlap={!!teams && teams.length > 0}
      />
      <div className="page-container">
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
            <Link key={team.id} href={`/teams/${team.id}`} className={styles.teamCard} style={{ ['--tile' as string]: TILES[team.id % TILES.length] }}>
              <div className={styles.cardBand} />
              <div className={styles.teamIcon}>
                {team.name.charAt(0).toLocaleUpperCase('tr-TR')}
              </div>
              <h3 className={styles.teamName}>{team.name}</h3>
              <span className={styles.teamRole}>
                {team.members.find((m) => m.role.id === team.my_role_id)?.role.name ?? ''}
              </span>
              <p className={styles.teamDesc}>{team.description || 'Açıklama eklenmemiş.'}</p>
              <div className={styles.memberAvatars}>
                {team.members.slice(0, 5).map((m) => (
                  <Avatar key={m.user.id} user={m.user} size={32} />
                ))}
                {team.members.length > 5 && <span className={styles.memberMore}>+{team.members.length - 5}</span>}
              </div>
              <dl className={styles.cardStats}>
                <div>
                  <dt><Users size={14} /> Üye</dt>
                  <dd>{team.members.length}</dd>
                </div>
                <div>
                  <dt><FolderKanban size={14} /> Proje</dt>
                  <dd>{team._count.projects}</dd>
                </div>
              </dl>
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
