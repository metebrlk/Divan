'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { Calendar, FolderKanban, MessageSquare, NotebookPen, Pencil, Plus, Sparkles, Trash2, Users, X } from 'lucide-react';
import TopBar from '@/app/components/layout/TopBar/TopBar';
import PageHero from '@/app/components/ui/PageHero';
import Modal from '@/app/components/ui/Modal';
import Avatar from '@/app/components/ui/Avatar';
import { useConfirm } from '@/app/components/ui/ConfirmDialog';
import { api, errorMessage } from '@/app/lib/client/api';
import { useCurrentUser } from '@/app/lib/client/user';
import { formatDate, formatTime, fromLocalInput, relativeTime, toLocalInput } from '@/app/lib/client/format';
import type { Meeting, ProjectListItem, TeamListItem } from '@/app/lib/client/types';
import styles from './meetings.module.css';

function MeetingsView() {
  const { user } = useCurrentUser();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [meetings, setMeetings] = useState<Meeting[] | null>(() => api.peek<Meeting[]>('/api/meetings') ?? null);
  const [teams, setTeams] = useState<TeamListItem[]>(() => api.peek<TeamListItem[]>('/api/teams') ?? []);
  const [projects, setProjects] = useState<ProjectListItem[]>(() => api.peek<ProjectListItem[]>('/api/projects') ?? []);
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');
  const [creating, setCreating] = useState(false);
  const selectedId = Number(searchParams.get('id')) || null;

  useEffect(() => {
    Promise.all([
      api.get<Meeting[]>('/api/meetings'),
      api.get<TeamListItem[]>('/api/teams'),
      api.get<ProjectListItem[]>('/api/projects'),
    ])
      .then(([m, t, p]) => {
        setMeetings(m);
        setTeams(t);
        setProjects(p);
      })
      .catch((err) => toast.error(errorMessage(err)));
  }, []);

  const open = useCallback((id: number | null) => router.replace(id ? `/meetings?id=${id}` : '/meetings', { scroll: false }), [router]);

  const [now] = useState(() => Date.now());
  const list = useMemo(() => {
    const all = meetings ?? [];
    return tab === 'upcoming'
      ? all.filter((m) => new Date(m.date).getTime() >= now - 3600e3)
      : all.filter((m) => new Date(m.date).getTime() < now - 3600e3).reverse();
  }, [meetings, tab, now]);

  const creatableTeams = teams.filter((t) => t.my_permissions.includes('meeting.create'));
  const creatableProjects = projects.filter((p) => p.my_permissions.includes('meeting.create'));
  const selected = meetings?.find((m) => m.id === selectedId) ?? null;

  const upsert = (m: Meeting) =>
    setMeetings((prev) =>
      [...(prev ?? []).filter((x) => x.id !== m.id), m].sort((a, b) => +new Date(a.date) - +new Date(b.date)),
    );

  return (
    <>
      <TopBar title="Toplantılar" />
      <PageHero
        title="Toplantılar"
        subtitle="Davet edildiğin ve düzenlediğin toplantılar."
        actions={(creatableTeams.length > 0 || creatableProjects.length > 0) && (
            <button className="btn btn-primary" onClick={() => setCreating(true)}><Plus size={18} /> Toplantı planla</button>
          )}
        overlap={list.length > 0}
      >
        <div className="hero-tabs" role="tablist" aria-label="Toplantı zamanı">
          <button role="tab" aria-selected={tab === 'upcoming'} onClick={() => setTab('upcoming')}>Yaklaşan</button>
          <button role="tab" aria-selected={tab === 'past'} onClick={() => setTab('past')}>Geçmiş</button>
        </div>
      </PageHero>
      <div className="page-container">
        {meetings === null ? (
          <p className="text-secondary">Yükleniyor…</p>
        ) : list.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon"><Calendar size={32} /></div>
            <div className="empty-state-title">{tab === 'upcoming' ? 'Yaklaşan toplantı yok' : 'Geçmiş toplantı yok'}</div>
            <p className="empty-state-desc">Toplantı planladığınızda katılımcılara bildirim gider.</p>
          </div>
        ) : (
          <div className={styles.grid}>
            {list.map((m) => {
              const d = new Date(m.date);
              return (
                <button key={m.id} className={styles.card} onClick={() => open(m.id)}>
                  <div className={styles.dateBox}>
                    <span>{d.toLocaleDateString('tr-TR', { weekday: 'long' })}</span>
                    <strong>{d.getDate()}</strong>
                    <span>{d.toLocaleDateString('tr-TR', { month: 'long' })}</span>
                    <em>{formatTime(m.date)}</em>
                  </div>
                  <div className={styles.cardMain}>
                    <div className={styles.title}>{m.title}</div>
                    {m.description && <div className={styles.desc}>{m.description}</div>}
                    <div className={styles.meta}>
                      {m.project && <span><FolderKanban size={13} /> {m.project.name}</span>}
                      <span><Users size={13} /> {m.participants.length} katılımcı</span>
                      {m._count.comments > 0 && <span><MessageSquare size={13} /> {m._count.comments}</span>}
                    </div>
                    <div className={styles.organizer}>Düzenleyen: {m.creator.name}</div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {creating && (
        <CreateMeetingModal
          teams={creatableTeams}
          projects={creatableProjects}
          onCreated={(m) => {
            upsert(m);
            setTab('upcoming');
          }}
          onClose={() => setCreating(false)}
        />
      )}

      {selected && user && (
        <MeetingPanel
          meeting={selected}
          currentUserId={user.id}
          teams={creatableTeams}
          projects={creatableProjects}
          onChange={upsert}
          onDeleted={(id) => {
            setMeetings((prev) => (prev ?? []).filter((m) => m.id !== id));
            open(null);
          }}
          onClose={() => open(null)}
        />
      )}
      {selectedId && meetings && !selected && <NotFoundToast onDone={() => open(null)} />}
    </>
  );
}

function NotFoundToast({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    toast.error('Toplantı bulunamadı ya da silinmiş.');
    onDone();
  }, [onDone]);
  return null;
}

function TargetPicker({
  teams,
  projects,
  teamIds,
  projectIds,
  setTeamIds,
  setProjectIds,
}: {
  teams: TeamListItem[];
  projects: ProjectListItem[];
  teamIds: number[];
  projectIds: number[];
  setTeamIds: (ids: number[]) => void;
  setProjectIds: (ids: number[]) => void;
}) {
  const toggle = (list: number[], id: number) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  return (
    <div className="form-row">
      <div className="input-group">
        <span className="input-label">Ekipler (tüm üyeler)</span>
        <div className={styles.checkList}>
          {teams.length === 0 && <span className="text-xs text-tertiary">Uygun ekip yok</span>}
          {teams.map((t) => (
            <label key={t.id}>
              <input type="checkbox" checked={teamIds.includes(t.id)} onChange={() => setTeamIds(toggle(teamIds, t.id))} /> {t.name}
            </label>
          ))}
        </div>
      </div>
      <div className="input-group">
        <span className="input-label">Projeler (proje üyeleri)</span>
        <div className={styles.checkList}>
          {projects.length === 0 && <span className="text-xs text-tertiary">Uygun proje yok</span>}
          {projects.map((p) => (
            <label key={p.id}>
              <input type="checkbox" checked={projectIds.includes(p.id)} onChange={() => setProjectIds(toggle(projectIds, p.id))} /> {p.name}
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}

function CreateMeetingModal({
  teams,
  projects,
  onCreated,
  onClose,
}: {
  teams: TeamListItem[];
  projects: ProjectListItem[];
  onCreated: (m: Meeting) => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState('');
  const [teamIds, setTeamIds] = useState<number[]>([]);
  const [projectIds, setProjectIds] = useState<number[]>([]);
  const [onlyManagers, setOnlyManagers] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (teamIds.length === 0 && projectIds.length === 0) {
      toast.error('En az bir ekip ya da proje seçin.');
      return;
    }
    setBusy(true);
    try {
      const meeting = await api.post<Meeting>('/api/meetings', {
        title,
        description,
        date: fromLocalInput(date),
        team_ids: teamIds,
        project_ids: projectIds,
        notify_only_managers: onlyManagers,
      });
      onCreated({ ...meeting, my_notes: '' });
      toast.success(`Toplantı planlandı, ${meeting.participants.length} kişi davet edildi.`);
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Toplantı planla" onClose={onClose} width={620}>
      <form onSubmit={submit}>
        <div className="input-group">
          <label className="input-label" htmlFor="m-title">Başlık</label>
          <input id="m-title" className="input" required maxLength={200} autoFocus value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div className="input-group">
          <label className="input-label" htmlFor="m-date">Tarih ve saat</label>
          <input id="m-date" type="datetime-local" className="input" required value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div className="input-group">
          <label className="input-label" htmlFor="m-desc">Gündem</label>
          <textarea id="m-desc" className="input textarea" maxLength={5000} value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <TargetPicker teams={teams} projects={projects} teamIds={teamIds} projectIds={projectIds} setTeamIds={setTeamIds} setProjectIds={setProjectIds} />
        <label className="text-sm text-secondary" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input type="checkbox" checked={onlyManagers} onChange={(e) => setOnlyManagers(e.target.checked)} /> Yalnızca yöneticileri davet et
        </label>
        <div className="modal-footer" style={{ padding: '16px 0 0' }}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Vazgeç</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Kaydediliyor…' : 'Planla'}</button>
        </div>
      </form>
    </Modal>
  );
}

function MeetingPanel({
  meeting,
  currentUserId,
  teams,
  projects,
  onChange,
  onDeleted,
  onClose,
}: {
  meeting: Meeting;
  currentUserId: number;
  teams: TeamListItem[];
  projects: ProjectListItem[];
  onChange: (m: Meeting) => void;
  onDeleted: (id: number) => void;
  onClose: () => void;
}) {
  const [confirm, confirmDialog] = useConfirm();
  const isCreator = meeting.created_by === currentUserId;
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(meeting.title);
  const [description, setDescription] = useState(meeting.description ?? '');
  const [date, setDate] = useState(toLocalInput(meeting.date));
  const [teamIds, setTeamIds] = useState<number[]>([]);
  const [projectIds, setProjectIds] = useState<number[]>([]);
  const [comment, setComment] = useState('');
  const [notes, setNotes] = useState(meeting.my_notes);
  const [savedNotes, setSavedNotes] = useState(meeting.my_notes);
  const [aiBusy, setAiBusy] = useState(false);
  const isParticipant = meeting.participants.some((p) => p.user_id === currentUserId);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const save = async () => {
    try {
      const updated = await api.put<Meeting>(`/api/meetings/${meeting.id}`, {
        title,
        description,
        date: fromLocalInput(date),
        new_team_ids: teamIds,
        new_project_ids: projectIds,
      });
      onChange(updated);
      setEditing(false);
      setTeamIds([]);
      setProjectIds([]);
      toast.success('Toplantı güncellendi');
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const remove = async () => {
    if (!(await confirm({ title: 'Toplantıyı sil', message: `"${meeting.title}" ve notları silinecek.`, confirmText: 'Sil' }))) return;
    try {
      await api.delete(`/api/meetings/${meeting.id}`);
      toast.success('Toplantı silindi');
      onDeleted(meeting.id);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const addComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) return;
    try {
      await api.post(`/api/meetings/${meeting.id}/comments`, { content: comment.trim() });
      setComment('');
      onChange({ ...(await api.get<Meeting>(`/api/meetings/${meeting.id}`)) });
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const saveNotes = async () => {
    if (notes === savedNotes) return;
    try {
      await api.post('/api/meetings/notes', { meeting_id: meeting.id, personal_notes: notes });
      setSavedNotes(notes);
      onChange({ ...meeting, my_notes: notes });
      toast.success('Notunuz kaydedildi');
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const extractTasks = async () => {
    await saveNotes();
    setAiBusy(true);
    try {
      const res = await api.post<{ count: number; projectId: number }>('/api/ai/meeting-tasks', { meetingId: meeting.id }, { timeoutMs: 70_000 });
      toast.success(
        (t) => (
          <span>
            {res.count} görev oluşturuldu.{' '}
            <Link href={`/projects/${res.projectId}`} onClick={() => toast.dismiss(t.id)} className="text-accent">Panoya git</Link>
          </span>
        ),
        { duration: 6000 },
      );
    } catch (err) {
      toast.error(errorMessage(err), { duration: 6000 });
    } finally {
      setAiBusy(false);
    }
  };

  return (
    <div className={styles.overlay} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className={styles.panel} role="dialog" aria-label="Toplantı ayrıntısı">
        <div className={styles.panelHeader}>
          <div style={{ flex: 1, minWidth: 0 }}>
            {editing ? (
              <input className="input" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} />
            ) : (
              <h2>{meeting.title}</h2>
            )}
            <div className="text-xs text-tertiary" style={{ marginTop: 4 }}>
              {meeting.creator.name} düzenledi{meeting.project && ` · ${meeting.project.name}`}
            </div>
          </div>
          {isCreator && !editing && (
            <>
              <button className="btn btn-ghost btn-sm" onClick={() => setEditing(true)} aria-label="Düzenle"><Pencil size={16} /></button>
              <button className="btn btn-ghost btn-sm text-danger" onClick={remove} aria-label="Sil"><Trash2 size={16} /></button>
            </>
          )}
          <button className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Kapat"><X size={18} /></button>
        </div>

        <div className={styles.panelBody}>
          {editing ? (
            <section className={styles.section}>
              <div className="input-group">
                <label className="input-label" htmlFor="e-date">Tarih ve saat</label>
                <input id="e-date" type="datetime-local" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
              </div>
              <div className="input-group">
                <label className="input-label" htmlFor="e-desc">Gündem</label>
                <textarea id="e-desc" className="input textarea" value={description} onChange={(e) => setDescription(e.target.value)} />
              </div>
              <p className="text-xs text-tertiary" style={{ marginBottom: 8 }}>Katılımcı eklemek için ekip ya da proje seçin; mevcut katılımcılar korunur.</p>
              <TargetPicker teams={teams} projects={projects} teamIds={teamIds} projectIds={projectIds} setTeamIds={setTeamIds} setProjectIds={setProjectIds} />
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <button className="btn btn-secondary" onClick={() => setEditing(false)}>Vazgeç</button>
                <button className="btn btn-primary" onClick={save}>Kaydet</button>
              </div>
            </section>
          ) : (
            <>
              <section className={styles.section}>
                <h4><Calendar size={14} /> Zaman</h4>
                <div>{formatDate(meeting.date, true)} <span className="text-tertiary text-sm">({relativeTime(meeting.date)})</span></div>
              </section>
              {meeting.description && (
                <section className={styles.section}>
                  <h4>Gündem</h4>
                  <p className="text-sm text-secondary" style={{ whiteSpace: 'pre-wrap' }}>{meeting.description}</p>
                </section>
              )}
            </>
          )}

          <section className={styles.section}>
            <h4><Users size={14} /> Katılımcılar ({meeting.participants.length})</h4>
            <div className={styles.people}>
              {meeting.participants.map((p) => (
                <span key={p.user_id} className={styles.person}>
                  <Avatar user={p.user} size={22} /> {p.user.name}
                </span>
              ))}
            </div>
          </section>

          {isParticipant && (
            <section className={styles.section}>
              <h4><NotebookPen size={14} /> Kişisel notum</h4>
              <textarea
                className="input textarea"
                rows={4}
                placeholder="Yalnızca sizin göreceğiniz notlar"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                onBlur={saveNotes}
              />
            </section>
          )}

          {meeting.project && (
            <section className={styles.aiBox}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                <span>Gündem, ortak notlar ve kendi notunuzdan aksiyon maddelerini çıkarıp &quot;{meeting.project.name}&quot; panosuna görev olarak ekler.</span>
                <button className="btn btn-primary btn-sm" onClick={extractTasks} disabled={aiBusy}>
                  <Sparkles size={14} className={aiBusy ? 'spin' : undefined} /> {aiBusy ? 'Çıkarılıyor…' : 'Görevleri çıkar'}
                </button>
              </div>
            </section>
          )}

          <section className={styles.section}>
            <h4><MessageSquare size={14} /> Ortak notlar ({meeting.comments.length})</h4>
            <form onSubmit={addComment} style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
              <input className="input" placeholder="Karar, not ya da aksiyon yazın" maxLength={5000} value={comment} onChange={(e) => setComment(e.target.value)} />
              <button className="btn btn-primary btn-sm" disabled={!comment.trim()}>Ekle</button>
            </form>
            {meeting.comments.map((c) => (
              <div key={c.id} className={styles.comment}>
                <Avatar user={c.user} size={28} />
                <div>
                  <div className={styles.commentHead}>
                    <strong>{c.user.name}</strong>
                    <span>{relativeTime(c.created_at)}</span>
                  </div>
                  <div style={{ whiteSpace: 'pre-wrap' }}>{c.content}</div>
                </div>
              </div>
            ))}
          </section>
        </div>
      </aside>
      {confirmDialog}
    </div>
  );
}

export default function MeetingsPage() {
  return (
    <Suspense>
      <MeetingsView />
    </Suspense>
  );
}
