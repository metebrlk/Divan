'use client';

import { useState } from 'react';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  KeyboardSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { CheckSquare, ChevronDown, Lock, Repeat, Circle, CircleCheck, MessageSquare, Plus, Users } from 'lucide-react';
import Avatar from '@/app/components/ui/Avatar';
import { formatDate, isOverdue, PRIORITY_LABELS } from '@/app/lib/client/format';
import type { Task } from '@/app/lib/client/types';
import { planDrop } from '@/app/lib/client/task-order';
import { RECURRENCE_LABELS } from '@/app/lib/recurrence';
import styles from './kanban.module.css';

// Sıralama kapalıyken kartlar sürükleme sırasında yer değiştirmiş gibi kaymasın
const noShift = () => null;

export const COLUMNS = [
  { status: 'todo', name: 'Yapılacak', color: 'var(--deep-slate)' },
  { status: 'in_progress', name: 'Devam Ediyor', color: 'var(--deep-erguvan)' },
  { status: 'review', name: 'İncelemede', color: 'var(--deep-saffron)' },
  { status: 'done', name: 'Tamamlandı', color: 'var(--deep-pine)' },
] as const;

interface BoardProps {
  tasks: Task[];
  subtasksByParent: Map<number, Task[]>;
  canAdd: boolean;
  canMove: (task: Task) => boolean;
  onAdd: (status: string) => void;
  onOpen: (task: Task) => void;
  onMove: (task: Task, status: string) => void;
  /** Verilirse kartlar sütun içinde de sıralanabilir (filtre açıkken verilmez: gizli görevler sırayı bozar). */
  onReorder?: (task: Task, status: string, ids: number[]) => void;
  blockedIds?: Set<number>;
}

/** Durum sütunlarından oluşan sürükle-bırak pano: sütunlar arası durum değişikliği ve sütun içi sıralama. */
export default function KanbanBoard({ tasks, subtasksByParent, canAdd, canMove, onAdd, onOpen, onMove, onReorder, blockedIds }: BoardProps) {
  const [dragging, setDragging] = useState<Task | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const onDragStart = (e: DragStartEvent) => setDragging(tasks.find((t) => t.id === e.active.id) ?? null);
  const onDragEnd = (e: DragEndEvent) => {
    setDragging(null);
    const task = tasks.find((t) => t.id === e.active.id);
    if (!task || !e.over) return;
    const overId = e.over.id;
    const plan = planDrop(tasks, task.id, typeof overId === 'number' ? { task: overId } : { column: String(overId) });
    if (!plan) return;
    if (onReorder) onReorder(task, plan.status, plan.ids);
    else if (plan.status !== task.status) onMove(task, plan.status);
  };

  return (
    <div className={styles.boardContainer}>
      <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setDragging(null)}>
        <div className={styles.board}>
          {COLUMNS.map((col) => {
            const colTasks = tasks.filter((t) => t.status === col.status);
            return (
              <Column key={col.status} id={col.status} name={col.name} color={col.color} count={colTasks.length} canAdd={canAdd} onAdd={onAdd}>
                <SortableContext items={colTasks.map((t) => t.id)} strategy={onReorder ? verticalListSortingStrategy : noShift}>
                  {colTasks.map((task) => (
                    <DraggableCard
                      key={task.id}
                      task={task}
                      subtasks={subtasksByParent.get(task.id)}
                      disabled={!canMove(task)}
                      blocked={blockedIds?.has(task.id)}
                      onOpen={onOpen}
                    />
                  ))}
                </SortableContext>
              </Column>
            );
          })}
        </div>
        <DragOverlay>{dragging && <TaskCard task={dragging} subtasks={subtasksByParent.get(dragging.id)} dragging />}</DragOverlay>
      </DndContext>
    </div>
  );
}

function Column({
  id,
  name,
  color,
  count,
  canAdd,
  onAdd,
  children,
}: {
  id: string;
  name: string;
  color: string;
  count: number;
  canAdd: boolean;
  onAdd: (status: string) => void;
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div ref={setNodeRef} className={`${styles.column} ${isOver ? styles.columnDrop : ''}`} style={{ '--lane': color } as React.CSSProperties}>
      <div className={styles.columnHeader}>
        <span className={styles.columnCount}>{count}</span>
        <h3 className={styles.columnTitle}>{name}</h3>
        {canAdd ? (
          <button className={styles.columnAddBtn} onClick={() => onAdd(id)} aria-label={`${name} sütununa görev ekle`}>
            <Plus size={18} />
          </button>
        ) : (
          <span className={styles.columnAddBtn} aria-hidden />
        )}
      </div>
      <div className={styles.columnTasks}>
        {children}
        {count === 0 && <div className={styles.emptyColumn}>Görev yok</div>}
      </div>
    </div>
  );
}

function DraggableCard({
  task,
  subtasks,
  disabled,
  blocked,
  onOpen,
}: {
  task: Task;
  subtasks?: Task[];
  disabled: boolean;
  blocked?: boolean;
  onOpen: (task: Task) => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging, transform, transition } = useSortable({
    id: task.id,
    disabled: disabled ? { draggable: true, droppable: false } : false,
  });
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      style={{ opacity: isDragging ? 0.35 : 1, transform: CSS.Translate.toString(transform), transition }}
      onClick={() => onOpen(task)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onOpen(task);
        listeners?.onKeyDown?.(e);
      }}
    >
      <TaskCard task={task} subtasks={subtasks} static={disabled} blocked={blocked} onOpen={onOpen} />
    </div>
  );
}

export function TaskCard({
  task,
  subtasks,
  dragging,
  static: isStatic,
  blocked,
  onOpen,
}: {
  task: Task;
  subtasks?: Task[];
  dragging?: boolean;
  static?: boolean;
  blocked?: boolean;
  onOpen?: (task: Task) => void;
}) {
  const [open, setOpen] = useState(false);
  const overdue = isOverdue(task);
  const total = subtasks?.length ?? 0;
  const done = subtasks?.filter((s) => s.status === 'done').length ?? 0;
  // Ok ve alt görev satırları kartın sürüklenmesini ve açılmasını tetiklememeli
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  return (
    <div className={`${styles.taskCard} ${styles['pr_' + (task.priority ?? 'medium')]} ${dragging ? styles.taskCardDragging : ''} ${isStatic ? styles.taskCardStatic : ''}`}>
      {task.labels.length > 0 && (
        <div className={styles.taskLabels}>
          {task.labels.map(({ label }) => (
            <span key={label.id} className={styles.taskLabel} style={{ background: label.color ?? '#b8901f' }}>
              {label.name}
            </span>
          ))}
        </div>
      )}
      <h4 className={styles.taskTitle}>{task.title}</h4>
      <div className={styles.taskFooter}>
        <div className={styles.taskFooterLeft}>
          <span className={styles.taskPriority}>{PRIORITY_LABELS[task.priority ?? 'medium']}</span>
          {task.due_date && (
            <span className={`${styles.taskDue} ${overdue ? styles.taskDueOverdue : ''}`}>{formatDate(task.due_date)}</span>
          )}
          {blocked && (
            <span className={`${styles.taskComments} ${styles.taskBlocked}`} title="Önündeki görevler bitmeden başlayamaz">
              <Lock size={12} /> Bekliyor
            </span>
          )}
          {task.recurrence && (
            <span className={styles.taskComments} title={RECURRENCE_LABELS[task.recurrence as keyof typeof RECURRENCE_LABELS]} aria-label="Tekrarlayan görev">
              <Repeat size={12} />
            </span>
          )}
          {total > 0 && (
            <button
              type="button"
              data-subtask-toggle
              className={`${styles.taskSubtasks} ${styles.taskSubtaskToggle} ${open ? styles.taskSubtaskToggleOpen : ''}`}
              aria-expanded={open}
              aria-label={`Alt görevleri ${open ? 'gizle' : 'göster'} (${done}/${total})`}
              onPointerDown={stop}
              onKeyDown={stop}
              onClick={(e) => {
                e.stopPropagation();
                setOpen((v) => !v);
              }}
            >
              <CheckSquare size={12} />
              {done}/{total}
              <ChevronDown size={13} className={styles.taskSubtaskChevron} />
            </button>
          )}
          {task._count.comments > 0 && (
            <span className={styles.taskComments}>
              <MessageSquare size={12} />
              {task._count.comments}
            </span>
          )}
        </div>
        <div className={styles.taskFooterRight}>
          {task.assigned_teams.length > 0 && (
            <span className={styles.taskComments} title={task.assigned_teams.map((t) => t.team.name).join(', ')}>
              <Users size={12} />
              {task.assigned_teams.length}
            </span>
          )}
          <div className={styles.avatarStack}>
            {task.assignees.slice(0, 3).map((a) => (
              <Avatar key={a.user_id} user={a.user} size={24} />
            ))}
          </div>
        </div>
      </div>
      {open && total > 0 && (
        <ul className={styles.taskSubtaskList}>
          {subtasks!.map((sub) => (
            <li key={sub.id}>
              <button
                type="button"
                className={`${styles.taskSubtaskItem} ${sub.status === 'done' ? styles.taskSubtaskDone : ''}`}
                onPointerDown={stop}
                onKeyDown={stop}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpen?.(sub);
                }}
              >
                {sub.status === 'done' ? <CircleCheck size={13} /> : <Circle size={13} />}
                <span>{sub.title}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
