'use client';

import { useMemo, useState } from 'react';
import { CheckSquare, ChevronDown, MessageSquare, Plus, Lock } from 'lucide-react';
import Avatar from '@/app/components/ui/Avatar';
import { formatDate, isOverdue, PRIORITY_LABELS, STATUS_LABELS } from '@/app/lib/client/format';
import type { Task } from '@/app/lib/client/types';
import { COLUMNS } from './KanbanBoard';
import styles from './project-page.module.css';

interface ViewProps {
  tasks: Task[];
  subtasksByParent: Map<number, Task[]>;
  canAdd: boolean;
  canMove: (task: Task) => boolean;
  onAdd: (status: string) => void;
  onOpen: (task: Task) => void;
  onMove: (task: Task, status: string) => void;
  /** Önündeki görevler bitmediği için başlayamayanlar */
  blockedIds?: Set<number>;
}

/** Satırın kendisine tıklamak görevi açar; durum seçicisi tıklamayı yutmalı. */
const stop = (e: React.SyntheticEvent) => e.stopPropagation();

function StatusPill({ task, canMove, onMove }: { task: Task; canMove: boolean; onMove: (task: Task, status: string) => void }) {
  if (!canMove) return <span className={`${styles.statusPill} ${styles[`pill_${task.status}`]}`}>{STATUS_LABELS[task.status]}</span>;
  return (
    <select
      className={`${styles.statusPill} ${styles[`pill_${task.status}`]}`}
      value={task.status}
      aria-label="Durum"
      onClick={stop}
      onKeyDown={stop}
      onChange={(e) => onMove(task, e.target.value)}
    >
      {COLUMNS.map((c) => (
        <option key={c.status} value={c.status}>
          {c.name}
        </option>
      ))}
    </select>
  );
}

function Row({ task, index, subtasks, canMove, onOpen, onMove, showDate = true, blocked }: {
  blocked?: boolean;
  task: Task;
  index: number;
  subtasks?: Task[];
  canMove: boolean;
  onOpen: (task: Task) => void;
  onMove: (task: Task, status: string) => void;
  showDate?: boolean;
}) {
  const overdue = isOverdue(task);
  const subDone = subtasks?.filter((s) => s.status === 'done').length ?? 0;
  return (
    <div
      role="button"
      tabIndex={0}
      className={`${styles.row} ${styles['prio_' + (task.priority ?? 'medium')]} ${task.status === 'done' ? styles.rowDone : ''}`}
      style={{ '--i': Math.min(index, 12) } as React.CSSProperties}
      onClick={() => onOpen(task)}
      onKeyDown={(e) => e.key === 'Enter' && onOpen(task)}
    >
      <div className={styles.rowMain}>
        <span className={styles.rowTitle}>{task.title}</span>
        {task.labels.length > 0 && (
          <span className={styles.rowLabels}>
            {task.labels.map(({ label }) => (
              <span key={label.id} style={{ background: label.color ?? '#b8901f' }}>
                {label.name}
              </span>
            ))}
          </span>
        )}
      </div>
      <span className={styles.rowMeta}>
        <span className={styles.rowPrio}>{PRIORITY_LABELS[task.priority ?? 'medium']}</span>
        {blocked && (
          <span className={`${styles.rowCount} ${styles.rowBlocked}`} title="Önündeki görevler bitmeden başlayamaz">
            <Lock size={12} /> Bekliyor
          </span>
        )}
        {subtasks && subtasks.length > 0 && (
          <span className={styles.rowCount}>
            <CheckSquare size={12} /> {subDone}/{subtasks.length}
          </span>
        )}
        {task._count.comments > 0 && (
          <span className={styles.rowCount}>
            <MessageSquare size={12} /> {task._count.comments}
          </span>
        )}
      </span>
      <span className={styles.rowPeople}>
        {task.assignees.slice(0, 3).map((a) => (
          <Avatar key={a.user_id} user={a.user} size={26} />
        ))}
      </span>
      {showDate && <span className={`${styles.rowDue} ${overdue ? styles.rowOverdue : ''}`}>{task.due_date ? formatDate(task.due_date) : 'Tarihsiz'}</span>}
      <StatusPill task={task} canMove={canMove} onMove={onMove} />
    </div>
  );
}

/** Durumlara göre gruplanmış, katlanabilir defter görünümü. */
export function TaskListView({ tasks, subtasksByParent, canAdd, canMove, onAdd, onOpen, onMove, blockedIds }: ViewProps) {
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  return (
    <div className={styles.ledger}>
      {COLUMNS.map((col) => {
        const list = tasks.filter((t) => t.status === col.status);
        const isClosed = closed[col.status];
        return (
          <section key={col.status} className={`${styles.group} ${styles[`lane_${col.status}`]}`}>
            <header className={styles.groupHead}>
              <button
                className={styles.groupToggle}
                aria-expanded={!isClosed}
                onClick={() => setClosed((c) => ({ ...c, [col.status]: !c[col.status] }))}
              >
                <ChevronDown size={16} className={`${styles.groupChevron} ${isClosed ? styles.groupChevronClosed : ''}`} />
                <i className={styles.diamond} />
                <h3>{col.name}</h3>
                <span className={styles.groupCount}>{list.length}</span>
              </button>
              {canAdd && (
                <button className={styles.groupAdd} onClick={() => onAdd(col.status)} aria-label={`${col.name} durumuna görev ekle`}>
                  <Plus size={15} /> Ekle
                </button>
              )}
            </header>
            <div className={`${styles.groupBody} ${isClosed ? styles.groupBodyClosed : ''}`}>
              <div className={styles.groupInner}>
                {list.length === 0 && <p className={styles.groupEmpty}>Bu durumda görev yok.</p>}
                {list.map((t, i) => (
                  <Row key={t.id} task={t} index={i} subtasks={subtasksByParent.get(t.id)} canMove={canMove(t)} onOpen={onOpen} onMove={onMove} blocked={blockedIds?.has(t.id)} />
                ))}
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
}

const DAY = 86_400_000;

/** Son tarihe göre dikey zaman ipi: gecikmiş, bugün, bu hafta, sonra, tarihsiz. */
export function TaskTimelineView({ tasks, subtasksByParent, canMove, onOpen, onMove, blockedIds }: ViewProps) {
  const [showDone, setShowDone] = useState(false);

  const buckets = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const t0 = today.getTime();
    const groups = [
      { key: 'overdue', title: 'Gecikmiş', hint: 'Tarihi geçti', items: [] as Task[] },
      { key: 'today', title: 'Bugün', hint: formatDate(today), items: [] as Task[] },
      { key: 'week', title: 'Önümüzdeki 7 gün', hint: '', items: [] as Task[] },
      { key: 'later', title: 'Daha sonra', hint: '', items: [] as Task[] },
      { key: 'none', title: 'Tarihsiz', hint: 'Son tarihi yok', items: [] as Task[] },
    ];
    const done: Task[] = [];
    for (const t of tasks) {
      if (t.status === 'done') {
        done.push(t);
        continue;
      }
      if (!t.due_date) {
        groups[4].items.push(t);
        continue;
      }
      const due = new Date(t.due_date).getTime();
      if (due < t0) groups[0].items.push(t);
      else if (due < t0 + DAY) groups[1].items.push(t);
      else if (due < t0 + 8 * DAY) groups[2].items.push(t);
      else groups[3].items.push(t);
    }
    const byDue = (a: Task, b: Task) => new Date(a.due_date ?? 0).getTime() - new Date(b.due_date ?? 0).getTime();
    groups.forEach((g) => g.key !== 'none' && g.items.sort(byDue));
    return { groups: groups.filter((g) => g.items.length > 0), done };
  }, [tasks]);

  const dateBlock = (t: Task) => {
    if (!t.due_date) return <span className={styles.dateBlock}>—</span>;
    const d = new Date(t.due_date);
    return (
      <span className={styles.dateBlock}>
        <b>{d.toLocaleDateString('tr-TR', { day: 'numeric', timeZone: 'Europe/Istanbul' })}</b>
        {d.toLocaleDateString('tr-TR', { month: 'short', timeZone: 'Europe/Istanbul' })}
      </span>
    );
  };

  let index = 0;
  return (
    <div className={styles.thread}>
      {buckets.groups.length === 0 && <p className={styles.groupEmpty}>Açık görev yok. Hepsi tamamlanmış.</p>}
      {buckets.groups.map((g) => (
        <section key={g.key} className={`${styles.knot} ${styles[`knot_${g.key}`]}`}>
          <header className={styles.knotHead}>
            <i className={styles.knotMark} />
            <h3>{g.title}</h3>
            {g.hint && <span>{g.hint}</span>}
            <span className={styles.groupCount}>{g.items.length}</span>
          </header>
          {g.items.map((t) => (
            <div key={t.id} className={styles.bead} style={{ '--i': Math.min(index++, 12) } as React.CSSProperties}>
              {dateBlock(t)}
              <Row task={t} index={0} subtasks={subtasksByParent.get(t.id)} canMove={canMove(t)} onOpen={onOpen} onMove={onMove} showDate={false} blocked={blockedIds?.has(t.id)} />
            </div>
          ))}
        </section>
      ))}
      {buckets.done.length > 0 && (
        <section className={`${styles.knot} ${styles.knot_done}`}>
          <header className={styles.knotHead}>
            <i className={styles.knotMark} />
            <button className={styles.groupToggle} onClick={() => setShowDone((v) => !v)} aria-expanded={showDone}>
              <h3>Tamamlananlar</h3>
              <ChevronDown size={16} className={`${styles.groupChevron} ${showDone ? '' : styles.groupChevronClosed}`} />
            </button>
            <span className={styles.groupCount}>{buckets.done.length}</span>
          </header>
          {showDone &&
            buckets.done.map((t, i) => (
              <div key={t.id} className={styles.bead} style={{ '--i': Math.min(i, 12) } as React.CSSProperties}>
                {dateBlock(t)}
                <Row task={t} index={0} subtasks={subtasksByParent.get(t.id)} canMove={canMove(t)} onOpen={onOpen} onMove={onMove} showDate={false} blocked={blockedIds?.has(t.id)} />
              </div>
            ))}
        </section>
      )}
    </div>
  );
}
