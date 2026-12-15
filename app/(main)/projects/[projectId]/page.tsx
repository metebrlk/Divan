'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { Activity, Filter, Globe, Lock, MoreVertical, Plus, ScrollText, Settings, Sparkles, UserPlus, Users } from 'lucide-react';
import TopBar from '@/app/components/layout/TopBar/TopBar';
import PageHero from '@/app/components/ui/PageHero';
import KanbanBoard from '@/app/components/projects/KanbanBoard';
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
import { PRIORITY_LABELS } from '@/app/lib/client/format';
import { can, type Label, type ProjectDetail, type ProjectMember, type ProjectTeam, type RoleInfo, type Task } from '@/app/lib/client/types';
import { SYSTEM_ROLES } from '@/app/lib/roles';
import styles from '@/app/components/projects/kanban.module.css';

type ModalName = 'new' | 'members' | 'teams' | 'settings' | 'ai' | 'ai-plan' | 'activity' | 'invite' | null;

const FALLBACK_ROLES: RoleInfo[] = SYSTEM_ROLES.map((r) => ({ id: r.id, name: r.name, team_id: null, is_system: true, permissions: r.permissions }));

function ProjectBoard() {
  const { projectId } = useParams<{ projectId: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user } = useCurrentUser();
  const [confirm, confirmDialog] = useConfirm();

  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [members, setMembers] = useState<ProjectMember[]>([]);
  const [teams, setTeams] = useState<ProjectTeam[]>([]);
  const [labels, setLabels] = useState<Label[]>([]);
  const [roles, setRoles] = useState<RoleInfo[]>(FALLBACK_ROLES);
  const [error, setError] = useState<string | null>(null);

  const [modal, setModal] = useState<ModalName>(null);
  const [newTaskStatus, setNewTaskStatus] = useState('todo');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const [showFilters, setShowFilters] = useState(false);
  const [search, setSearch] = useState('');
  const [priority, setPriority] = useState('all');
  const [assignee, setAssignee] = useState('all');
  const [labelFilter, setLabelFilter] = useState('all');

  const loadMembers = useCallback(async () => {
    const [m, t] = await Promise.all([
      api.get<ProjectMember[]>(`/api/projects/${projectId}/members`),
      api.get<ProjectTeam[]>(`/api/projects/${projectId}/teams`),
    ]);
    setMembers(m);
    setTeams(t);
  }, [projectId]);

  const load = useCallback(async () => {
    try {
      const p = await api.get<ProjectDetail>(`/api/projects/${projectId}`);
      setProject(p);
      const [t, l] = await Promise.all([
        api.get<Task[]>(`/api/projects/${projectId}/tasks`),
        api.get<Label[]>(`/api/projects/${projectId}/labels`),
        loadMembers(),
      ]);
      setTasks(t);
      setLabels(l);
      // Ekip rolleri yalnızca sahip ekibin üyelerine açık; değilse sistem rolleri yeterli.
      api.get<RoleInfo[]>(`/api/teams/${p.team_id}/roles`).then(setRoles).catch(() => setRoles(FALLBACK_ROLES));
    } catch (err) {
      setError(err instanceof ApiError && err.status === 404 ? 'Proje bulunamadı ya da erişim yetkiniz yok.' : errorMessage(err));
    }
  }, [projectId, loadMembers]);

  useEffect(() => {
    load();
  }, [load]);

  // Bildirimden gelen ?taskId= parametresi
  useEffect(() => {
    const id = Number(searchParams.get('taskId'));
    if (id) setSelectedId(id);
  }, [searchParams]);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (e: MouseEvent) => !menuRef.current?.contains(e.target as Node) && setMenuOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [menuOpen]);

  const topLevel = useMemo(() => tasks.filter((t) => t.parent_task_id === null), [tasks]);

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

  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('tr');
    return topLevel.filter((t) => {
      if (priority !== 'all' && t.priority !== priority) return false;
      if (assignee === 'me' && !t.assignees.some((a) => a.user_id === user?.id)) return false;
      if (assignee === 'none' && (t.assignees.length > 0 || t.assigned_teams.length > 0)) return false;
      if (!['all', 'me', 'none'].includes(assignee) && !t.assignees.some((a) => a.user_id === Number(assignee))) return false;
      if (labelFilter !== 'all' && !t.labels.some((l) => l.label_id === Number(labelFilter))) return false;
      if (q && !`${t.title} ${t.description ?? ''}`.toLocaleLowerCase('tr').includes(q)) return false;
      return true;
    });
  }, [topLevel, search, priority, assignee, labelFilter, user?.id]);

  const filtersActive = search || priority !== 'all' || assignee !== 'all' || labelFilter !== 'all';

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
        <TopBar title="Yükleniyor…" />
        <div className="page-container text-secondary">Yükleniyor…</div>
      </>
    );
  }

  const access = project.access;
  const selected = tasks.find((t) => t.id === selectedId) ?? null;

  const upsertTask = (task: Task) =>
    setTasks((prev) => (prev.some((t) => t.id === task.id) ? prev.map((t) => (t.id === task.id ? task : t)) : [...prev, task]));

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
    if (searchParams.get('taskId')) router.replace(`/projects/${projectId}`, { scroll: false });
  };

  const menuItem = (label: string, icon: React.ReactNode, name: ModalName) => (
    <button
      onClick={() => {
        setMenuOpen(false);
        setModal(name);
      }}
    >
      {icon} {label}
    </button>
  );

  const doneCount = topLevel.filter((t) => t.status === 'done').length;

  return (
    <>
      <TopBar title="Projeler" />

      <PageHero
        above={
          <>
            <span className={styles.heroChip}>
              {project.visibility === 'private' ? <Lock size={12} /> : <Globe size={12} />}
              {project.team.name}
            </span>
            <span className={styles.heroChip}>{access.role_name}</span>
          </>
        }
        title={project.name}
        subtitle={project.description || undefined}
        actions={
          <>
          <button className="btn btn-secondary" onClick={() => setModal('ai')}>
            <ScrollText size={14} /> <span className={styles.btnLabel}>Yapay zekâ raporu</span>
          </button>
          <button className={`btn  ${showFilters || filtersActive ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setShowFilters(!showFilters)}>
            <Filter size={14} /> <span className={styles.btnLabel}>Filtre</span>
          </button>
          {can(access, 'task.create') && (
            <button
              className="btn btn-primary"
              onClick={() => {
                setNewTaskStatus('todo');
                setModal('new');
              }}
            >
              <Plus size={16} /> Görev
            </button>
          )}
          {can(access, 'task.create') && (
            <button className="btn btn-ai" onClick={() => setModal('ai-plan')}>
              <Sparkles size={14} /> <span className={styles.aiLong}>Yapay zekâ ile görev oluştur</span>
              <span className={styles.aiShort}>Yapay zekâ ile</span>
            </button>
          )}
          <div style={{ position: 'relative' }} ref={menuRef}>
            <button className="btn btn-secondary btn-icon" style={{ width: 40, height: 40 }} onClick={() => setMenuOpen(!menuOpen)} aria-label="Proje menüsü">
              <MoreVertical size={16} />
            </button>
            {menuOpen && (
              <div className={styles.menu}>
                {menuItem('Üyeler ve roller', <Users size={14} />, 'members')}
                {can(access, 'member.invite') && menuItem('Kişi davet et', <UserPlus size={14} />, 'invite')}
                {menuItem('Projedeki ekipler', <Users size={14} />, 'teams')}
                {can(access, 'project.update') && menuItem('Aktivite akışı', <Activity size={14} />, 'activity')}
                {(can(access, 'project.update') || can(access, 'project.delete')) && menuItem('Proje ayarları', <Settings size={14} />, 'settings')}
              </div>
            )}
          </div>
          </>
        }
      >
        <div className={styles.heroProgress}>
          <div className={styles.heroTrack}>
            <span style={{ width: `${topLevel.length ? (doneCount / topLevel.length) * 100 : 0}%` }} />
          </div>
          <span>
            {doneCount}/{topLevel.length} görev tamamlandı
          </span>
        </div>
      </PageHero>

      {showFilters && (
        <div className={styles.filterBar}>
          <input className="input" placeholder="Görevlerde ara" value={search} onChange={(e) => setSearch(e.target.value)} />
          <select className="select" value={priority} onChange={(e) => setPriority(e.target.value)} aria-label="Öncelik">
            <option value="all">Tüm öncelikler</option>
            {Object.entries(PRIORITY_LABELS).map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
          <select className="select" value={assignee} onChange={(e) => setAssignee(e.target.value)} aria-label="Atanan">
            <option value="all">Herkes</option>
            <option value="me">Bana atananlar</option>
            <option value="none">Atanmamış</option>
            {members.map((m) => (
              <option key={m.user.id} value={m.user.id}>{m.user.name}</option>
            ))}
          </select>
          {labels.length > 0 && (
            <select className="select" value={labelFilter} onChange={(e) => setLabelFilter(e.target.value)} aria-label="Etiket">
              <option value="all">Tüm etiketler</option>
              {labels.map((l) => (
                <option key={l.id} value={l.id}>{l.name}</option>
              ))}
            </select>
          )}
          {filtersActive && (
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setSearch('');
                setPriority('all');
                setAssignee('all');
                setLabelFilter('all');
              }}
            >
              Temizle
            </button>
          )}
        </div>
      )}

      <KanbanBoard
        tasks={filtered}
        subtasksByParent={subtasksByParent}
        canAdd={can(access, 'task.create')}
        canMove={(t) => can(access, 'task.update') || t.assignees.some((a) => a.user_id === user.id)}
        onAdd={(status) => {
          setNewTaskStatus(status);
          setModal('new');
        }}
        onOpen={(t) => setSelectedId(t.id)}
        onMove={moveTask}
      />

      {selected && (
        <TaskDetailPanel
          task={selected}
          subtasks={tasks.filter((t) => t.parent_task_id === selected.id)}
          access={access}
          currentUserId={user.id}
          members={members}
          teams={teams}
          labels={labels}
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
