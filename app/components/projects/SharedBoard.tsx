'use client';

import { COLUMNS, TaskCard } from './KanbanBoard';
import type { Task } from '@/app/lib/client/types';
import styles from './kanban.module.css';

export interface SharedTask {
  id: number;
  parent_task_id: number | null;
  title: string;
  status: string;
  priority: string | null;
  due_date: string | null;
  recurrence: string | null;
  labels: { label: { id: number; name: string; color: string | null } }[];
  assignees: { user_id: number; user: { id: number; name: string } }[];
}

/** Paylaşılan sayfadaki salt okunur pano: aynı kartlar, sürükleme ve ayrıntı yok. */
export default function SharedBoard({ tasks }: { tasks: SharedTask[] }) {
  // TaskCard tam görev biçimi bekler; paylaşımda olmayan alanlar boş geçilir
  const asTask = (t: SharedTask) =>
    ({
      ...t,
      labels: t.labels.map((l) => ({ label_id: l.label.id, label: l.label })),
      assigned_teams: [],
      _count: { comments: 0 },
    }) as unknown as Task;

  const top = tasks.filter((t) => t.parent_task_id === null);
  const subs = (id: number) => tasks.filter((t) => t.parent_task_id === id).map(asTask);

  return (
    <div className={styles.boardContainer}>
      <div className={styles.board}>
        {COLUMNS.map((col) => {
          const list = top.filter((t) => t.status === col.status);
          return (
            <div key={col.status} className={styles.column} style={{ '--lane': col.color } as React.CSSProperties}>
              <div className={styles.columnHeader}>
                <span className={styles.columnCount}>{list.length}</span>
                <h3 className={styles.columnTitle}>{col.name}</h3>
                <span className={styles.columnAddBtn} aria-hidden />
              </div>
              <div className={styles.columnTasks}>
                {list.map((t) => (
                  <TaskCard key={t.id} task={asTask(t)} subtasks={subs(t.id)} static />
                ))}
                {list.length === 0 && <div className={styles.emptyColumn}>Görev yok</div>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
