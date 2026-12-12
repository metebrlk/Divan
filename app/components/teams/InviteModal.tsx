'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { Copy, Link2, Search, UserPlus } from 'lucide-react';
import Modal from '@/app/components/ui/Modal';
import Avatar from '@/app/components/ui/Avatar';
import { api, errorMessage } from '@/app/lib/client/api';
import type { RoleInfo } from '@/app/lib/client/types';
import { canAssignRole, ROLE } from '@/app/lib/roles';

interface Props {
  teamId: number;
  projectId?: number;
  roles: RoleInfo[];
  myRoleId: number;
  onClose: () => void;
}

/** Davet: kayıtlı bir kullanıcıya uygulama içi davet ya da paylaşılabilir bağlantı. */
export default function InviteModal({ teamId, projectId, roles, myRoleId, onClose }: Props) {
  const assignable = roles.filter((r) => canAssignRole(myRoleId, r.id));
  const [tab, setTab] = useState<'user' | 'link'>(projectId ? 'link' : 'user');
  const [roleId, setRoleId] = useState<number>(assignable.find((r) => r.id === ROLE.MEMBER)?.id ?? assignable[0]?.id ?? ROLE.VIEWER);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<{ id: number; title: string; subtitle: string }[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [maxUses, setMaxUses] = useState(5);
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);

  const search = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (query.trim().length < 2) return;
    setBusy(true);
    try {
      setResults(await api.get(`/api/search?type=user&q=${encodeURIComponent(query.trim())}`));
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const sendInvite = async () => {
    if (!selected) return;
    setBusy(true);
    try {
      await api.post(`/api/teams/${teamId}/invitations`, { invitedUserId: selected, roleId });
      toast.success('Davet gönderildi');
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
      setBusy(false);
    }
  };

  const createLink = async () => {
    setBusy(true);
    try {
      const res = await api.post<{ inviteUrl: string }>('/api/invitations', { teamId, projectId, roleId, maxUses });
      setLink(res.inviteUrl);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={projectId ? 'Projeye davet et' : 'Ekibe davet et'} onClose={onClose}>
      {!projectId && (
        <div className="tabs" style={{ marginBottom: 0 }}>
          <button className={`tab ${tab === 'user' ? 'tab-active' : ''}`} onClick={() => setTab('user')}><UserPlus size={14} /> Kullanıcı davet et</button>
          <button className={`tab ${tab === 'link' ? 'tab-active' : ''}`} onClick={() => setTab('link')}><Link2 size={14} /> Bağlantı oluştur</button>
        </div>
      )}

      <div className="input-group">
        <label className="input-label">Rol</label>
        <select className="select" value={roleId} onChange={(e) => setRoleId(Number(e.target.value))}>
          {assignable.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
      </div>

      {tab === 'user' ? (
        <>
          <form onSubmit={search} className="input-group">
            <label className="input-label">Kişi ara</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input className="input" placeholder="Ad ya da tam e-posta adresi" value={query} onChange={(e) => setQuery(e.target.value)} />
              <button type="submit" className="btn btn-secondary" disabled={busy}><Search size={16} /></button>
            </div>
            <span className="text-tertiary text-xs">Ortak ekibiniz olmayan birini bulmak için tam e-posta adresini yazın.</span>
          </form>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 220, overflowY: 'auto' }}>
            {results.map((u) => (
              <button
                key={u.id}
                type="button"
                className="card"
                onClick={() => setSelected(u.id)}
                style={{ display: 'flex', gap: 10, alignItems: 'center', padding: 10, textAlign: 'left', borderColor: selected === u.id ? 'var(--accent-primary)' : undefined }}
              >
                <Avatar user={{ id: u.id, name: u.title }} size={30} />
                <span>
                  <strong style={{ display: 'block', fontSize: '0.875rem' }}>{u.title}</strong>
                  <span className="text-tertiary text-xs">{u.subtitle}</span>
                </span>
              </button>
            ))}
          </div>
          <button className="btn btn-primary" onClick={sendInvite} disabled={!selected || busy}>Davet gönder</button>
        </>
      ) : (
        <>
          <div className="input-group">
            <label className="input-label">Kullanım sınırı</label>
            <input type="number" className="input" min={1} max={100} value={maxUses} onChange={(e) => setMaxUses(Number(e.target.value))} />
            <span className="text-tertiary text-xs">Bağlantı 7 gün geçerlidir.</span>
          </div>
          {link ? (
            <div style={{ display: 'flex', gap: 8 }}>
              <input className="input" readOnly value={link} onFocus={(e) => e.target.select()} />
              <button className="btn btn-secondary" onClick={() => { navigator.clipboard.writeText(link); toast.success('Bağlantı kopyalandı'); }}>
                <Copy size={16} />
              </button>
            </div>
          ) : (
            <button className="btn btn-primary" onClick={createLink} disabled={busy}>Bağlantı oluştur</button>
          )}
        </>
      )}
    </Modal>
  );
}
