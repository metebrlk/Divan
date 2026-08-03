'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { useParams } from 'next/navigation';
import {
  Plus,
  Filter,
  LayoutGrid,
  List,
  Calendar,
  MessageSquare,
  CheckSquare,
  X,
  Clock,
  User,
  Tag,
} from 'lucide-react';
import {
  DndContext,
  DragOverlay,
  closestCorners,
  PointerSensor,
  useSensor,
  useSensors,
  useDroppable,
  DragStartEvent,
  DragEndEvent,
  DragOverEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import TopBar from '@/app/components/layout/TopBar/TopBar';
import {
  formatDate,
  type Task,
  type BoardColumn,
} from '@/app/lib/mockData';
import styles from './kanban.module.css';
import TaskDetailPanel from './TaskDetailPanel';

const DEFAULT_COLUMNS: BoardColumn[] = [
  { id: 'col1', name: 'Yapılacak', color: '#64748b', order: 0, tasks: [] },
  { id: 'col2', name: 'Devam Ediyor', color: '#3b82f6', order: 1, tasks: [] },
  { id: 'col3', name: 'İnceleme', color: '#f59e0b', order: 2, tasks: [] },
  { id: 'col4', name: 'Tamamlandı', color: '#14b8a6', order: 3, tasks: [] },
];

// ── Sortable Task Card ──
function SortableTaskCard({
  task,
  onClick,
}: {
  task: Task;
  onClick: (task: Task) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };

  const completedSubtasks = task.subtasks ? task.subtasks.filter(s => s.completed).length : 0;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={styles.taskCard}
      onClick={() => onClick(task)}
    >
      <div className={styles.taskId}>{task.taskKey}</div>
      <h4 className={styles.taskTitle}>{task.title}</h4>

      <div className={styles.taskFooter}>
        <div className={styles.taskFooterLeft}>
          <div className={`priority-dot priority-${task.priority}`} />
          {task.subtasks && task.subtasks.length > 0 && (
            <span className={styles.taskSubtasks}>
              <CheckSquare size={12} />
              {completedSubtasks}/{task.subtasks.length}
            </span>
          )}
          {task.comments && task.comments.length > 0 && (
            <span className={styles.taskComments}>
              <MessageSquare size={12} />
              {task.comments.length}
            </span>
          )}
        </div>
        <div className={styles.taskFooterRight}>
          {task.dueDate && (
            <span className={styles.taskDue}>
              {formatDate(task.dueDate)}
            </span>
          )}
          {task.assignee && (
            <div
              className={styles.taskAssignee}
              style={{ background: task.assignee.color || '#6366f1' }}
              title={task.assignee.name}
            >
              {task.assignee.initials || 'U'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Droppable Column Container ──
function DroppableColumn({
  column,
  taskIds,
  onAddTask,
  onTaskClick,
}: {
  column: BoardColumn;
  taskIds: string[];
  onAddTask: (colId: string) => void;
  onTaskClick: (task: Task) => void;
}) {
  const { setNodeRef } = useDroppable({
    id: column.id,
  });

  return (
    <div ref={setNodeRef} className={styles.column}>
      <div className={styles.columnHeader}>
        <div className={styles.columnTitleRow}>
          <div className={styles.columnDot} style={{ background: column.color }} />
          <h3 className={styles.columnTitle}>{column.name}</h3>
          <span className={styles.columnCount}>{column.tasks.length}</span>
        </div>
        <button
          className={styles.columnAddBtn}
          onClick={() => onAddTask(column.id)}
        >
          <Plus size={16} />
        </button>
      </div>

      <SortableContext
        items={taskIds}
        strategy={verticalListSortingStrategy}
        id={column.id}
      >
        <div className={styles.columnTasks}>
          {column.tasks.map(task => (
            <SortableTaskCard
              key={task.id}
              task={task}
              onClick={onTaskClick}
            />
          ))}
          {column.tasks.length === 0 && (
            <div className={styles.emptyColumn}>
              <span>Görevleri buraya sürükleyin</span>
            </div>
          )}
        </div>
      </SortableContext>
    </div>
  );
}

// ── Task Card Overlay ──
function TaskCardOverlay({ task }: { task: Task }) {
  const completedSubtasks = task.subtasks ? task.subtasks.filter(s => s.completed).length : 0;

  return (
    <div className={`${styles.taskCard} ${styles.taskCardDragging}`}>
      <div className={styles.taskId}>{task.taskKey}</div>
      <h4 className={styles.taskTitle}>{task.title}</h4>
      <div className={styles.taskFooter}>
        <div className={styles.taskFooterLeft}>
          <div className={`priority-dot priority-${task.priority}`} />
          {task.subtasks && task.subtasks.length > 0 && (
            <span className={styles.taskSubtasks}><CheckSquare size={12} />{completedSubtasks}/{task.subtasks.length}</span>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Main Kanban Board ──
export default function KanbanBoardPage() {
  const params = useParams();
  const projectId = params.projectId as string;

  const [projectName, setProjectName] = useState('Yükleniyor...');
  const [columns, setColumns] = useState<BoardColumn[]>(DEFAULT_COLUMNS);
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);

  // Sync selectedTask when columns update
  useEffect(() => {
    if (selectedTask) {
      const freshTask = columns.flatMap(c => c.tasks).find(t => t.id === selectedTask.id);
      if (freshTask && JSON.stringify(freshTask) !== JSON.stringify(selectedTask)) {
        setSelectedTask(freshTask);
      }
    }
  }, [columns, selectedTask]);

  // New Task Form State
  const [showNewTaskModal, setShowNewTaskModal] = useState(false);
  const [targetColumnId, setTargetColumnId] = useState<string>('col1');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskPriority, setTaskPriority] = useState('medium');
  const [taskDueDate, setTaskDueDate] = useState('');
  const [isCreatingTask, setIsCreatingTask] = useState(false);
  const [isDeletingTask, setIsDeletingTask] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [teamMembers, setTeamMembers] = useState<any[]>([]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  );

  // Fetch project tasks from PostgreSQL API
  const fetchProjectData = useCallback(async () => {
    try {
      const storedUserStr = localStorage.getItem('currentUser');
      const currentUser = storedUserStr ? JSON.parse(storedUserStr) : null;
      if (!currentUser) return;

      let activeCols: BoardColumn[] = DEFAULT_COLUMNS;

      // 0. Fetch project details and members for assignee dropdown
      const projRes = await fetch(`/api/projects/${projectId}`);
      if (projRes.ok) {
        const projData = await projRes.json();
        setProjectName(projData.name);
        setTeamMembers(projData.members || []);
      }

      // 2. Fetch tasks for this project
      const tasksRes = await fetch(`/api/projects/${projectId}/tasks?userId=${currentUser.id}`);
      if (tasksRes.ok) {
        const tasks: any[] = await tasksRes.json();

        const updatedCols = activeCols.map(col => ({
          ...col,
          // Use task.status to map to col.id (col1='todo', col2='in_progress', col3='review', col4='done')
          // Or we can map col.id to the status string in the DEFAULT_COLUMNS definition
          tasks: tasks.filter(t => {
            if (col.id === 'col1') return t.status === 'todo';
            if (col.id === 'col2') return t.status === 'in_progress';
            if (col.id === 'col3') return t.status === 'review';
            if (col.id === 'col4') return t.status === 'done';
            return false;
          }).map(t => ({
             id: t.id.toString(),
             title: t.title,
             description: t.description,
             status: t.status,
             priority: t.priority,
             dueDate: t.due_date,
             taskKey: `TSK-${t.id}`,
             assignee: t.assignee ? { name: t.assignee.name, initials: t.assignee.name.charAt(0).toUpperCase() } : null,
             labels: t.labels?.map((l:any) => l.label) || [],
             comments: t.comments || [],
             subtasks: []
          })),
        }));

        setColumns(updatedCols as any);
      }
    } catch (e) {
      console.error('Fetch project data error:', e);
    }
  }, [projectId]);

  useEffect(() => {
    fetchProjectData();
    const u = localStorage.getItem('currentUser');
    if (u) {
      try { setUser(JSON.parse(u)); } catch(e) {}
    }
  }, [fetchProjectData]);

  const taskIds = useMemo(
    () => columns.reduce<Record<string, string[]>>((acc, col) => {
      acc[col.id] = col.tasks.map(t => t.id);
      return acc;
    }, {}),
    [columns]
  );

  const findColumnByTaskId = (taskId: string) => {
    return columns.find(col => col.tasks.some(t => t.id === taskId));
  };

  const handleDragStart = (event: DragStartEvent) => {
    const task = columns.flatMap(c => c.tasks).find(t => t.id === event.active.id);
    if (task) setActiveTask(task);
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over) return;

    const activeCol = findColumnByTaskId(active.id as string);
    const overCol = columns.find(c => c.id === over.id) || findColumnByTaskId(over.id as string);

    if (!activeCol || !overCol || activeCol.id === overCol.id) return;

    setColumns(prev => {
      const activeItems = [...activeCol.tasks];
      const overItems = [...overCol.tasks];
      const activeIndex = activeItems.findIndex(t => t.id === active.id);
      const [movedTask] = activeItems.splice(activeIndex, 1);
      movedTask.columnId = overCol.id;
      overItems.push(movedTask);

      return prev.map(col => {
        if (col.id === activeCol.id) return { ...col, tasks: activeItems };
        if (col.id === overCol.id) return { ...col, tasks: overItems };
        return col;
      });
    });
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveTask(null);

    if (!over) return;

    const targetCol = columns.find(c => c.id === over.id) || findColumnByTaskId(over.id as string);
    if (targetCol) {
      let newStatus = 'todo';
      if (targetCol.id === 'col2') newStatus = 'in_progress';
      if (targetCol.id === 'col3') newStatus = 'review';
      if (targetCol.id === 'col4') newStatus = 'done';

      // Update PostgreSQL via API
      try {
        await fetch(`/api/tasks/${active.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            status: newStatus,
          }),
        });
      } catch (e) {
        console.error('Task move PATCH error:', e);
      }
    }
  };

  const handleOpenAddTaskModal = (colId?: string) => {
    const validColId = colId && columns.some(c => c.id === colId)
      ? colId
      : (columns[0]?.id || 'col1');
    setTargetColumnId(validColId);
    setShowNewTaskModal(true);
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;

    setIsCreatingTask(true);

    try {
      let statusStr = 'todo';
      if (targetColumnId === 'col2') statusStr = 'in_progress';
      if (targetColumnId === 'col3') statusStr = 'review';
      if (targetColumnId === 'col4') statusStr = 'done';

      const res = await fetch(`/api/projects/${projectId}/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: taskTitle,
          description: taskDesc,
          priority: taskPriority,
          due_date: taskDueDate || null,
          status: statusStr,
          created_by: user ? user.id : 1,
        }),
      });

      if (res.ok) {
        await fetchProjectData(); // Refresh tasks from DB
      } else {
        const err = await res.json();
        console.error('Task creation failed:', err);
      }

      setShowNewTaskModal(false);
      setTaskTitle('');
      setTaskDesc('');
      setTaskPriority('medium');
      setTaskDueDate('');
    } catch (e) {
      console.error('Create task error:', e);
    } finally {
      setIsCreatingTask(false);
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    if (!confirm('Bu görevi silmek istediğinize emin misiniz?')) return;
    setIsDeletingTask(true);
    try {
      const res = await fetch(`/api/tasks/${taskId}`, { method: 'DELETE' });
      if (res.ok) {
        setSelectedTask(null);
        await fetchProjectData();
      }
    } catch (e) {
      console.error('Delete task error:', e);
    } finally {
      setIsDeletingTask(false);
    }
  };

  const getPriorityLabel = (p: string) => {
    switch (p) {
      case 'urgent': return 'Acil';
      case 'high': return 'Yüksek';
      case 'medium': return 'Orta';
      case 'low': return 'Düşük';
      default: return p;
    }
  };

  return (
    <>
      <TopBar breadcrumb={`Proje > ${projectName}`} title={projectName} />

      <div className={styles.boardHeader}>
        <div className={styles.viewSwitcher}>
          <button className={`${styles.viewBtn} ${styles.viewBtnActive}`}>
            <LayoutGrid size={16} /> Görevler
          </button>
        </div>
        
        <div className={styles.boardActions}>
          <button className="btn btn-secondary btn-sm">
            <Filter size={14} /> Filtrele
          </button>
          <button className="btn btn-primary btn-sm" onClick={() => handleOpenAddTaskModal('col1')}>
            <Plus size={16} /> Yeni Görev
          </button>
        </div>
      </div>

      <div className={styles.boardContainer}>
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
        >
          <div className={styles.board}>
            {columns.map(column => (
              <DroppableColumn
                key={column.id}
                column={column}
                taskIds={taskIds[column.id] || []}
                onAddTask={handleOpenAddTaskModal}
                onTaskClick={t => setSelectedTask(t)}
              />
            ))}
          </div>

          <DragOverlay>
            {activeTask && <TaskCardOverlay task={activeTask} />}
          </DragOverlay>
        </DndContext>
      </div>

      {/* Task Detail Panel */}
      {selectedTask && (
        <TaskDetailPanel
          task={selectedTask}
          onClose={() => setSelectedTask(null)}
          onUpdate={fetchProjectData}
          onDelete={handleDeleteTask}
          teamMembers={teamMembers}
          currentUser={user}
        />
      )}

      {/* New Task Modal */}
      {showNewTaskModal && (
        <div className="modal-overlay" onClick={() => setShowNewTaskModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Yeni Görev Oluştur</h3>
              <button className="modal-close" onClick={() => setShowNewTaskModal(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateTask}>
              <div className="modal-body">
                <div className="input-group">
                  <label className="input-label">Görev Başlığı</label>
                  <input
                    type="text"
                    className="input"
                    placeholder="Görev başlığını girin..."
                    value={taskTitle}
                    onChange={e => setTaskTitle(e.target.value)}
                    required
                  />
                </div>
                <div className="input-group">
                  <label className="input-label">Açıklama</label>
                  <textarea
                    className="input textarea"
                    placeholder="Görev detayları..."
                    value={taskDesc}
                    onChange={e => setTaskDesc(e.target.value)}
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div className="input-group">
                    <label className="input-label">Öncelik</label>
                    <select
                      className="select"
                      value={taskPriority}
                      onChange={e => setTaskPriority(e.target.value)}
                    >
                      <option value="low">Düşük</option>
                      <option value="medium">Orta</option>
                      <option value="high">Yüksek</option>
                      <option value="urgent">Acil</option>
                    </select>
                  </div>
                  <div className="input-group">
                    <label className="input-label">Son Tarih</label>
                    <input
                      type="date"
                      className="input"
                      value={taskDueDate}
                      onChange={e => setTaskDueDate(e.target.value)}
                    />
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowNewTaskModal(false)}>İptal</button>
                <button type="submit" className="btn btn-primary" disabled={isCreatingTask}>
                  {isCreatingTask ? 'Oluşturuluyor...' : 'Oluştur'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
