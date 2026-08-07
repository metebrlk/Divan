'use client';

import toast from "react-hot-toast";
import { useState, useEffect, useMemo, useCallback } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useParams, useSearchParams } from 'next/navigation';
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
  Link as LinkIcon,
  Copy,
  Trash2,
  Bot,
  Sparkles,
  MoreVertical,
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
          <div style={{ display: 'flex', flexDirection: 'row-reverse', alignItems: 'center' }}>
            {task.assignees?.map((a:any, index:number) => (
              <div
                key={a.id}
                className={styles.taskAssignee}
                style={{ 
                  background: '#6366f1',
                  marginRight: index !== 0 ? '-8px' : '0',
                  border: '2px solid var(--bg-secondary)',
                  zIndex: (task.assignees?.length || 0) - index
                }}
                title={a.name}
              >
                {a.name.charAt(0).toUpperCase()}
              </div>
            ))}
            {task.assigned_teams?.map((at:any, index:number) => (
              <div
                key={`team-${at.id}`}
                className={styles.taskAssignee}
                style={{ 
                  background: '#f59e0b',
                  marginRight: (index !== 0 || (task.assignees && task.assignees.length > 0)) ? '-8px' : '0',
                  border: '2px solid var(--bg-secondary)',
                  zIndex: (task.assignees?.length || 0) + (task.assigned_teams?.length || 0) - index
                }}
                title={at.name}
              >
                👥
              </div>
            ))}
          </div>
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
  const searchParams = useSearchParams();
  const projectId = params.projectId as string;
  const urlTaskId = searchParams.get('taskId');

  const [projectName, setProjectName] = useState('Yükleniyor...');
  const [projectVisibility, setProjectVisibility] = useState('public');
  const [projectCreatorId, setProjectCreatorId] = useState<number | null>(null);
  const [columns, setColumns] = useState<BoardColumn[]>(DEFAULT_COLUMNS);
  const [accessError, setAccessError] = useState<string | null>(null);
  const [isInviting, setIsInviting] = useState(false);
  const [inviteLink, setInviteLink] = useState('');
  const [copied, setCopied] = useState(false);
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  
  const [user, setUser] = useState<any>(null);
  const [aiReport, setAiReport] = useState<string | null>(null);
  const [pastReports, setPastReports] = useState<any[]>([]);
  const [showPastReports, setShowPastReports] = useState(false);
  const [isFetchingReports, setIsFetchingReports] = useState(false);

  // Filter State
  const [showFilterBar, setShowFilterBar] = useState(false);
  const [filterPriority, setFilterPriority] = useState('all');
  const [filterSearch, setFilterSearch] = useState('');
  const [filterAssignee, setFilterAssignee] = useState('all');
  const [filterTeam, setFilterTeam] = useState('all');
  const [filterRole, setFilterRole] = useState('all');

  // Activity Log State
  const [showActivityModal, setShowActivityModal] = useState(false);
  const [activities, setActivities] = useState<any[]>([]);
  const [isFetchingActivities, setIsFetchingActivities] = useState(false);
  const [activityDays, setActivityDays] = useState(7);

  const fetchActivities = useCallback(async () => {
    if (!user) return;
    setIsFetchingActivities(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/activities?days=${activityDays}&userId=${user.id}`);
      if (res.ok) {
        const data = await res.json();
        setActivities(data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsFetchingActivities(false);
    }
  }, [projectId, activityDays]);

  useEffect(() => {
    if (showActivityModal) {
      fetchActivities();
    }
  }, [showActivityModal, fetchActivities, activityDays]);

  const fetchPastReports = useCallback(async () => {
    if (!user) return;
    setIsFetchingReports(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/ai-reports?userId=${user.id}`);
      if (res.ok) {
        const data = await res.json();
        setPastReports(data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsFetchingReports(false);
    }
  }, [projectId, user]);

  useEffect(() => {
    if (user) {
      fetchPastReports();
    }
  }, [user, fetchPastReports]);
  const [isAiLoading, setIsAiLoading] = useState(false);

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
  const [teamMembers, setTeamMembers] = useState<any[]>([]);
  const [projectTeamId, setProjectTeamId] = useState<number | null>(null);

  // Invite Modal State
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteRole, setInviteRole] = useState(3);
  const [showMembersModal, setShowMembersModal] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [projectMembersList, setProjectMembersList] = useState<any[]>([]);
  const [projectTeams, setProjectTeams] = useState<any[]>([]);
  const [isUpdatingRole, setIsUpdatingRole] = useState(false);
  const [roles, setRoles] = useState<any[]>([]);
  
  // New Team Join State
  const [showJoinTeamModal, setShowJoinTeamModal] = useState(false);
  const [teamCodeToJoin, setTeamCodeToJoin] = useState('');

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  );

  const myRole = useMemo(() => {
    if (!user || !projectMembersList.length) return 4;
    const me = projectMembersList.find(m => m.user.id === user.id);
    return me ? me.project_role_id : 4;
  }, [user, projectMembersList]);

  const myPermissions = useMemo(() => {
    if (!user || !projectMembersList.length) return [];
    const me = projectMembersList.find(m => m.user.id === user.id);
    return me ? (me.permissions || []) : [];
  }, [user, projectMembersList]);

  const hasPerm = useCallback((perm: string) => {
    if (myRole === 1) return true; // Admin bypass
    return myPermissions.includes(perm);
  }, [myRole, myPermissions]);

  // Fetch project tasks from PostgreSQL API
  const fetchProjectData = useCallback(async () => {
    try {
      const storedUserStr = localStorage.getItem('currentUser');
      const currentUser = storedUserStr ? JSON.parse(storedUserStr) : null;
      if (!currentUser) return;

      let activeCols: BoardColumn[] = DEFAULT_COLUMNS;

      // 0. Fetch project details
      const projRes = await fetch(`/api/projects/${projectId}`);
      if (projRes.ok) {
        const projData = await projRes.json();
        setProjectName(projData.name);
        setProjectVisibility(projData.visibility || 'public');
        setProjectTeamId(projData.team_id);
        setProjectCreatorId(projData.created_by);

        if (projData.team_id) {
          const rolesRes = await fetch(`/api/teams/${projData.team_id}/roles?userId=${currentUser.id}`);
          if (rolesRes.ok) {
            const rData = await rolesRes.json();
            setRoles(rData);
          }
        }
      }

      // Fetch teams (owner + guests)
      const teamsRes = await fetch(`/api/projects/${projectId}/teams`);
      if (teamsRes.ok) {
        const teamsData = await teamsRes.json();
        setProjectTeams(teamsData);
      }

      // 1. Fetch unified team/project members
      const memRes = await fetch(`/api/projects/${projectId}/members`);
      if (memRes.ok) {
        const membersData = await memRes.json();
        // projectMembersList will contain { user, team_role_id, project_role_id, project_role_name }
        setProjectMembersList(membersData);
        // We pass this same array to TaskDetailPanel as teamMembers, but we format it so it matches what TaskDetailPanel expects: { user, role: { name: project_role_name } }
        setTeamMembers(membersData.map((m: any) => ({
          user: m.user,
          role: { name: m.project_role_name, id: m.project_role_id }
        })));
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
             assignees: t.assignees?.map((a:any) => a.user) || [],
             assigned_teams: t.assigned_teams?.map((at:any) => at.team) || [],
             labels: t.labels?.map((l:any) => l.label) || [],
             comments: t.comments || [],
             subtasks: []
          })),
        }));

        setColumns(updatedCols as any);

        if (urlTaskId) {
          const matchedTask = updatedCols.flatMap(c => c.tasks).find(t => t.id === urlTaskId);
          if (matchedTask) {
            setSelectedTask(matchedTask as any);
          }
        }
      } else if (tasksRes.status === 403) {
        setAccessError('Bu projeye erişim yetkiniz yok (Kısıtlı yetkidesiniz).');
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

  const filteredColumns = useMemo(() => {
    return columns.map(col => ({
      ...col,
      tasks: col.tasks.filter(task => {
        if (filterPriority !== 'all' && task.priority !== filterPriority) return false;
        if (filterSearch) {
          const searchLower = filterSearch.toLowerCase();
          const matchesTitle = task.title.toLowerCase().includes(searchLower);
          const matchesDesc = task.description?.toLowerCase().includes(searchLower);
          if (!matchesTitle && !matchesDesc) return false;
        }
        if (filterAssignee !== 'all') {
          const hasAssignee = task.assignees?.some((a: any) => a.id === Number(filterAssignee));
          if (!hasAssignee) return false;
        }
        if (filterTeam !== 'all') {
          const hasTeam = task.assigned_teams?.some((at: any) => at.id === Number(filterTeam));
          if (!hasTeam) return false;
        }
        if (filterRole !== 'all') {
          const assigneesWithRole = task.assignees?.filter((a: any) => {
            const mem = teamMembers.find(m => m.user.id === a.id);
            return mem && mem.role.id === Number(filterRole);
          });
          if (!assigneesWithRole || assigneesWithRole.length === 0) return false;
        }
        return true;
      })
    }));
  }, [columns, filterPriority, filterSearch, filterAssignee, filterTeam, filterRole, teamMembers]);

  const taskIds = useMemo(
    () => filteredColumns.reduce<Record<string, string[]>>((acc, col) => {
      acc[col.id] = col.tasks.map(t => t.id);
      return acc;
    }, {}),
    [filteredColumns]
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
            current_user_id: user?.id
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
      const res = await fetch(`/api/tasks/${taskId}?current_user_id=${user?.id || ''}`, { method: 'DELETE' });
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

  const handleInviteToProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectTeamId) return;

    setIsInviting(true);
    setInviteLink('');

    try {
      const storedUserStr = localStorage.getItem('currentUser');
      const currentUser = storedUserStr ? JSON.parse(storedUserStr) : null;
      if (!currentUser) return;

      const res = await fetch('/api/invitations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          teamId: projectTeamId,
          projectId: Number(projectId),
          invitedBy: currentUser.id,
          roleId: inviteRole,
        }),
      });

      const data = await res.json();
      
      if (res.ok) {
        setInviteLink(data.inviteUrl);
      } else {
        toast.error("Bir hata oluştu");
      }
    } catch (err) {
      console.error('Invite error:', err);
    } finally {
      setIsInviting(false);
    }
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(inviteLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleAiAnalysis = async () => {
    if (!user) return;
    setIsAiLoading(true);
    setAiReport(null);
    try {
      const res = await fetch('/api/ai/project-health', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId, userId: user.id })
      });
      const data = await res.json();
      if (res.ok) {
        setAiReport(data.report.content);
        setPastReports(prev => [data.report, ...prev]);
      } else {
        toast.error(data.error || 'Hata oluştu');
      }
    } catch (e) {
      console.error(e);
      toast.error('Sunucu hatası');
    } finally {
      setIsAiLoading(false);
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

  if (accessError) {
    return (
      <div style={{ padding: '24px' }}>
        <h2>Erişim Engellendi</h2>
        <p style={{ color: 'var(--text-muted)' }}>{accessError}</p>
      </div>
    );
  }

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
          <button 
            className="btn btn-secondary btn-sm" 
            onClick={handleAiAnalysis}
            disabled={isAiLoading}
            style={{ display: 'flex', gap: '6px', alignItems: 'center', borderColor: 'var(--accent-primary)', color: 'var(--accent-primary)' }}
          >
            <Sparkles size={14} />
            {isAiLoading ? 'Analiz Ediliyor...' : 'Yapay Zeka ile Analiz Et'}
          </button>
          
          <button 
            className={`btn btn-sm ${showFilterBar ? 'btn-primary' : 'btn-secondary'}`} 
            onClick={() => setShowFilterBar(!showFilterBar)}
          >
            <Filter size={14} /> Filtrele
          </button>
          {hasPerm('task.create') && (
            <button className="btn btn-primary btn-sm" onClick={() => handleOpenAddTaskModal('col1')}>
              <Plus size={16} /> Yeni Görev
            </button>
          )}

          <div style={{ position: 'relative' }}>
            <button 
              className="btn btn-secondary btn-sm" 
              onClick={() => setShowMenu(!showMenu)}
              style={{ padding: '8px' }}
            >
              <MoreVertical size={16} />
            </button>
            {showMenu && (
              <div 
                style={{ 
                  position: 'absolute', 
                  right: 0, 
                  top: '100%', 
                  marginTop: '8px', 
                  background: 'var(--bg-secondary)', 
                  border: '1px solid var(--border-color)', 
                  borderRadius: '8px', 
                  padding: '8px', 
                  boxShadow: '0 4px 12px rgba(0,0,0,0.1)', 
                  zIndex: 50,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '4px',
                  minWidth: '220px'
                }}
              >
                <button 
                  className="btn btn-ghost btn-sm" 
                  onClick={() => { setShowMenu(false); setShowPastReports(true); fetchPastReports(); }}
                  style={{ display: 'flex', gap: '8px', justifyContent: 'flex-start' }}
                >
                  <Clock size={14} /> Yapay zeka geçmiş notları
                </button>
                
                {hasPerm('activity.view') && (
                  <button 
                    className="btn btn-ghost btn-sm" 
                    onClick={() => { setShowMenu(false); setShowActivityModal(true); }}
                    style={{ display: 'flex', gap: '8px', justifyContent: 'flex-start' }}
                  >
                    <List size={14} /> Aktiviteler
                  </button>
                )}
                
                <button 
                  className="btn btn-ghost btn-sm" 
                  onClick={() => { setShowMenu(false); setShowMembersModal(true); }}
                  style={{ display: 'flex', gap: '8px', justifyContent: 'flex-start' }}
                >
                  <User size={14} /> {hasPerm('member.edit') ? 'Üyeleri Yönet' : 'Üyeleri Gör'}
                </button>

                {hasPerm('project.delete') && (
                  <button 
                    className="btn btn-ghost btn-sm" 
                    onClick={async () => {
                      setShowMenu(false);
                      if (!confirm('Projeyi tamamen silmek istediğinize emin misiniz? Bu işlem geri alınamaz!')) return;
                      try {
                        const res = await fetch(`/api/projects/${projectId}?current_user_id=${user?.id}`, {
                          method: 'DELETE'
                        });
                        if (res.ok) {
                          window.location.href = '/projects'; // Redirect to projects list
                        } else {
                          toast.error("Bir hata oluştu");
                        }
                      } catch (e) {
                        console.error(e);
                        toast.error('Sunucu hatası');
                      }
                    }}
                    style={{ display: 'flex', gap: '8px', justifyContent: 'flex-start', color: '#ef4444' }}
                  >
                    <Trash2 size={14} /> Projeyi Sil
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {showFilterBar && (
        <div style={{ padding: '12px 24px', display: 'flex', gap: '12px', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)', alignItems: 'center', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text-secondary)' }}>Filtreler:</span>
          
          <input 
            type="text" 
            className="input" 
            placeholder="Görev ara..." 
            value={filterSearch}
            onChange={(e) => setFilterSearch(e.target.value)}
            style={{ width: '200px', padding: '6px 12px', fontSize: '14px', height: '32px' }}
          />

          <select 
            className="select" 
            value={filterPriority}
            onChange={(e) => setFilterPriority(e.target.value)}
            style={{ padding: '4px 8px', fontSize: '14px', height: '32px', width: 'auto' }}
          >
            <option value="all">Tüm Öncelikler</option>
            <option value="urgent">Acil</option>
            <option value="high">Yüksek</option>
            <option value="medium">Orta</option>
            <option value="low">Düşük</option>
          </select>
          
          <select 
            className="select" 
            value={filterAssignee}
            onChange={(e) => setFilterAssignee(e.target.value)}
            style={{ padding: '4px 8px', fontSize: '14px', height: '32px', width: 'auto' }}
          >
            <option value="all">Tüm Kişiler</option>
            {teamMembers.map(m => (
              <option key={m.user.id} value={m.user.id}>{m.user.name}</option>
            ))}
          </select>
          
          {projectTeams.length > 0 && (
            <select 
              className="select" 
              value={filterTeam}
              onChange={(e) => setFilterTeam(e.target.value)}
              style={{ padding: '4px 8px', fontSize: '14px', height: '32px', width: 'auto' }}
            >
              <option value="all">Tüm Ekipler</option>
              {projectTeams.map(t => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          )}

          <select 
            className="select" 
            value={filterRole}
            onChange={(e) => setFilterRole(e.target.value)}
            style={{ padding: '4px 8px', fontSize: '14px', height: '32px', width: 'auto' }}
          >
            <option value="all">Tüm Roller</option>
            {Array.from(new Map(teamMembers.map(m => [m.role.id, m.role])).values()).map((r: any) => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
          
          {(filterPriority !== 'all' || filterSearch !== '' || filterAssignee !== 'all' || filterTeam !== 'all' || filterRole !== 'all') && (
            <button 
              className="btn btn-ghost btn-sm" 
              onClick={() => { 
                setFilterPriority('all'); 
                setFilterSearch(''); 
                setFilterAssignee('all'); 
                setFilterTeam('all');
                setFilterRole('all');
              }}
              style={{ color: '#ef4444' }}
            >
              Temizle
            </button>
          )}
        </div>
      )}

      <div className={styles.boardContainer}>
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
        >
          <div className={styles.board}>
            {filteredColumns.map(column => (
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
          projectTeams={projectTeams}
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
                      type="datetime-local"
                      max="9999-12-31T23:59"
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
      {/* Manage Members Modal */}
      {showMembersModal && (
        <div className="modal-overlay" onClick={() => setShowMembersModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: '600px', width: '90%' }}>
            <div className="modal-header">
              <h3>{hasPerm('member.edit') ? 'Proje Üyelerini Yönet' : 'Proje Üyeleri'}</h3>
              <button className="modal-close" onClick={() => setShowMembersModal(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="modal-body" style={{ maxHeight: '450px', overflowY: 'auto', padding: '20px' }}>
              <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '16px' }}>
                Ekip üyelerinin bu projedeki yetkilerini ayarlayın. İzleyiciler projeyi görebilir ancak görev oluşturamaz veya atanamazlar.
              </p>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '24px' }}>
                <h4 style={{ margin: 0, color: 'var(--text-color)' }}>Kullanıcılar</h4>
                {projectMembersList.map((m, idx) => {
                  const adminCount = projectMembersList.filter(pm => pm.project_role_id === 1).length;
                  const roleColors: Record<number, { bg: string, border: string, color: string }> = {
                    1: { bg: '#2e1065', border: '1px solid #8b5cf6', color: '#ddd6fe' }, // Yönetici (Koyu Mor)
                    2: { bg: '#1e3a8a', border: '1px solid #3b82f6', color: '#bfdbfe' }, // Proje Yöneticisi (Koyu Mavi)
                    3: { bg: '#064e3b', border: '1px solid #10b981', color: '#a7f3d0' }, // Üye (Koyu Yeşil)
                    4: { bg: '#374151', border: '1px solid #6b7280', color: '#e5e7eb' }  // İzleyici (Koyu Gri)
                  };
                  const colors = roleColors[m.project_role_id] || roleColors[4];

                  return (
                  <div key={idx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', background: 'var(--surface)', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                    <div style={{ flex: 1, marginRight: '24px', overflow: 'hidden' }}>
                      <div style={{ fontWeight: 500, fontSize: '14px' }}>{m.user.name}</div>
                      <div style={{ fontSize: '12px', color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{m.user.email}</div>
                    </div>
                    <select
                      className="select select-sm"
                      style={{ 
                        width: '180px', 
                        flexShrink: 0, 
                        backgroundColor: colors.bg, 
                        border: colors.border,
                        color: colors.color,
                        fontWeight: 500
                      }}
                      value={m.project_role_id}
                      disabled={(() => {
                        if (isUpdatingRole || !hasPerm('member.role_change')) return true;
                        if (m.user.id === user?.id) {
                          if (myRole === 1) return adminCount <= 1;
                          return true;
                        }
                        if (myRole !== 1 && m.project_role_id <= myRole) return true;
                        return false;
                      })()}
                      onChange={async (e) => {
                        setIsUpdatingRole(true);
                        try {
                          await fetch(`/api/projects/${projectId}/members`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              user_id: m.user.id,
                              role_id: e.target.value,
                              current_user_id: user?.id
                            })
                          });
                          await fetchProjectData();
                        } catch (err) {
                          console.error('Error updating role:', err);
                        } finally {
                          setIsUpdatingRole(false);
                        }
                      }}
                    >
                      {roles.map(r => {
                        const canAssign = myRole === 1 || r.id >= myRole || m.project_role_id === r.id || r.team_id !== null;
                        if (!canAssign) return null;
                        if (r.id === 5 && projectVisibility !== 'private') return null;
                        
                        return (
                          <option 
                            key={r.id} 
                            value={r.id} 
                            style={{ 
                              backgroundColor: '#1e293b', 
                              color: r.id === 5 ? '#ef4444' : '#f8fafc', 
                              fontWeight: r.id === 5 ? 'bold' : 'normal' 
                            }}
                          >
                            {r.name} {r.team_id ? '(Özel)' : ''}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                  );
                })}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h4 style={{ margin: 0, color: 'var(--text-color)' }}>Ekipler</h4>
                  {myRole <= 2 && (
                    <button className="btn btn-secondary btn-sm" onClick={() => setShowJoinTeamModal(true)}>
                      + Ekip Ekle (Kod ile)
                    </button>
                  )}
                </div>
                {projectTeams?.map((t, idx) => (
                  <div key={idx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', background: 'var(--surface)', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 500, fontSize: '14px' }}>{t.name}</div>
                      <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{t.role === 'owner' ? 'Ana Ekip' : 'Misafir Ekip'}</div>
                    </div>
                    {t.role !== 'owner' && (
                      <button 
                        className="btn btn-ghost btn-icon btn-sm"
                        style={{ color: myRole === 1 ? '#ef4444' : 'var(--text-muted)' }}
                        disabled={myRole !== 1}
                        title="Ekibi At"
                        onClick={async () => {
                          if (!confirm('Bu ekibi projeden atmak istediğinize emin misiniz?')) return;
                          try {
                            const res = await fetch(`/api/projects/${projectId}/teams?team_id=${t.id}&current_user_id=${user?.id}`, {
                              method: 'DELETE'
                            });
                            if (res.ok) {
                              await fetchProjectData();
                            } else {
                              const data = await res.json();
                              toast.error("Bir hata oluştu");
                            }
                          } catch (e) {
                            console.error(e);
                          }
                        }}
                      >
                         <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
      
      {/* Join Team Modal */}
      {showJoinTeamModal && (
        <div className="modal-overlay" onClick={() => setShowJoinTeamModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Projeye Ekip Dahil Et</h3>
              <button className="modal-close" onClick={() => setShowJoinTeamModal(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={async (e) => {
              e.preventDefault();
              if (!teamCodeToJoin.trim()) return;
              try {
                const res = await fetch(`/api/projects/${projectId}/teams`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ team_code: teamCodeToJoin.trim() })
                });
                if (res.ok) {
                  setShowJoinTeamModal(false);
                  setTeamCodeToJoin('');
                  fetchProjectData();
                } else {
                  const error = await res.json();
                  toast.error("Bir hata oluştu");
                }
              } catch (err) {
                console.error(err);
                toast.error('Ekip eklenirken hata oluştu.');
              }
            }}>
              <div className="modal-body">
                <div className="input-group">
                  <label className="input-label">Ekip Kodu (Örn: TEAM-XXXXXX)</label>
                  <input
                    type="text"
                    className="input"
                    value={teamCodeToJoin}
                    onChange={e => setTeamCodeToJoin(e.target.value.toUpperCase())}
                    placeholder="TEAM-123456"
                    required
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowJoinTeamModal(false)}>İptal</button>
                <button type="submit" className="btn btn-primary">Ekle</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* AI Report Modal */}
      {aiReport && (
        <div className={styles.detailOverlay} onClick={() => setAiReport(null)}>
          <div className={styles.detailPanel} onClick={e => e.stopPropagation()} style={{ maxWidth: '650px', width: '95%', maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}>
            <div className={styles.detailHeader}>
              <h2 className={styles.detailTitle} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Bot size={20} color="var(--accent-primary)" />
                Proje Risk & Sağlık Analizi
              </h2>
              <button className={styles.detailClose} onClick={() => setAiReport(null)}>X</button>
            </div>
            <div className={styles.detailBody} style={{ padding: '24px', overflowY: 'auto' }}>
              <div 
                className="ai-report-content markdown-body" 
                style={{ 
                  fontSize: '0.9rem', 
                  lineHeight: '1.7', 
                  color: 'var(--text-primary)' 
                }}
              >
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{aiReport}</ReactMarkdown>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Past Reports Modal */}
      {showPastReports && (
        <div className={styles.detailOverlay} onClick={() => setShowPastReports(false)}>
          <div className={styles.detailPanel} onClick={e => e.stopPropagation()} style={{ maxWidth: '600px', width: '95%', maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}>
            <div className={styles.detailHeader}>
              <h2 className={styles.detailTitle} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Clock size={20} color="var(--accent-primary)" />
                Geçmiş Yapay Zeka Raporları
              </h2>
              <button className={styles.detailClose} onClick={() => setShowPastReports(false)}>X</button>
            </div>
            <div className={styles.detailBody} style={{ padding: '16px', overflowY: 'auto' }}>
              {isFetchingReports ? (
                <div style={{ textAlign: 'center', padding: '20px', color: 'var(--text-secondary)' }}>Yükleniyor...</div>
              ) : pastReports.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '20px', color: 'var(--text-secondary)' }}>Henüz oluşturulmuş bir rapor yok.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {pastReports.map(report => (
                    <div 
                      key={report.id} 
                      style={{ 
                        padding: '16px', 
                        border: '1px solid var(--border-color)', 
                        borderRadius: '8px',
                        cursor: 'pointer',
                        transition: 'border-color 0.2s',
                      }}
                      onClick={() => setAiReport(report.content)}
                      onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--accent-primary)'}
                      onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border-color)'}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <strong>{new Date(report.created_at).toLocaleString('tr-TR')}</strong>
                        <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Oluşturan: {report.creator?.name || 'Bilinmiyor'}</span>
                      </div>
                      <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                        {report.content.substring(0, 150)}...
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {/* Activity Log Modal */}
      {showActivityModal && (
        <div className="modal-overlay" onClick={() => setShowActivityModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: '600px', width: '90%', maxHeight: '80vh', display: 'flex', flexDirection: 'column' }}>
            <div className="modal-header">
              <h3>Aktivite Raporu (Zaman Tüneli)</h3>
              <button className="modal-close" onClick={() => setShowActivityModal(false)}>
                <X size={18} />
              </button>
            </div>
            <div style={{ padding: '10px 20px', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '14px', color: 'var(--text-secondary)' }}>Zaman Aralığı:</span>
              <select 
                className="select select-sm" 
                value={activityDays} 
                onChange={(e) => setActivityDays(Number(e.target.value))}
                style={{ width: '150px' }}
              >
                <option value={1}>Son 1 Gün</option>
                <option value={7}>Son 7 Gün</option>
                <option value={30}>Son 30 Gün</option>
                <option value={9999}>Tümü</option>
              </select>
            </div>
            <div className="modal-body" style={{ flex: 1, overflowY: 'auto', padding: '20px' }}>
              {isFetchingActivities ? (
                <div style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>Loglar yükleniyor...</div>
              ) : activities.length === 0 ? (
                <div style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>Bu tarih aralığında aktivite bulunamadı.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  {activities.map((act) => {
                    let icon = '📝';
                    if (act.action_type === 'TASK_COMPLETED') icon = '✅';
                    if (act.action_type === 'DEADLINE_MISSED') icon = '🚨';
                    if (act.action_type === 'TASK_ASSIGNED') icon = '👤';
                    
                    return (
                      <div key={act.id} style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                        <div style={{ fontSize: '20px', background: 'var(--bg-secondary)', padding: '8px', borderRadius: '50%' }}>
                          {icon}
                        </div>
                        <div style={{ flex: 1, background: 'var(--surface)', padding: '12px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                          <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                            {new Date(act.created_at).toLocaleString('tr-TR')} {act.user?.name ? `- ${act.user.name}` : ''}
                          </div>
                          <div style={{ fontSize: '14px', color: 'var(--text-color)' }}>
                            {act.details}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
