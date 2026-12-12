'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { AlertTriangle, Calendar, CheckCircle2, Clock, ListTodo, Pin, Plus, StickyNote, Trash2 } from 'lucide-react';
import TopBar from '@/app/components/layout/TopBar/TopBar';
import Modal from '@/app/components/ui/Modal';
import { useConfirm } from '@/app/components/ui/ConfirmDialog';
import { api, errorMessage } from '@/app/lib/client/api';
import { useCurrentUser } from '@/app/lib/client/user';
import { formatDate, formatTime, isOverdue, PRIORITY_LABELS, STATUS_LABELS } from '@/app/lib/client/format';
import type { Meeting, Task } from '@/app/lib/client/types';
import styles from './dashboard.module.css';

interface Note {
  id: number;
  title: string;
  content: string;
  color: string | null;
  pinned: boolean;
  created_at: string;
  meeting: { id: number; title: string } | null;
}

const NOTE_COLORS = ['#d4a72c', '#3b82f6', '#10b981', '#ef4444', '#8b5cf6', '#ec4899'];
const PRIORITY_ORDER: Record<string, number> = { urgent: 0, high: 1, medium: 2, low: 3 };

function greeting() {
  const h = new Date().getHours();
  if (h < 6) return 'İyi geceler';
  if (h < 12) return 'Günaydın';
  if (h < 18) return 'İyi günler';
  return 'İyi akşamlar';
}

export default function DashboardPage() {
  const { user } = useCurrentUser();
  const [tasks, setTasks] = useState<Task[] | null>(null);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [sort, setSort] = useState<'priority' | 'date'>('priority');
  const [showDone, setShowDone] = useState(false);
  const [editing, setEditing] = useState<Partial<Note> | null>(null);

  useEffect(() => {
    Promise.all([api.get<Task[]>('/api/tasks'), api.get<Meeting[]>('/api/meetings'), api.get<Note[]>('/api/notes')])
      .then(([t, m, n]) => {
        setTasks(t);
        setMeetings(m);
        setNotes(n);
      })
      .catch((err) => toast.error(errorMessage(err)));
  }, []);

  const [now] = useState(() => Date.now());
  const open = (tasks ?? []).filter((t) => t.status !== 'done');
  const overdue = open.filter(isOverdue);
  const weekAhead = open.filter((t) => t.due_date && !isOverdue(t) && new Date(t.due_date).getTime() < now + 7 * 864e5);
  const upcoming = meetings.filter((m) => new Date(m.date).getTime() > now - 3600e3).slice(0, 6);

  const shownTasks = useMemo(() => {
    const list = (tasks ?? []).filter((t) => showDone || t.status !== 'done');
    const due = (t: Task) => (t.due_date ? new Date(t.due_date).getTime() : Infinity);
    return [...list].sort((a, b) =>
      sort === 'priority'
        ? (PRIORITY_ORDER[a.priority ?? 'medium'] - PRIORITY_ORDER[b.priority ?? 'medium']) || due(a) - due(b)
        : due(a) - due(b),
    );
  }, [tasks, sort, showDone]);

  const stats = [
    { label: 'Açık görev', value: open.length, icon: <ListTodo size={20} />, color: '#3b82f6' },
    { label: 'Geciken', value: overdue.length, icon: <AlertTriangle size={20} />, color: '#ef4444' },
    { label: 'Bu hafta teslim', value: weekAhead.length, icon: <Clock size={20} />, color: '#f59e0b' },
    { label: 'Yaklaşan toplantı', value: upcoming.length, icon: <Calendar size={20} />, color: '#10b981' },
  ];

  return (
    <>
      <TopBar title="Ana sayfa" />
      <div className="page-container">
        <div className={styles.greeting}>
          <h2>{greeting()}{user ? `, ${user.name.split(' ')[0]}` : ''}</h2>
          <p>{overdue.length > 0 ? `${overdue.length} görevin süresi geçti, önce onlara bakmak isteyebilirsin.` : 'Bugün için geciken bir işin yok.'}</p>
        </div>

        <div className={styles.stats}>
          {stats.map((s) => (
            <div key={s.label} className={styles.stat}>
              <div className={styles.statIcon} style={{ background: `${s.color}1f`, color: s.color }}>{s.icon}</div>
              <div>
                <div className={styles.statValue}>{tasks ? s.value : '–'}</div>
                <div className={styles.statLabel}>{s.label}</div>
              </div>
            </div>
          ))}
        </div>

        <div className={styles.grid}>
          <div className={styles.column}>
            <section className={styles.card}>
              <div className={styles.cardHeader}>
                <h3>
                  <ListTodo size={16} /> Görevlerim <span className={styles.count}>{shownTasks.length}</span>
                </h3>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <label className="text-xs text-secondary" style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                    <input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} /> Bitenler
                  </label>
                  <div className={styles.segmented}>
                    <button className={sort === 'priority' ? styles.active : ''} onClick={() => setSort('priority')}>Öncelik</button>
                    <button className={sort === 'date' ? styles.active : ''} onClick={() => setSort('date')}>Tarih</button>
                  </div>
                </div>
              </div>
              <div className={styles.list}>
                {tasks === null && <div className={styles.empty}>Yükleniyor…</div>}
                {tasks && shownTasks.length === 0 && (
                  <div className={styles.empty}>
                    <CheckCircle2 size={28} style={{ marginBottom: 6 }} />
                    <div>Sana atanmış açık görev yok.</div>
                  </div>
                )}
                {shownTasks.map((t) => (
                  <Link key={t.id} href={`/projects/${t.project_id}?taskId=${t.id}`} className={styles.row}>
                    <span
                      className={`priority-dot priority-${t.priority ?? 'medium'}`}
                      title={PRIORITY_LABELS[t.priority ?? 'medium']}
                    />
                    <div className={styles.rowMain}>
                      <div className={styles.rowTitle} style={t.status === 'done' ? { textDecoration: 'line-through', opacity: 0.6 } : undefined}>
                        {t.title}
                      </div>
                      <div className={styles.rowMeta}>
                        <span>{t.project.name}</span>
                        <span>{STATUS_LABELS[t.status]}</span>
                        {t.due_date && <span className={isOverdue(t) ? styles.overdue : ''}>{formatDate(t.due_date, true)}</span>}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          </div>

          <div className={styles.column}>
            <section className={styles.card}>
              <div className={styles.cardHeader}>
                <h3>
                  <Calendar size={16} /> Yaklaşan toplantılar
                </h3>
                <Link href="/meetings" className="text-xs text-accent">Tümü</Link>
              </div>
              {upcoming.length === 0 ? (
                <div className={styles.empty}>Planlanmış toplantı yok.</div>
              ) : (
                upcoming.map((m) => {
                  const d = new Date(m.date);
                  return (
                    <Link key={m.id} href={`/meetings?id=${m.id}`} className={styles.row}>
                      <div className={styles.dateBox}>
                        <strong>{d.getDate()}</strong>
                        {d.toLocaleDateString('tr-TR', { month: 'short' })}
                      </div>
                      <div className={styles.rowMain}>
                        <div className={styles.rowTitle}>{m.title}</div>
                        <div className={styles.rowMeta}>
                          <span>{formatTime(m.date)}</span>
                          {m.project && <span>{m.project.name}</span>}
                          <span>{m.participants.length} katılımcı</span>
                        </div>
                      </div>
                    </Link>
                  );
                })
              )}
            </section>

            <NotesCard notes={notes} setNotes={setNotes} meetings={meetings} editing={editing} setEditing={setEditing} />
          </div>
        </div>
      </div>
    </>
  );
}

function NotesCard({
  notes,
  setNotes,
  meetings,
  editing,
  setEditing,
}: {
  notes: Note[];
  setNotes: React.Dispatch<React.SetStateAction<Note[]>>;
  meetings: Meeting[];
  editing: Partial<Note> | null;
  setEditing: (n: Partial<Note> | null) => void;
}) {
  const [confirm, confirmDialog] = useConfirm();
  const [busy, setBusy] = useState(false);

  const sortNotes = (list: Note[]) =>
    [...list].sort((a, b) => Number(b.pinned) - Number(a.pinned) || +new Date(b.created_at) - +new Date(a.created_at));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setBusy(true);
    const body = {
      title: editing.title,
      content: editing.content,
      color: editing.color ?? null,
      meeting_id: editing.meeting?.id ?? null,
    };
    try {
      const saved = editing.id
        ? await api.patch<Note>('/api/notes', { id: editing.id, ...body })
        : await api.post<Note>('/api/notes', body);
      setNotes((prev) => sortNotes([saved, ...prev.filter((n) => n.id !== saved.id)]));
      setEditing(null);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const togglePin = async (note: Note) => {
    try {
      const saved = await api.patch<Note>('/api/notes', { id: note.id, pinned: !note.pinned });
      setNotes((prev) => sortNotes(prev.map((n) => (n.id === saved.id ? saved : n))));
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const remove = async (note: Note) => {
    if (!(await confirm({ title: 'Notu sil', message: `"${note.title}" silinecek.`, confirmText: 'Sil' }))) return;
    try {
      await api.delete(`/api/notes?id=${note.id}`);
      setNotes((prev) => prev.filter((n) => n.id !== note.id));
      setEditing(null);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <section className={styles.card}>
      <div className={styles.cardHeader}>
        <h3>
          <StickyNote size={16} /> Notlarım <span className={styles.count}>{notes.length}</span>
        </h3>
        <button className="btn btn-secondary btn-sm" onClick={() => setEditing({ title: '', content: '', color: null })}>
          <Plus size={14} /> Not
        </button>
      </div>
      {notes.length === 0 ? (
        <div className={styles.empty}>Kendine not al: yalnızca sen görürsün.</div>
      ) : (
        <div className={styles.notes}>
          {notes.map((n) => (
            <button
              key={n.id}
              className={styles.note}
              style={{ '--note-color': n.color ?? undefined } as React.CSSProperties}
              onClick={() => setEditing(n)}
            >
              <div className={styles.noteTitle}>
                {n.pinned && <Pin size={12} />} {n.title}
              </div>
              <div className={styles.noteBody}>{n.content}</div>
              <div className={styles.noteFooter}>
                {formatDate(n.created_at)}
                {n.meeting && ` · ${n.meeting.title}`}
              </div>
            </button>
          ))}
        </div>
      )}

      {editing && (
        <Modal title={editing.id ? 'Notu düzenle' : 'Yeni not'} onClose={() => setEditing(null)}>
          <form onSubmit={save}>
            <div className="input-group">
              <label className="input-label" htmlFor="note-title">Başlık</label>
              <input id="note-title" className="input" required maxLength={200} value={editing.title ?? ''} onChange={(e) => setEditing({ ...editing, title: e.target.value })} />
            </div>
            <div className="input-group">
              <label className="input-label" htmlFor="note-content">Not</label>
              <textarea id="note-content" className="input textarea" required rows={6} maxLength={10000} value={editing.content ?? ''} onChange={(e) => setEditing({ ...editing, content: e.target.value })} />
            </div>
            <div className="form-row">
              <div className="input-group">
                <span className="input-label">Renk</span>
                <div className={styles.colors}>
                  <button type="button" aria-label="Renksiz" className={`${styles.colorDot} ${!editing.color ? styles.colorDotActive : ''}`} style={{ background: 'var(--bg-surface-hover)' }} onClick={() => setEditing({ ...editing, color: null })} />
                  {NOTE_COLORS.map((c) => (
                    <button type="button" key={c} aria-label={c} className={`${styles.colorDot} ${editing.color === c ? styles.colorDotActive : ''}`} style={{ background: c }} onClick={() => setEditing({ ...editing, color: c })} />
                  ))}
                </div>
              </div>
              <div className="input-group">
                <label className="input-label" htmlFor="note-meeting">Toplantı (isteğe bağlı)</label>
                <select
                  id="note-meeting"
                  className="select"
                  value={editing.meeting?.id ?? ''}
                  onChange={(e) => {
                    const m = meetings.find((x) => x.id === Number(e.target.value));
                    setEditing({ ...editing, meeting: m ? { id: m.id, title: m.title } : null });
                  }}
                >
                  <option value="">Yok</option>
                  {meetings.map((m) => (
                    <option key={m.id} value={m.id}>{m.title} · {formatDate(m.date)}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="modal-footer" style={{ padding: '16px 0 0', justifyContent: 'space-between' }}>
              {editing.id ? (
                <div style={{ display: 'flex', gap: 4 }}>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => togglePin(editing as Note).then(() => setEditing(null))}>
                    <Pin size={14} /> {editing.pinned ? 'Sabitlemeyi kaldır' : 'Sabitle'}
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm text-danger" onClick={() => remove(editing as Note)} aria-label="Notu sil">
                    <Trash2 size={14} />
                  </button>
                </div>
              ) : (
                <span />
              )}
              <button className="btn btn-primary" disabled={busy}>Kaydet</button>
            </div>
          </form>
        </Modal>
      )}
      {confirmDialog}
    </section>
  );
}
