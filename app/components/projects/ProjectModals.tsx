'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Copy, Link2, RefreshCw, Sparkles, Trash2, X } from 'lucide-react';
import Modal from '@/app/components/ui/Modal';
import Avatar from '@/app/components/ui/Avatar';
import { api, errorMessage } from '@/app/lib/client/api';
import { formatDate, fromLocalInput, PRIORITY_LABELS, relativeTime, STATUS_LABELS } from '@/app/lib/client/format';
import type { Access, ProjectDetail, ProjectMember, ProjectTeam, RoleInfo, Task } from '@/app/lib/client/types';
import { can } from '@/app/lib/client/types';
import { canAssignRole, canManageRole, ROLE } from '@/app/lib/roles';
import styles from './kanban.module.css';

// ─── Yeni görev ──────────────────────────────────────────────

export function NewTaskModal({
  projectId,
  status,
  access,
  currentUserId,
  members,
  onCreated,
  onClose,
}: {
  projectId: number;
  status: string;
  access: Access;
  currentUserId: number;
  members: ProjectMember[];
  onCreated: (task: Task) => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('medium');
  const [due, setDue] = useState('');
  const [taskStatus, setTaskStatus] = useState(status);
  const [assignee, setAssignee] = useState('');
  const [busy, setBusy] = useState(false);

  const canAssign = can(access, 'task.assign');
  const options = canAssign
    ? members.filter((m) => m.project_role_id !== ROLE.VIEWER && m.project_role_id !== ROLE.RESTRICTED)
    : members.filter((m) => m.user.id === currentUserId);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const task = await api.post<Task>(`/api/projects/${projectId}/tasks`, {
        title,
        description,
        priority,
        status: taskStatus,
        due_date: fromLocalInput(due),
        assignees: assignee ? [Number(assignee)] : [],
      });
      onCreated(task);
      toast.success('Görev oluşturuldu');
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Yeni görev" onClose={onClose}>
      <form onSubmit={submit}>
        <div className="input-group">
          <label className="input-label" htmlFor="task-title">Başlık</label>
          <input id="task-title" className="input" autoFocus required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div className="input-group">
          <label className="input-label" htmlFor="task-desc">Açıklama</label>
          <textarea id="task-desc" className="input textarea" maxLength={5000} value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <div className="form-row">
          <div className="input-group">
            <label className="input-label" htmlFor="task-status">Durum</label>
            <select id="task-status" className="select" value={taskStatus} onChange={(e) => setTaskStatus(e.target.value)}>
              {Object.entries(STATUS_LABELS).map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
          </div>
          <div className="input-group">
            <label className="input-label" htmlFor="task-priority">Öncelik</label>
            <select id="task-priority" className="select" value={priority} onChange={(e) => setPriority(e.target.value)}>
              {Object.entries(PRIORITY_LABELS).map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="form-row">
          <div className="input-group">
            <label className="input-label" htmlFor="task-due">Son tarih</label>
            <input id="task-due" type="datetime-local" className="input" value={due} onChange={(e) => setDue(e.target.value)} />
          </div>
          <div className="input-group">
            <label className="input-label" htmlFor="task-assignee">Atanan</label>
            <select id="task-assignee" className="select" value={assignee} onChange={(e) => setAssignee(e.target.value)}>
              <option value="">Atanmamış</option>
              {options.map((m) => (
                <option key={m.user.id} value={m.user.id}>{m.user.name}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="modal-footer" style={{ padding: '16px 0 0' }}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Vazgeç</button>
          <button className="btn btn-primary" disabled={busy || !title.trim()}>{busy ? 'Oluşturuluyor…' : 'Oluştur'}</button>
        </div>
      </form>
    </Modal>
  );
}

// ─── Üyeler ──────────────────────────────────────────────────

export function MembersModal({
  project,
  members,
  roles,
  currentUserId,
  onChanged,
  onClose,
}: {
  project: ProjectDetail;
  members: ProjectMember[];
  roles: RoleInfo[];
  currentUserId: number;
  onChanged: () => void;
  onClose: () => void;
}) {
  const myRole = project.access.role_id;
  const canChange = can(project.access, 'member.role_change');
  const [busy, setBusy] = useState<number | null>(null);

  const setRole = async (userId: number, roleId: number) => {
    setBusy(userId);
    try {
      await api.post(`/api/projects/${project.id}/members`, { user_id: userId, role_id: roleId });
      toast.success('Rol güncellendi');
      onChanged();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Modal title="Proje üyeleri" onClose={onClose} width={620}>
      <p className="text-secondary text-sm" style={{ marginBottom: 16 }}>
        Projedeki ekiplerin üyeleri burada görünür. Proje rolü, ekip rolünden farklı olabilir. İzleyiciler yalnızca görür; Kısıtlı kişiler gizli projeye erişemez.
      </p>
      {members.map((m) => {
        const editable =
          canChange && m.user.id !== currentUserId && canManageRole(myRole, m.project_role_id) && busy !== m.user.id;
        const choices = roles.filter(
          (r) => r.id === m.project_role_id || (canAssignRole(myRole, r.id) && (r.id !== ROLE.RESTRICTED || project.visibility === 'private')),
        );
        return (
          <div key={m.user.id} className={styles.listRow}>
            <Avatar user={m.user} size={32} />
            <div className={styles.grow}>
              <div style={{ fontWeight: 620, fontSize: 14 }}>
                {m.user.name} {m.user.id === currentUserId && <span className="text-tertiary">(siz)</span>}
              </div>
              <div className={styles.muted}>{m.user.email}</div>
            </div>
            {editable ? (
              <select className="select select-sm" style={{ width: 170 }} value={m.project_role_id} onChange={(e) => setRole(m.user.id, Number(e.target.value))}>
                {!choices.some((r) => r.id === m.project_role_id) && <option value={m.project_role_id}>{m.project_role_name}</option>}
                {choices.map((r) => (
                  <option key={r.id} value={r.id}>{r.name}</option>
                ))}
              </select>
            ) : (
              <span className="badge">{m.project_role_name}</span>
            )}
          </div>
        );
      })}
    </Modal>
  );
}

// ─── Ekipler (sahip + misafir) ───────────────────────────────

export function TeamsModal({
  project,
  teams,
  onChanged,
  onClose,
}: {
  project: ProjectDetail;
  teams: ProjectTeam[];
  onChanged: () => void;
  onClose: () => void;
}) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const canEdit = can(project.access, 'project.update');

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post(`/api/projects/${project.id}/teams`, { team_code: code });
      setCode('');
      toast.success('Ekip projeye eklendi');
      onChanged();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (teamId: number) => {
    try {
      await api.delete(`/api/projects/${project.id}/teams?team_id=${teamId}`);
      onChanged();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <Modal title="Projedeki ekipler" onClose={onClose}>
      <p className="text-secondary text-sm" style={{ marginBottom: 16 }}>
        Misafir ekipler projeyi görür ve görevlere atanabilir. Projeyi yönetmek sahip ekibin elindedir.
      </p>
      {teams.map((t) => (
        <div key={t.id} className={styles.listRow}>
          <div className={styles.grow}>
            <div style={{ fontWeight: 620 }}>{t.name}</div>
            <div className={styles.muted}>{t.role === 'owner' ? 'Sahip ekip' : 'Misafir ekip'}</div>
          </div>
          {canEdit && t.role === 'guest' && (
            <button className="btn btn-ghost btn-sm" onClick={() => remove(t.id)} aria-label={`${t.name} ekibini çıkar`}>
              <X size={14} />
            </button>
          )}
        </div>
      ))}
      {canEdit && (
        <form onSubmit={add} style={{ display: 'flex', gap: 8, marginTop: 16 }}>
          <input className="input" placeholder="Ekip kodu (ör. TEAM-1A2B3C4D)" value={code} onChange={(e) => setCode(e.target.value)} />
          <button className="btn btn-primary" disabled={busy || !code.trim()}>Ekle</button>
        </form>
      )}
    </Modal>
  );
}

// ─── Proje ayarları ──────────────────────────────────────────

/** Giriş gerektirmeyen salt okunur pano bağlantısı: oluştur, kopyala, yenile, kapat. */
function ShareLinkSection({ projectId }: { projectId: number }) {
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const url = token ? `${window.location.origin}/share/${token}` : '';

  useEffect(() => {
    api
      .get<{ token: string | null }>(`/api/projects/${projectId}/share`)
      .then((r) => setToken(r.token))
      .catch(() => setToken(null));
  }, [projectId]);

  const run = async (method: 'post' | 'delete', message: string) => {
    setBusy(true);
    try {
      const r = await (method === 'post' ? api.post : api.delete)<{ token: string | null }>(`/api/projects/${projectId}/share`);
      setToken(r.token);
      toast.success(message);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Bağlantı kopyalandı');
    } catch {
      toast.error('Kopyalanamadı; bağlantıyı elle seçin');
    }
  };

  if (token === undefined) return null;
  return (
    <div className="input-group">
      <label className="input-label">
        <Link2 size={14} style={{ verticalAlign: -2 }} /> Paylaşım bağlantısı
      </label>
      <p className="text-muted" style={{ fontSize: 13, margin: '0 0 8px' }}>
        Bağlantıya sahip herkes giriş yapmadan panoyu salt okunur görür: görev başlıkları, durum, tarih, etiketler ve kısaltılmış kişi adları. Açıklama ve yorumlar görünmez.
      </p>
      {token ? (
        <>
          <div style={{ display: 'flex', gap: 6 }}>
            <input className="input" readOnly value={url} onFocus={(e) => e.currentTarget.select()} aria-label="Paylaşım bağlantısı" />
            <button type="button" className="btn btn-secondary btn-sm" onClick={copy} aria-label="Bağlantıyı kopyala">
              <Copy size={14} />
            </button>
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => run('post', 'Yeni bağlantı oluşturuldu; eskisi artık açılmaz')}>
              <RefreshCw size={13} /> Yenile
            </button>
            <button type="button" className="btn btn-ghost btn-sm text-danger" disabled={busy} onClick={() => run('delete', 'Paylaşım kapatıldı')}>
              <X size={13} /> Paylaşımı kapat
            </button>
          </div>
        </>
      ) : (
        <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => run('post', 'Paylaşım bağlantısı oluşturuldu')}>
          <Link2 size={14} /> Salt okunur bağlantı oluştur
        </button>
      )}
    </div>
  );
}

export function ProjectSettingsModal({
  project,
  onSaved,
  onDelete,
  onClose,
}: {
  project: ProjectDetail;
  onSaved: (p: Partial<ProjectDetail>) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(project.name);
  const [description, setDescription] = useState(project.description ?? '');
  const [visibility, setVisibility] = useState(project.visibility);
  const [busy, setBusy] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const saved = await api.put<ProjectDetail>(`/api/projects/${project.id}`, { name, description, visibility });
      onSaved({ name: saved.name, description: saved.description, visibility: saved.visibility });
      toast.success('Proje güncellendi');
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Proje ayarları" onClose={onClose}>
      <form onSubmit={save}>
        <div className="input-group">
          <label className="input-label" htmlFor="p-name">Ad</label>
          <input id="p-name" className="input" required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="input-group">
          <label className="input-label" htmlFor="p-desc">Açıklama</label>
          <textarea id="p-desc" className="input textarea" maxLength={2000} value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <div className="input-group">
          <label className="input-label" htmlFor="p-vis">Görünürlük</label>
          <select id="p-vis" className="select" value={visibility} onChange={(e) => setVisibility(e.target.value as 'public' | 'private')}>
            <option value="public">Ekibe açık: ekipteki herkes görür</option>
            <option value="private">Gizli: yalnızca eklenen kişiler görür</option>
          </select>
        </div>
        {can(project.access, 'project.update') && <ShareLinkSection projectId={project.id} />}
        <div className="modal-footer" style={{ padding: '16px 0 0', justifyContent: 'space-between' }}>
          {can(project.access, 'project.delete') ? (
            <button type="button" className="btn btn-ghost text-danger" onClick={onDelete}>
              <Trash2 size={14} /> Projeyi sil
            </button>
          ) : (
            <span />
          )}
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>Vazgeç</button>
            <button className="btn btn-primary" disabled={busy || !name.trim()}>Kaydet</button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

// ─── Yapay zekâ raporları ────────────────────────────────────

interface AIReport {
  id: number;
  content: string;
  created_at: string;
  creator: { name: string };
}

export function AiReportsModal({ projectId, onClose }: { projectId: number; onClose: () => void }) {
  const [reports, setReports] = useState<AIReport[] | null>(null);
  const [selected, setSelected] = useState<AIReport | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .get<AIReport[]>(`/api/projects/${projectId}/ai-reports`)
      .then((list) => {
        setReports(list);
        setSelected(list[0] ?? null);
      })
      .catch((err) => {
        toast.error(errorMessage(err));
        setReports([]);
      });
  }, [projectId]);

  const generate = async () => {
    setBusy(true);
    try {
      const { report } = await api.post<{ report: AIReport }>('/api/ai/project-health', { projectId }, { timeoutMs: 70_000 });
      setReports((prev) => [report, ...(prev ?? [])]);
      setSelected(report);
    } catch (err) {
      toast.error(errorMessage(err), { duration: 6000 });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Yapay zekâ proje raporu" onClose={onClose} width={720}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
        <button className="btn btn-primary btn-sm" onClick={generate} disabled={busy}>
          <Sparkles size={14} className={busy ? 'spin' : undefined} /> {busy ? 'Analiz ediliyor…' : 'Yeni rapor oluştur'}
        </button>
        {reports && reports.length > 1 && (
          <select
            className="select select-sm"
            style={{ width: 'auto' }}
            value={selected?.id ?? ''}
            onChange={(e) => setSelected(reports.find((r) => r.id === Number(e.target.value)) ?? null)}
          >
            {reports.map((r) => (
              <option key={r.id} value={r.id}>{formatDate(r.created_at, true)} · {r.creator.name}</option>
            ))}
          </select>
        )}
      </div>
      {reports === null ? (
        <p className="text-secondary">Yükleniyor…</p>
      ) : selected ? (
        <>
          <p className={styles.muted} style={{ marginBottom: 8 }}>
            {selected.creator.name} · {relativeTime(selected.created_at)}
          </p>
          <div className={styles.markdown}>
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{selected.content}</ReactMarkdown>
          </div>
        </>
      ) : (
        <p className="text-secondary text-sm">
          Henüz rapor yok. Rapor, görevlerin durumuna bakıp darboğazları ve önerileri özetler. Kendi Gemini API anahtarınızı Ayarlar sayfasından eklemeniz gerekir.
        </p>
      )}
    </Modal>
  );
}

// ─── Aktivite akışı ──────────────────────────────────────────

interface Activity {
  id: number;
  action_type: string;
  details: string | null;
  created_at: string;
  user: { id: number; name: string } | null;
}

export function ActivityModal({ projectId, onClose }: { projectId: number; onClose: () => void }) {
  const [days, setDays] = useState(7);
  const [items, setItems] = useState<Activity[] | null>(null);

  useEffect(() => {
    setItems(null);
    api
      .get<Activity[]>(`/api/projects/${projectId}/activities?days=${days}`)
      .then(setItems)
      .catch((err) => {
        toast.error(errorMessage(err));
        setItems([]);
      });
  }, [projectId, days]);

  return (
    <Modal title="Aktivite akışı" onClose={onClose} width={620}>
      <select className="select select-sm" style={{ width: 'auto', marginBottom: 16 }} value={days} onChange={(e) => setDays(Number(e.target.value))}>
        <option value={1}>Son 24 saat</option>
        <option value={7}>Son 7 gün</option>
        <option value={30}>Son 30 gün</option>
        <option value={365}>Son 1 yıl</option>
      </select>
      {items === null ? (
        <p className="text-secondary">Yükleniyor…</p>
      ) : items.length === 0 ? (
        <p className="text-secondary text-sm">Bu aralıkta kayıt yok.</p>
      ) : (
        <div className={styles.timeline}>
          {items.map((a) => (
            <div key={a.id} className={styles.timelineItem}>
              <span className={styles.timelineDot} />
              <div>
                <div>{a.details}</div>
                <div className={styles.muted}>{formatDate(a.created_at, true)}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}
