'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { Globe, Lock } from 'lucide-react';
import Modal from '@/app/components/ui/Modal';
import { api, errorMessage } from '@/app/lib/client/api';

interface Props {
  teams: { id: number; name: string }[];
  defaultTeamId?: number;
  onClose: () => void;
}

/** Proje oluşturma. Ekip sayfasından açılırsa ekip sabittir; projeler sayfasından seçilir. */
export default function CreateProjectModal({ teams, defaultTeamId, onClose }: Props) {
  const router = useRouter();
  const [form, setForm] = useState({
    name: '',
    description: '',
    visibility: 'public' as 'public' | 'private',
    team_id: defaultTeamId ?? teams[0]?.id ?? 0,
  });
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const project = await api.post<{ id: number }>('/api/projects', form);
      toast.success('Proje oluşturuldu');
      router.push(`/projects/${project.id}`);
    } catch (err) {
      toast.error(errorMessage(err));
      setSaving(false);
    }
  };

  const option = (value: 'public' | 'private', Icon: typeof Globe, title: string, desc: string) => (
    <button
      type="button"
      onClick={() => setForm({ ...form, visibility: value })}
      className="card"
      style={{
        flex: 1,
        textAlign: 'left',
        padding: 12,
        borderColor: form.visibility === value ? 'var(--accent-primary)' : undefined,
        background: form.visibility === value ? 'rgba(212, 167, 44, 0.08)' : undefined,
      }}
    >
      <strong style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: '0.875rem' }}><Icon size={14} /> {title}</strong>
      <span className="text-tertiary" style={{ fontSize: '0.75rem' }}>{desc}</span>
    </button>
  );

  return (
    <Modal
      title="Yeni proje"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Vazgeç</button>
          <button type="submit" form="create-project" className="btn btn-primary" disabled={saving || !form.name.trim() || !form.team_id}>
            {saving ? 'Oluşturuluyor...' : 'Oluştur'}
          </button>
        </>
      }
    >
      <form id="create-project" onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {!defaultTeamId && (
          <div className="input-group">
            <label className="input-label">Ekip</label>
            <select className="select" value={form.team_id} onChange={(e) => setForm({ ...form, team_id: Number(e.target.value) })}>
              {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
        )}
        <div className="input-group">
          <label className="input-label">Proje adı</label>
          <input className="input" value={form.name} maxLength={100} autoFocus required
            placeholder="Örn: Mobil Uygulama v2" onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </div>
        <div className="input-group">
          <label className="input-label">Açıklama</label>
          <textarea className="input textarea" value={form.description} maxLength={2000}
            placeholder="Projenin amacı ve kapsamı..." onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </div>
        <div className="input-group">
          <label className="input-label">Görünürlük</label>
          <div style={{ display: 'flex', gap: 8 }}>
            {option('public', Globe, 'Ekibe açık', 'Ekipteki herkes izleyici olarak görür.')}
            {option('private', Lock, 'Özel', 'Yalnızca eklenen kişiler görür.')}
          </div>
        </div>
      </form>
    </Modal>
  );
}
