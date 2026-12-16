'use client';

import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { AlignLeft, Calendar, CheckSquare, ChevronDown, CircleCheck, Clock, ExternalLink, GitBranch, Hourglass, Link2, Lock, MessageSquare, Plus, Repeat, Tag, Trash2, User, Users, X } from 'lucide-react';
import Avatar from '@/app/components/ui/Avatar';
import { api, errorMessage } from '@/app/lib/client/api';
import { formatDate, fromLocalInput, relativeTime, STATUS_LABELS, PRIORITY_LABELS, toLocalInput } from '@/app/lib/client/format';
import { can, type Access, type Attachment, type Label, type ProjectMember, type ProjectTeam, type Task } from '@/app/lib/client/types';
import { ROLE } from '@/app/lib/roles';
import styles from './kanban.module.css';
import MentionInput, { type MentionPerson } from '@/app/components/ui/MentionInput';
import { encodeMentions, splitMentions } from '@/app/lib/mentions';
import { RECURRENCE_LABELS } from '@/app/lib/recurrence';

interface Props {
  task: Task;
  subtasks: Task[];
  access: Access;
  currentUserId: number;
  members: ProjectMember[];
  teams: ProjectTeam[];
  labels: Label[];
  /** Projedeki üst düzey görevler: bağımlılık seçimi ve canlı durum için */
  projectTasks: Task[];
  onLabelsChange: (labels: Label[]) => void;
  onTaskChange: (task: Task) => void;
  onTaskCreated: (task: Task) => void;
  onDelete: (task: Task) => void;
  onOpenTask: (task: Task) => void;
  onClose: () => void;
}

const LANE: Record<string, string> = {
  todo: 'var(--deep-slate)',
  in_progress: 'var(--deep-erguvan)',
  review: 'var(--deep-saffron)',
  done: 'var(--deep-pine)',
};

const LABEL_COLORS = ['#b8901f', '#3d63a8', '#3f8a64', '#b5483a', '#7a5a93', '#b15a7a', '#6b7a80'];

/** Görev ayrıntı paneli: alanlar yalnızca yetki varsa düzenlenebilir. */
export default function TaskDetailPanel(props: Props) {
  const { task, subtasks, access, currentUserId, members, teams, labels, onTaskChange, onClose } = props;
  const isAssignee = task.assignees.some((a) => a.user_id === currentUserId);
  const canEdit = can(access, 'task.update');
  const canStatus = canEdit || isAssignee;
  const canAssign = can(access, 'task.assign');

  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description ?? '');
  const [editingDesc, setEditingDesc] = useState(false);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [link, setLink] = useState('');
  const [comment, setComment] = useState('');
  const [mentioned, setMentioned] = useState<MentionPerson[]>([]);
  const mentionable = useMemo(
    () => members.filter((m) => m.user.id !== currentUserId).map((m) => ({ id: m.user.id, name: m.user.name })),
    [members, currentUserId],
  );
  const [subtaskTitle, setSubtaskTitle] = useState('');
  const [subtasksOpen, setSubtasksOpen] = useState(true);
  const subtasksDone = subtasks.filter((s) => s.status === 'done').length;
  const [newLabel, setNewLabel] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setTitle(task.title);
    setDescription(task.description ?? '');
  }, [task.id, task.title, task.description]);

  useEffect(() => {
    api.get<Attachment[]>(`/api/attachments?entity_type=task&entity_id=${task.id}`).then(setAttachments).catch(() => setAttachments([]));
  }, [task.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const patch = async (data: Record<string, unknown>) => {
    try {
      onTaskChange(await api.patch<Task>(`/api/tasks/${task.id}`, data));
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  // Bağımlılıklar: durumlar projedeki canlı listeden okunur (sunucudaki kopya eski kalabilir)
  const { projectTasks } = props;
  const liveStatus = (id: number, fallback: string) => projectTasks.find((t) => t.id === id)?.status ?? fallback;
  const blockers = (task.blocked_by ?? []).map(({ depends_on: d }) => ({ ...d, status: liveStatus(d.id, d.status) }));
  const waiting = projectTasks.length
    ? projectTasks.filter((t) => t.blocked_by?.some((b) => b.depends_on.id === task.id))
    : (task.blocking ?? []).map(({ task: w }) => w);
  const dependencyChoices = projectTasks.filter((t) => t.id !== task.id && !blockers.some((b) => b.id === t.id) && !waiting.some((w) => w.id === t.id));
  const openById = (id: number) => {
    const t = projectTasks.find((x) => x.id === id);
    if (t) props.onOpenTask(t);
  };
  const addDependency = async (dependsOnId: number) => {
    try {
      onTaskChange(await api.post<Task>(`/api/tasks/${task.id}/dependencies`, { depends_on_id: dependsOnId }));
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };
  const removeDependency = async (dependsOnId: number) => {
    try {
      onTaskChange(await api.delete<Task>(`/api/tasks/${task.id}/dependencies?depends_on_id=${dependsOnId}`));
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const refresh = async () => onTaskChange(await api.get<Task>(`/api/tasks/${task.id}`));

  const assignable = members.filter(
    (m) => m.project_role_id !== ROLE.VIEWER && m.project_role_id !== ROLE.RESTRICTED && !task.assignees.some((a) => a.user_id === m.user.id),
  );
  const assignableTeams = teams.filter((t) => !task.assigned_teams.some((a) => a.team_id === t.id));
  const unusedLabels = labels.filter((l) => !task.labels.some((tl) => tl.label_id === l.id));

  const addLabel = async (labelId: number) => {
    try {
      await api.post(`/api/tasks/${task.id}/labels`, { label_id: labelId });
      await refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const removeLabel = async (labelId: number) => {
    try {
      await api.delete(`/api/tasks/${task.id}/labels?label_id=${labelId}`);
      await refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const createLabel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim()) return;
    try {
      const color = LABEL_COLORS[labels.length % LABEL_COLORS.length];
      const label = await api.post<Label>(`/api/projects/${task.project_id}/labels`, { name: newLabel.trim(), color });
      props.onLabelsChange([...labels, label]);
      setNewLabel('');
      await addLabel(label.id);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const addLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!link.trim()) return;
    try {
      const url = /^https?:\/\//i.test(link.trim()) ? link.trim() : `https://${link.trim()}`;
      const created = await api.post<Attachment>('/api/attachments', { entity_type: 'task', entity_id: task.id, file_url: url });
      setAttachments([created, ...attachments]);
      setLink('');
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const removeLink = async (id: number) => {
    try {
      await api.delete(`/api/attachments?id=${id}`);
      setAttachments(attachments.filter((a) => a.id !== id));
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const addComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) return;
    setBusy(true);
    try {
      await api.post(`/api/tasks/${task.id}/comments`, { content: encodeMentions(comment.trim(), mentioned) });
      setComment('');
      setMentioned([]);
      await refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const addSubtask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subtaskTitle.trim()) return;
    try {
      const created = await api.post<Task>(`/api/projects/${task.project_id}/tasks`, {
        title: subtaskTitle.trim(),
        parent_task_id: task.id,
        priority: task.priority ?? 'medium',
      });
      props.onTaskCreated(created);
      setSubtaskTitle('');
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const toggleSubtask = async (sub: Task) => {
    try {
      onTaskChange(await api.patch<Task>(`/api/tasks/${sub.id}`, { status: sub.status === 'done' ? 'todo' : 'done' }));
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const linkName = (url: string) => {
    try {
      const u = new URL(url);
      return u.hostname.replace(/^www\./, '') + (u.pathname.length > 1 ? u.pathname : '');
    } catch {
      return url;
    }
  };

  return (
    <div className={styles.detailOverlay} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className={styles.detailPanel} role="dialog" aria-label="Görev ayrıntısı">
        <div className={styles.detailHeader} style={{ ['--lane' as string]: LANE[task.status] ?? 'var(--deep-garnet)' }}>
          <div className={styles.grow}>
            <span className={styles.detailTaskKey}>
              {STATUS_LABELS[task.status as keyof typeof STATUS_LABELS] ?? task.status}, {task.creator.name} oluşturdu, {relativeTime(task.created_at)}
            </span>
            {canEdit ? (
              <input
                className={`input ${styles.detailTitle}`}
                value={title}
                maxLength={200}
                onChange={(e) => setTitle(e.target.value)}
                onBlur={() => title.trim() && title !== task.title && patch({ title: title.trim() })}
                onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
              />
            ) : (
              <h2 className={styles.detailTitle}>{task.title}</h2>
            )}
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {can(access, 'task.delete') && (
              <button className={styles.detailClose} onClick={() => props.onDelete(task)} aria-label="Görevi sil">
                <Trash2 size={16} />
              </button>
            )}
            <button className={styles.detailClose} onClick={onClose} aria-label="Kapat">
              <X size={20} />
            </button>
          </div>
        </div>

        <div className={styles.detailBody}>
          <div className={styles.detailMain}>
              <section className={styles.detailSection}>
                <h4>
                  <AlignLeft size={15} /> Açıklama
                </h4>
                {canEdit && editingDesc ? (
                  <textarea
                    autoFocus
                    className="input textarea"
                    value={description}
                    maxLength={5000}
                    onChange={(e) => setDescription(e.target.value)}
                    onBlur={() => {
                      setEditingDesc(false);
                      if (description !== (task.description ?? '')) patch({ description });
                    }}
                  />
                ) : (
                  <div
                    className={styles.detailDesc}
                    onClick={() => canEdit && setEditingDesc(true)}
                    style={{ cursor: canEdit ? 'text' : 'default', whiteSpace: 'pre-wrap' }}
                  >
                    {task.description || <span className={styles.muted}>{canEdit ? 'Açıklama eklemek için tıklayın…' : 'Açıklama yok'}</span>}
                  </div>
                )}
              </section>

              {task.parent_task_id === null && (
                <section className={styles.detailSection}>
                  <h4>
                    <button
                      type="button"
                      className={styles.subtaskToggle}
                      aria-expanded={subtasksOpen}
                      aria-controls={`subtasks-${task.id}`}
                      onClick={() => setSubtasksOpen((o) => !o)}
                    >
                      <ChevronDown size={16} className={`${styles.subtaskChevron} ${subtasksOpen ? '' : styles.subtaskChevronClosed}`} />
                      <CheckSquare size={15} /> Alt görevler
                      {subtasks.length > 0 && (
                        <span className={styles.subtaskCount}>
                          {subtasksDone}/{subtasks.length}
                        </span>
                      )}
                    </button>
                  </h4>
                  <div id={`subtasks-${task.id}`} hidden={!subtasksOpen}>
                  <div className={styles.subtaskList}>
                    {subtasks.map((sub) => (
                      <div key={sub.id} className={styles.subtaskItem}>
                        <input
                          type="checkbox"
                          checked={sub.status === 'done'}
                          disabled={!(canEdit || sub.assignees.some((a) => a.user_id === currentUserId))}
                          onChange={() => toggleSubtask(sub)}
                          aria-label={`${sub.title} tamamlandı`}
                        />
                        <button className={`${styles.grow} ${sub.status === 'done' ? styles.subtaskDone : ''}`} style={{ textAlign: 'left' }} onClick={() => props.onOpenTask(sub)}>
                          {sub.title}
                        </button>
                      </div>
                    ))}
                    {subtasks.length === 0 && <span className={styles.muted}>Alt görev yok</span>}
                  </div>
                  {can(access, 'task.create') && (
                    <form onSubmit={addSubtask} style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                      <input className="input" style={{ padding: '6px 10px', fontSize: 13 }} placeholder="Alt görev ekle" maxLength={200} value={subtaskTitle} onChange={(e) => setSubtaskTitle(e.target.value)} />
                      <button className="btn btn-secondary btn-sm" disabled={!subtaskTitle.trim()} aria-label="Alt görev ekle">
                        <Plus size={14} />
                      </button>
                    </form>
                  )}
                  </div>
                </section>
              )}

              {task.parent_task_id === null && (canEdit || blockers.length > 0 || waiting.length > 0) && (
                <section className={styles.detailSection}>
                  <h4>
                    <GitBranch size={15} /> Bağımlılıklar
                  </h4>
                  {blockers.length > 0 && (
                    <div className={styles.depGroup}>
                      <small>Önce bitmesi gerekenler</small>
                      {blockers.map((b) => (
                        <div key={b.id} className={`${styles.depItem} ${b.status === 'done' ? styles.depDone : styles.depOpen}`}>
                          <button onClick={() => openById(b.id)}>
                            {b.status === 'done' ? <CircleCheck size={14} /> : <Lock size={14} />}
                            <span>{b.title}</span>
                          </button>
                          {canEdit && (
                            <button className="btn btn-ghost btn-sm" onClick={() => removeDependency(b.id)} aria-label={`"${b.title}" bağımlılığını kaldır`}>
                              <X size={14} />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                  {waiting.length > 0 && (
                    <div className={styles.depGroup}>
                      <small>Bunu bekleyenler</small>
                      {waiting.map((w) => (
                        <div key={w.id} className={styles.depItem}>
                          <button onClick={() => openById(w.id)}>
                            <Hourglass size={14} />
                            <span>{w.title}</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  {canEdit && dependencyChoices.length > 0 && (
                    <select className="select select-sm" value="" onChange={(e) => e.target.value && addDependency(Number(e.target.value))} aria-label="Bağımlılık ekle">
                      <option value="">+ Önce bitmesi gereken görev ekle…</option>
                      {dependencyChoices.map((t) => (
                        <option key={t.id} value={t.id}>{t.title}</option>
                      ))}
                    </select>
                  )}
                </section>
              )}

              <section className={styles.detailSection}>
                <h4>
                  <Link2 size={15} /> Bağlantılar
                </h4>
                {attachments.map((a) => (
                  <div key={a.id} className={styles.listRow}>
                    <ExternalLink size={14} />
                    <div className={styles.grow}>
                      <a href={a.file_url} target="_blank" rel="noopener noreferrer nofollow" className="text-accent" style={{ fontSize: 13, wordBreak: 'break-all' }}>
                        {linkName(a.file_url)}
                      </a>
                      <div className={styles.muted}>{a.uploader.name} · {relativeTime(a.uploaded_at)}</div>
                    </div>
                    {(a.uploaded_by === currentUserId || canEdit) && (
                      <button className="btn btn-ghost btn-sm" onClick={() => removeLink(a.id)} aria-label="Bağlantıyı kaldır">
                        <X size={14} />
                      </button>
                    )}
                  </div>
                ))}
                {attachments.length === 0 && <span className={styles.muted}>Bağlantı yok (Drive, Figma, GitHub…)</span>}
                {can(access, 'attachment.upload') && (
                  <form onSubmit={addLink} style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                    <input className="input" style={{ padding: '6px 10px', fontSize: 13 }} placeholder="https://…" value={link} onChange={(e) => setLink(e.target.value)} />
                    <button className="btn btn-secondary btn-sm" disabled={!link.trim()}>Ekle</button>
                  </form>
                )}
              </section>

              <section className={styles.detailSection}>
                <h4>
                  <MessageSquare size={15} /> Yorumlar ({task.comments.length})
                </h4>
                {can(access, 'comment.create') && (
                  <form onSubmit={addComment} className={styles.commentInput}>
                    <MentionInput
                      value={comment}
                      onChange={setComment}
                      onMention={(p) => setMentioned((list) => [...list, p])}
                      people={mentionable}
                      placeholder="Yorum yaz… (@ ile kişi an)"
                      maxLength={2000}
                      ariaLabel="Yorum"
                    />
                    <button className="btn btn-primary" disabled={busy || !comment.trim()}>Gönder</button>
                  </form>
                )}
                <div className={styles.commentList}>
                  {task.comments.map((c) => (
                    <div key={c.id} className={styles.commentItem}>
                      <Avatar user={c.user} size={28} />
                      <div className={styles.commentContent}>
                        <div className={styles.commentHeader}>
                          <span className={styles.commentUser}>{c.user.name}</span>
                          <span className={styles.commentTime}>{relativeTime(c.created_at)}</span>
                        </div>
                        <p className={styles.commentText}>
                          {splitMentions(c.content).map((seg, i) =>
                            'mention' in seg ? (
                              <span key={i} className={`${styles.mention} ${seg.userId === currentUserId ? styles.mentionMe : ''}`}>@{seg.mention}</span>
                            ) : (
                              seg.text
                            ),
                          )}
                        </p>
                      </div>
                    </div>
                  ))}
                  {task.comments.length === 0 && <span className={styles.muted}>Henüz yorum yok</span>}
                </div>
              </section>
          </div>

          <div className={styles.detailSide}>
            <div className={styles.detailMeta}>
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>
                  <Clock size={14} /> Durum
                </span>
                <select className="select select-sm" aria-label="Durum" value={task.status} disabled={!canStatus} onChange={(e) => patch({ status: e.target.value })}>
                  {Object.entries(STATUS_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </div>
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>
                  <Tag size={14} /> Öncelik
                </span>
                <select className="select select-sm" value={task.priority ?? 'medium'} disabled={!canEdit} onChange={(e) => patch({ priority: e.target.value })}>
                  {Object.entries(PRIORITY_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </div>
              {task.parent_task_id === null && (
                <div className={styles.metaItem}>
                  <span className={styles.metaLabel}>
                    <Repeat size={14} /> Tekrar
                  </span>
                  <select
                    className="select select-sm"
                    value={task.recurrence ?? ''}
                    disabled={!canEdit}
                    onChange={(e) => patch({ recurrence: e.target.value || null })}
                    title="Tamamlanınca bir sonraki kopyası açılır"
                  >
                    <option value="">Tekrarlamaz</option>
                    {Object.entries(RECURRENCE_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>
                </div>
              )}
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>
                  <Calendar size={14} /> Son tarih
                </span>
                {canEdit ? (
                  <input
                    type="datetime-local"
                    className="input"
                    style={{ padding: '4px 8px', fontSize: 13 }}
                    value={toLocalInput(task.due_date)}
                    onChange={(e) => patch({ due_date: fromLocalInput(e.target.value) })}
                  />
                ) : (
                  <span>{task.due_date ? formatDate(task.due_date, true) : '—'}</span>
                )}
              </div>
              {task.completed_at && (
                <div className={styles.metaItem}>
                  <span className={styles.metaLabel}>
                    <CheckSquare size={14} /> Tamamlandı
                  </span>
                  <span>{formatDate(task.completed_at, true)}</span>
                </div>
              )}
            </div>

              <section className={styles.detailSection}>
                <h4>
                  <User size={15} /> Atananlar
                </h4>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                  {task.assignees.map((a) => (
                    <span key={a.user_id} className={styles.chip}>
                      <Avatar user={a.user} size={18} /> {a.user.name}
                      {canAssign && (
                        <button aria-label={`${a.user.name} atamasını kaldır`} onClick={() => patch({ assignees: task.assignees.filter((x) => x.user_id !== a.user_id).map((x) => x.user_id) })}>
                          <X size={12} />
                        </button>
                      )}
                    </span>
                  ))}
                  {task.assigned_teams.map((t) => (
                    <span key={`t${t.team_id}`} className={styles.chip}>
                      <Users size={14} aria-hidden /> {t.team.name}
                      {canAssign && (
                        <button aria-label={`${t.team.name} atamasını kaldır`} onClick={() => patch({ assigned_teams: task.assigned_teams.filter((x) => x.team_id !== t.team_id).map((x) => x.team_id) })}>
                          <X size={12} />
                        </button>
                      )}
                    </span>
                  ))}
                  {task.assignees.length === 0 && task.assigned_teams.length === 0 && <span className={styles.muted}>Kimseye atanmadı</span>}
                </div>
                {canAssign && (
                  <div className="form-row">
                    <select
                      className="select select-sm"
                      value=""
                      onChange={(e) => e.target.value && patch({ assignees: [...task.assignees.map((a) => a.user_id), Number(e.target.value)] })}
                    >
                      <option value="">+ Kişi ata…</option>
                      {assignable.map((m) => (
                        <option key={m.user.id} value={m.user.id}>{m.user.name} ({m.project_role_name})</option>
                      ))}
                    </select>
                    <select
                      className="select select-sm"
                      value=""
                      onChange={(e) => e.target.value && patch({ assigned_teams: [...task.assigned_teams.map((t) => t.team_id), Number(e.target.value)] })}
                    >
                      <option value="">+ Ekip ata…</option>
                      {assignableTeams.map((t) => (
                        <option key={t.id} value={t.id}>{t.name}</option>
                      ))}
                    </select>
                  </div>
                )}
              </section>

              <section className={styles.detailSection}>
                <h4>
                  <Tag size={15} /> Etiketler
                </h4>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: canEdit ? 8 : 0 }}>
                  {task.labels.map(({ label }) => (
                    <span key={label.id} className={styles.chip} style={{ color: label.color ?? undefined }}>
                      {label.name}
                      {canEdit && (
                        <button aria-label={`${label.name} etiketini kaldır`} onClick={() => removeLabel(label.id)}>
                          <X size={12} />
                        </button>
                      )}
                    </span>
                  ))}
                  {task.labels.length === 0 && !canEdit && <span className={styles.muted}>Etiket yok</span>}
                </div>
                {canEdit && (
                  <div className="form-row">
                    {unusedLabels.length > 0 && (
                      <select className="select select-sm" value="" onChange={(e) => e.target.value && addLabel(Number(e.target.value))}>
                        <option value="">+ Etiket ekle…</option>
                        {unusedLabels.map((l) => (
                          <option key={l.id} value={l.id}>{l.name}</option>
                        ))}
                      </select>
                    )}
                    <form onSubmit={createLabel} style={{ display: 'flex', gap: 6, flex: 1 }}>
                      <input className="input" style={{ padding: '6px 10px', fontSize: 13 }} placeholder="Yeni etiket" maxLength={40} value={newLabel} onChange={(e) => setNewLabel(e.target.value)} />
                      <button className="btn btn-secondary btn-sm" disabled={!newLabel.trim()}>Ekle</button>
                    </form>
                  </div>
                )}
              </section>

          </div>
        </div>
      </aside>
    </div>
  );
}
