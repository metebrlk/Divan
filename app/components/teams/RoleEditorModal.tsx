'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import Modal from '@/app/components/ui/Modal';
import { api, errorMessage } from '@/app/lib/client/api';
import type { RoleInfo } from '@/app/lib/client/types';
import { PERMISSIONS } from '@/app/lib/roles';

const GROUPS: { title: string; prefix: string }[] = [
  { title: 'Görevler', prefix: 'task.' },
  { title: 'Projeler', prefix: 'project.' },
  { title: 'Üyeler', prefix: 'member.' },
  { title: 'Ekip', prefix: 'team.' },
  { title: 'Diğer', prefix: '' },
];

interface Props {
  teamId: number;
  role: RoleInfo | null; // null: yeni rol
  readOnly?: boolean;
  myPermissions: string[];
  isAdmin: boolean;
  onClose: () => void;
  onSaved: () => void;
}

export default function RoleEditorModal({ teamId, role, readOnly, myPermissions, isAdmin, onClose, onSaved }: Props) {
  const [name, setName] = useState(role?.name ?? '');
  const [selected, setSelected] = useState<string[]>(role?.permissions ?? []);
  const [saving, setSaving] = useState(false);
  const keys = Object.keys(PERMISSIONS) as (keyof typeof PERMISSIONS)[];
  const grouped = GROUPS.map((g) => ({
    ...g,
    keys: keys.filter((k) => (g.prefix ? k.startsWith(g.prefix) : !GROUPS.some((o) => o.prefix && k.startsWith(o.prefix)))),
  }));

  const toggle = (key: string) =>
    setSelected((s) => (s.includes(key) ? s.filter((k) => k !== key) : [...s, key]));

  const save = async () => {
    setSaving(true);
    try {
      if (role) await api.put(`/api/teams/${teamId}/roles/${role.id}`, { name, permissions: selected });
      else await api.post(`/api/teams/${teamId}/roles`, { name, permissions: selected });
      toast.success(role ? 'Rol güncellendi' : 'Rol oluşturuldu');
      onSaved();
    } catch (err) {
      toast.error(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <Modal
      title={readOnly ? `${role?.name} yetkileri` : role ? 'Rolü düzenle' : 'Yeni özel rol'}
      onClose={onClose}
      footer={
        readOnly ? (
          <button className="btn btn-secondary" onClick={onClose}>Kapat</button>
        ) : (
          <>
            <button className="btn btn-secondary" onClick={onClose}>Vazgeç</button>
            <button className="btn btn-primary" onClick={save} disabled={saving || !name.trim()}>Kaydet</button>
          </>
        )
      }
    >
      {!readOnly && (
        <div className="input-group">
          <label className="input-label">Rol adı</label>
          <input className="input" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="Örn: Stajyer" autoFocus />
        </div>
      )}
      {role?.id === 1 ? (
        <p className="text-secondary">Yönetici her zaman tüm yetkilere sahiptir.</p>
      ) : (
        grouped.map((g) =>
          g.keys.length === 0 ? null : (
            <div key={g.title}>
              <div className="input-label" style={{ marginBottom: 6 }}>{g.title}</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 6 }}>
                {g.keys.map((key) => {
                  const grantable = isAdmin || myPermissions.includes(key);
                  return (
                    <label key={key} style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: '0.875rem', opacity: readOnly || grantable ? 1 : 0.5 }}>
                      <input
                        type="checkbox"
                        checked={selected.includes(key)}
                        disabled={readOnly || !grantable}
                        onChange={() => toggle(key)}
                      />
                      {PERMISSIONS[key]}
                    </label>
                  );
                })}
              </div>
            </div>
          ),
        )
      )}
      {role?.id === 4 && <p className="text-tertiary text-xs">İzleyici projeleri ve görevleri yalnızca görüntüler.</p>}
      {role?.id === 5 && <p className="text-tertiary text-xs">Kısıtlı üyeler ekibe açık projeleri göremez; yalnızca doğrudan eklendikleri projeleri görür.</p>}
    </Modal>
  );
}
