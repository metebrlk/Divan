'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { CalendarRange, Columns3, Rows3, Search, SlidersHorizontal, X } from 'lucide-react';
import TopBar from '@/app/components/layout/TopBar/TopBar';
import KanbanBoard from '@/app/components/projects/KanbanBoard';
import ProjectSidebar from '@/app/components/projects/ProjectSidebar';
import { TaskListView, TaskTimelineView } from '@/app/components/projects/TaskViews';
import TaskDetailPanel from '@/app/components/projects/TaskDetailPanel';
import InviteModal from '@/app/components/teams/InviteModal';
import AiPlanModal from '@/app/components/projects/AiPlanModal';
import {
  ActivityModal,
  AiReportsModal,
  MembersModal,
  NewTaskModal,
  ProjectSettingsModal,
  TeamsModal,
} from '@/app/components/projects/ProjectModals';
import { useConfirm } from '@/app/components/ui/ConfirmDialog';
import { api, ApiError, errorMessage } from '@/app/lib/client/api';
import { useCurrentUser } from '@/app/lib/client/user';
import { formatDate, PRIORITY_LABELS } from '@/app/lib/client/format';
import { can, type Label, type ProjectDetail, type ProjectMember, type ProjectTeam, type RoleInfo, type Task } from '@/app/lib/client/types';
import { activeFilterCount, DUE_LABELS, EMPTY_FILTERS, filtersFromParams, filtersToSearch, filterTasks, type TaskFilters } from '@/app/lib/client/task-filter';
import { isTyping } from '@/app/lib/client/keys';
import { byPosition } from '@/app/lib/client/task-order';
import { projectUrls } from '@/app/lib/client/project-urls';
import { SYSTEM_ROLES } from '@/app/lib/roles';
import page from '@/app/components/projects/project-page.module.css';

type ModalName = 'new' | 'members' | 'teams' | 'settings' | 'ai' | 'ai-plan' | 'activity' | 'invite' | null;

type View = 'board' | 'list' | 'timeline';
const VIEWS: { id: View; label: string; icon: React.ReactNode }[] = [
  { id: 'board', label: 'Pano', icon: <Columns3 size={15} /> },
  { id: 'list', label: 'Liste', icon: <Rows3 size={15} /> },
  { id: 'timeline', label: 'Zaman', icon: <CalendarRange size={15} /> },
];
const VIEW_KEY = 'divan_project_view';
const COLLAPSE_KEY = 'divan_project_panel';

const FALLBACK_ROLES: RoleInfo[] = SYSTEM_ROLES.map((r) => ({ id: r.id, name: r.name, team_id: null, is_system: true, permissions: r.permissions }));

function ProjectBoard() {
  const { projectId } = useParams<{ projectId: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user } = useCurrentUser();
  const [confirm, confirmDialog] = useConfirm();

  const urls = useMemo(() => projectUrls(projectId), [projectId]);

  // Daha önce açılmış projeye dönüldüğünde son veri hemen çizilir, taze veri arkadan gelir.
  const [project, setProject] = useState<ProjectDetail | null>(() => api.peek<ProjectDetail>(urls.project) ?? null);
  const [tasks, setTasks] = useState<Task[]>(() => api.peek<Task[]>(urls.tasks) ?? []);
  const [members, setMembers] = useState<ProjectMember[]>(() => api.peek<ProjectMember[]>(urls.members) ?? []);
  const [teams, setTeams] = useState<ProjectTeam[]>(() => api.peek<ProjectTeam[]>(urls.teams) ?? []);
  const [labels, setLabels] = useState<Label[]>(() => api.peek<Label[]>(urls.labels) ?? []);
  const [roles, setRoles] = useState<RoleInfo[]>(FALLBACK_ROLES);
  const [error, setError] = useState<string | null>(null);

  const [modal, setModal] = useState<ModalName>(null);
  const [newTaskStatus, setNewTaskStatus] = useState('todo');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [view, setView] = useState<View>('board');
  const [collapsed, setCollapsed] = useState(false);

  const [showFilters, setShowFilters] = useState(() => activeFilterCount(filtersFromParams(searchParams)) > 0);
  // Filtreler adres çubuğunda tutulur: sayfa yenilenince kaybolmaz, bağlantı paylaşılabilir.
  const [filters, setFilters] = useState<TaskFilters>(() => filtersFromParams(searchParams));
  const setFilter = (key: keyof TaskFilters, value: string) => setFilters((f) => ({ ...f, [key]: value }));
  const { q: search, priority, assignee, label: labelFilter, due } = filters;
  useEffect(() => {
    const next = filtersToSearch(filters, window.location.search);
    if (next !== window.location.search) window.history.replaceState(null, '', `${window.location.pathname}${next}`);
  }, [filters]);

  const loadMembers = useCallback(async () => {
    const [m, t] = await Promise.all([api.get<ProjectMember[]>(urls.members), api.get<ProjectTeam[]>(urls.teams)]);
    setMembers(m);
    setTeams(t);
  }, [urls]);

  const load = useCallback(async () => {
    try {
      // Proje ile görevler aynı anda istenir; ikisini sırayla beklemek açılışı uzatıyordu.
      const [p, t, l] = await Promise.all([
        api.get<ProjectDetail>(urls.project),
        api.get<Task[]>(urls.tasks),
        api.get<Label[]>(urls.labels),
        loadMembers(),
      ]);
      setProject(p);
      setTasks(t);
      setLabels(l);
      // Ekip rolleri yalnızca sahip ekibin üyelerine açık; değilse sistem rolleri yeterli.
      api.get<RoleInfo[]>(`/api/teams/${p.team_id}/roles`).then(setRoles).catch(() => setRoles(FALLBACK_ROLES));
    } catch (err) {
      setError(err instanceof ApiError && err.status === 404 ? 'Proje bulunamadı ya da erişim yetkiniz yok.' : errorMessage(err));
    }
  }, [urls, loadMembers]);

  useEffect(() => {
    load();
  }, [load]);

  // Yerel değişiklikler önbelleğe de yazılır: geri dönüldüğünde eski hâl bir an bile görünmez.
  useEffect(() => {
    if (project) api.prime(urls.project, project);
  }, [project, urls]);
  useEffect(() => {
    if (project) api.prime(urls.tasks, tasks);
  }, [project, tasks, urls]);
  useEffect(() => {
    if (project) api.prime(urls.labels, labels);
  }, [project, labels, urls]);

  // Görünüm ve panel tercihi tarayıcıda hatırlanır (ilk çizimden sonra okunur, hidrasyon bozulmasın)
  useEffect(() => {
    const saved = localStorage.getItem(VIEW_KEY) as View | null;
    if (saved && VIEWS.some((v) => v.id === saved)) setView(saved);
    if (localStorage.getItem(COLLAPSE_KEY) === '1') setCollapsed(true);
  }, []);

  const changeView = (next: View) => {
    setView(next);
    localStorage.setItem(VIEW_KEY, next);
  };

  const toggleCollapsed = () => {
    setCollapsed((c) => {
      localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1');
      return !c;
    });
  };

  // "N" kısayolu: yazı alanı dışındayken ve açık pencere yokken yeni görev
  const canCreate = can(project?.access, 'task.create');
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'n' || e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
      if (!canCreate || modal || selectedId || document.querySelector('[role="dialog"]')) return;
      e.preventDefault();
      setNewTaskStatus('todo');
      setModal('new');
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [canCreate, modal, selectedId]);

  // Bildirimden gelen ?taskId= parametresi
  useEffect(() => {
    const id = Number(searchParams.get('taskId'));
    if (id) setSelectedId(id);
  }, [searchParams]);

  const topLevel = useMemo(() => tasks.filter((t) => t.parent_task_id === null).sort(byPosition), [tasks]);

  const subtasksByParent = useMemo(() => {
    const map = new Map<number, Task[]>();
    for (const t of tasks) {
      if (t.parent_task_id === null) continue;
      const list = map.get(t.parent_task_id) ?? [];
      list.push(t);
      map.set(t.parent_task_id, list);
    }
    return map;
  }, [tasks]);

  // Önündeki görevlerden biri bitmemiş olanlar (durumlar canlı listeden okunur)
  const blockedIds = useMemo(() => {
    const status = new Map(tasks.map((t) => [t.id, t.status]));
    return new Set(
      tasks
        .filter((t) => t.status !== 'done' && t.blocked_by?.some((b) => (status.get(b.depends_on.id) ?? b.depends_on.status) !== 'done'))
        .map((t) => t.id),
    );
  }, [tasks]);

  const filtered = useMemo(
    () => filterTasks(topLevel, filters, { userId: user?.id, subtasksOf: (t) => subtasksByParent.get(t.id) }),
    [topLevel, filters, subtasksByParent, user?.id],
  );

  const filterCount = activeFilterCount(filters);
  const filtersActive = !!search || filterCount > 0;

  if (error) {
    return (
      <>
        <TopBar title="Proje" />
        <div className="page-container">
          <div className="empty-state">
            <div className="empty-state-title">{error}</div>
            <Link href="/projects" className="btn btn-primary">Projelere dön</Link>
          </div>
        </div>
      </>
    );
  }

  if (!project || !user) {
    return (
      <>
        <TopBar title="Proje" breadcrumb="Projeler" />
        {/* Sayfanın iskeleti: düzen yerinde durur, veri gelince içi dolar */}
        <div className={page.shell} aria-busy="true" aria-label="Proje yükleniyor">
          <aside className={`${page.side} ${page.sideSkeleton}`}>
            <span className={page.skLine} style={{ width: '40%' }} />
            <span className={page.skTitle} />
            <span className={page.skLine} style={{ width: '80%' }} />
            <span className={page.skRing} />
          </aside>
          <div className={page.workspace}>
            <div className={page.skBoard}>
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className={page.skColumn} style={{ animationDelay: `${i * 90}ms` }} />
              ))}
            </div>
          </div>
        </div>
      </>
    );
  }

  const access = project.access;
  const selected = tasks.find((t) => t.id === selectedId) ?? null;

  const upsertTask = ({ next_task, ...task }: Task) => {
    setTasks((prev) => (prev.some((t) => t.id === task.id) ? prev.map((t) => (t.id === task.id ? task : t)) : [...prev, task]));
    // Tekrarlayan görev bitti: sıradaki (alt görevleriyle) sunucuda açıldı, liste tazelenir
    if (next_task) {
      toast.success(`Sıradaki tekrar açıldı${next_task.due_date ? `: ${formatDate(next_task.due_date)}` : ''}`);
      api.get<Task[]>(urls.tasks).then(setTasks).catch(() => undefined);
    }
  };

  const moveTask = async (task: Task, status: string) => {
    const previous = task.status;
    upsertTask({ ...task, status });
    try {
      upsertTask(await api.patch<Task>(`/api/tasks/${task.id}`, { status }));
    } catch (err) {
      upsertTask({ ...task, status: previous });
      toast.error(errorMessage(err));
    }
  };

  // Sütun içi sıralama: yeni sıra hemen çizilir, durum değiştiyse önce o kaydedilir.
  const reorderTask = async (task: Task, status: string, ids: number[]) => {
    const snapshot = tasks;
    const pos = new Map(ids.map((id, i) => [id, i]));
    setTasks((prev) =>
      prev.map((t) => (pos.has(t.id) ? { ...t, position: pos.get(t.id)!, ...(t.id === task.id ? { status } : {}) } : t)),
    );
    try {
      if (status !== task.status) {
        const saved = await api.patch<Task>(`/api/tasks/${task.id}`, { status });
        upsertTask({ ...saved, position: pos.get(saved.id)! });
      }
      await api.put(`/api/projects/${projectId}/tasks/order`, { status, ids });
    } catch (err) {
      setTasks(snapshot);
      toast.error(errorMessage(err));
    }
  };

  const deleteTask = async (task: Task) => {
    const ok = await confirm({
      title: 'Görevi sil',
      message: `"${task.title}" ve alt görevleri silinecek.`,
      confirmText: 'Sil',
    });
    if (!ok) return;
    try {
      await api.delete(`/api/tasks/${task.id}`);
      setTasks((prev) => prev.filter((t) => t.id !== task.id && t.parent_task_id !== task.id));
      setSelectedId(null);
      toast.success('Görev silindi');
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const deleteProject = async () => {
    const ok = await confirm({
      title: 'Projeyi sil',
      message: `"${project.name}" projesi ve tüm görevleri silinecek. Bu işlem geri alınamaz.`,
      confirmText: 'Projeyi sil',
    });
    if (!ok) return;
    try {
      await api.delete(`/api/projects/${project.id}`);
      toast.success('Proje silindi');
      router.push('/projects');
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const closeTask = () => {
    setSelectedId(null);
    if (searchParams.get('taskId')) router.replace(`/projects/${projectId}${filtersToSearch(filters, '')}`, { scroll: false });
  };

  const viewProps = {
    tasks: filtered,
    subtasksByParent,
    canAdd: can(access, 'task.create'),
    canMove: (t: Task) => can(access, 'task.update') || t.assignees.some((a) => a.user_id === user.id),
    onAdd: (status: string) => {
      setNewTaskStatus(status);
      setModal('new');
    },
    onOpen: (t: Task) => setSelectedId(t.id),
    onMove: moveTask,
    blockedIds,
  };
  const canReorder = can(access, 'task.update') && !filtersActive;

  const viewIndex = VIEWS.findIndex((v) => v.id === view);

  return (
    <>
      <TopBar title={project.name} breadcrumb="Projeler" />

      <div className={`${page.shell} ${collapsed ? page.shellCollapsed : ''}`}>
        <ProjectSidebar
          project={project}
          tasks={topLevel}
          members={members}
          collapsed={collapsed}
          onToggle={toggleCollapsed}
          onAction={(action) => {
            if (action === 'new') setNewTaskStatus('todo');
            setModal(action);
          }}
        />

        <div className={page.workspace}>
          <div className={page.toolbar}>
            <div className={page.views} role="tablist" aria-label="Görünüm" style={{ '--idx': viewIndex } as React.CSSProperties}>
              <span className={page.viewsThumb} aria-hidden />
              {VIEWS.map((v) => (
                <button key={v.id} role="tab" aria-selected={view === v.id} onClick={() => changeView(v.id)}>
                  {v.icon}
                  <span>{v.label}</span>
                </button>
              ))}
            </div>

            <label className={page.search}>
              <Search size={15} />
              <input placeholder="Görevlerde ara" value={search} onChange={(e) => setFilter('q', e.target.value)} aria-label="Görevlerde ara" />
              {search && (
                <button onClick={() => setFilter('q', '')} aria-label="Aramayı temizle">
                  <X size={14} />
                </button>
              )}
            </label>

            <button
              className={`${page.filterBtn} ${showFilters || filterCount > 0 ? page.filterBtnOn : ''}`}
              onClick={() => setShowFilters(!showFilters)}
              aria-expanded={showFilters}
            >
              <SlidersHorizontal size={15} /> Filtre
              {filterCount > 0 && <b>{filterCount}</b>}
            </button>
          </div>

          <div className={`${page.filters} ${showFilters ? page.filtersOpen : ''}`} aria-hidden={!showFilters}>
            <div className={page.filtersInner}>
              <select className="select" value={priority} onChange={(e) => setFilter('priority', e.target.value)} aria-label="Öncelik" tabIndex={showFilters ? 0 : -1}>
                <option value="all">Tüm öncelikler</option>
                {Object.entries(PRIORITY_LABELS).map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </select>
              <select className="select" value={assignee} onChange={(e) => setFilter('assignee', e.target.value)} aria-label="Atanan" tabIndex={showFilters ? 0 : -1}>
                <option value="all">Herkes</option>
                <option value="me">Bana atananlar</option>
                <option value="none">Atanmamış</option>
                {members.map((m) => (
                  <option key={m.user.id} value={m.user.id}>{m.user.name}</option>
                ))}
              </select>
              <select className="select" value={due} onChange={(e) => setFilter('due', e.target.value)} aria-label="Teslim" tabIndex={showFilters ? 0 : -1}>
                <option value="all">Tüm tarihler</option>
                {Object.entries(DUE_LABELS).map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </select>
              {labels.length > 0 && (
                <select className="select" value={labelFilter} onChange={(e) => setFilter('label', e.target.value)} aria-label="Etiket" tabIndex={showFilters ? 0 : -1}>
                  <option value="all">Tüm etiketler</option>
                  {labels.map((l) => (
                    <option key={l.id} value={l.id}>{l.name}</option>
                  ))}
                </select>
              )}
              {filtersActive && (
                <button
                  className="btn btn-ghost btn-sm"
                  tabIndex={showFilters ? 0 : -1}
                  onClick={() => setFilters(EMPTY_FILTERS)}
                >
                  Temizle
                </button>
              )}
            </div>
          </div>

          <div key={view} className={page.viewStage}>
            {view === 'board' && <KanbanBoard {...viewProps} onReorder={canReorder ? reorderTask : undefined} />}
            {view === 'list' && <TaskListView {...viewProps} />}
            {view === 'timeline' && <TaskTimelineView {...viewProps} />}
          </div>
        </div>
      </div>

      {selected && (
        <TaskDetailPanel
          task={selected}
          subtasks={tasks.filter((t) => t.parent_task_id === selected.id)}
          access={access}
          currentUserId={user.id}
          members={members}
          teams={teams}
          labels={labels}
          projectTasks={topLevel}
          onLabelsChange={setLabels}
          onTaskChange={upsertTask}
          onTaskCreated={upsertTask}
          onDelete={deleteTask}
          onOpenTask={(t) => setSelectedId(t.id)}
          onClose={closeTask}
        />
      )}

      {modal === 'new' && (
        <NewTaskModal
          projectId={project.id}
          status={newTaskStatus}
          access={access}
          currentUserId={user.id}
          members={members}
          onCreated={upsertTask}
          onClose={() => setModal(null)}
        />
      )}
      {modal === 'members' && (
        <MembersModal project={project} members={members} roles={roles} currentUserId={user.id} onChanged={loadMembers} onClose={() => setModal(null)} />
      )}
      {modal === 'teams' && <TeamsModal project={project} teams={teams} onChanged={loadMembers} onClose={() => setModal(null)} />}
      {modal === 'settings' && (
        <ProjectSettingsModal
          project={project}
          onSaved={(p) => setProject({ ...project, ...p })}
          onDelete={() => {
            setModal(null);
            deleteProject();
          }}
          onClose={() => setModal(null)}
        />
      )}
      {modal === 'ai-plan' && (
        <AiPlanModal
          projectId={project.id}
          onCreated={(created) => setTasks((prev) => [...prev, ...created])}
          onClose={() => setModal(null)}
        />
      )}
      {modal === 'ai' && <AiReportsModal projectId={project.id} onClose={() => setModal(null)} />}
      {modal === 'activity' && <ActivityModal projectId={project.id} onClose={() => setModal(null)} />}
      {modal === 'invite' && (
        <InviteModal teamId={project.team_id} projectId={project.id} roles={roles} myRoleId={access.role_id} onClose={() => setModal(null)} />
      )}
      {confirmDialog}
    </>
  );
}

export default function ProjectPage() {
  return (
    <Suspense>
      <ProjectBoard />
    </Suspense>
  );
}
