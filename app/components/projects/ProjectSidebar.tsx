'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowLeft,
  Globe,
  Lock,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  ScrollText,
  Settings,
  Sparkles,
  UserPlus,
  Users,
  UsersRound,
} from 'lucide-react';
import Avatar from '@/app/components/ui/Avatar';
import { isOverdue } from '@/app/lib/client/format';
import { formatDays, projectTempo } from '@/app/lib/client/project-stats';
import { can, type ProjectDetail, type ProjectMember, type Task } from '@/app/lib/client/types';
import { COLUMNS } from './KanbanBoard';
import styles from './project-page.module.css';

export type SidebarAction = 'new' | 'ai-plan' | 'ai' | 'members' | 'invite' | 'teams' | 'activity' | 'settings';

interface Props {
  project: ProjectDetail;
  tasks: Task[];
  members: ProjectMember[];
  collapsed: boolean;
  onToggle: () => void;
  onAction: (action: SidebarAction) => void;
}

/** Proje sayfasının sol paneli: başlık, ilerleme, durum dağılımı ve tüm eylemler tek sütunda. */
export default function ProjectSidebar({ project, tasks, members, collapsed, onToggle, onAction }: Props) {
  const access = project.access;
  const total = tasks.length;
  const done = tasks.filter((t) => t.status === 'done').length;
  const overdue = tasks.filter(isOverdue).length;
  const pct = total ? Math.round((done / total) * 100) : 0;

  const tempo = useMemo(() => projectTempo(tasks), [tasks]);
  const maxWeek = Math.max(...tempo.weeks.map((w) => w.count));

  const R = 34;
  const C = 2 * Math.PI * R;

  const item = (action: SidebarAction, label: string, icon: React.ReactNode) => (
    <button key={action} className={styles.sideLink} onClick={() => onAction(action)} title={collapsed ? label : undefined}>
      {icon}
      <span className={styles.sideLabel}>{label}</span>
    </button>
  );

  return (
    <aside className={`${styles.side} ${collapsed ? styles.sideCollapsed : ''}`} aria-label="Proje paneli">
      <div className={styles.sideScroll}>
        <div className={styles.sideTop}>
          <Link href="/projects" className={styles.back} title="Projelere dön">
            <ArrowLeft size={16} />
            <span className={styles.sideLabel}>Projeler</span>
          </Link>
          <button className={styles.collapseBtn} onClick={onToggle} aria-label={collapsed ? 'Paneli aç' : 'Paneli daralt'} title={collapsed ? 'Paneli aç' : 'Paneli daralt'}>
            {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
          </button>
        </div>

        <div className={styles.sideHead}>
          <div className={styles.chips}>
            <span className={styles.chip}>
              {project.visibility === 'private' ? <Lock size={11} /> : <Globe size={11} />}
              {project.team.name}
            </span>
            <span className={styles.chip}>{access.role_name}</span>
          </div>
          <h1 className={styles.name}>{project.name}</h1>
          {project.description && <p className={styles.desc}>{project.description}</p>}
        </div>

        {/* İlerleme halkası: daraltılmış panelde de görünür */}
        <div className={styles.progress} title={`${done}/${total} görev tamamlandı`}>
          <span className={styles.ringWrap}>
            <svg className={styles.ring} viewBox="0 0 80 80" aria-hidden>
              <circle cx="40" cy="40" r={R} className={styles.ringTrack} />
              <circle cx="40" cy="40" r={R} className={styles.ringFill} strokeDasharray={C} strokeDashoffset={C * (1 - pct / 100)} />
            </svg>
            <span className={styles.ringPct}>%{pct}</span>
          </span>
          <div className={styles.progressText}>
            <strong>
              {done}/{total} görev
            </strong>
            <span>tamamlandı</span>
            {overdue > 0 && <span className={styles.overdue}>{overdue} gecikmiş</span>}
          </div>
        </div>

        {/* Daraltılmış panelde proje adı dikey yazılır */}
        <span className={styles.vname} aria-hidden>
          {project.name}
        </span>

        <div className={styles.dist}>
          <div className={styles.distBar} aria-hidden>
            {COLUMNS.map((c) => {
              const n = tasks.filter((t) => t.status === c.status).length;
              return n ? <span key={c.status} className={styles[`lane_${c.status}`]} style={{ flexGrow: n }} /> : null;
            })}
          </div>
          <ul className={styles.distLegend}>
            {COLUMNS.map((c) => (
              <li key={c.status}>
                <i className={styles[`lane_${c.status}`]} />
                {c.name}
                <b>{tasks.filter((t) => t.status === c.status).length}</b>
              </li>
            ))}
          </ul>
        </div>

        {tempo.avgDays !== null || tempo.weeks.some((w) => w.count) ? (
          <div className={styles.tempo}>
            <div className={styles.tempoHead}>
              <span>Tempo</span>
              <small>son 6 hafta</small>
            </div>
            <div className={styles.tempoBars} role="img" aria-label={`Haftalık tamamlanan: ${tempo.weeks.map((w) => w.count).join(', ')}`}>
              {tempo.weeks.map((w, i) => (
                <span
                  key={i}
                  className={i === tempo.weeks.length - 1 ? styles.tempoNow : undefined}
                  title={`${w.start.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })} haftası: ${w.count} görev`}
                >
                  <i style={{ height: `${w.count && maxWeek ? Math.max(12, (w.count / maxWeek) * 100) : 0}%` }} />
                  <b>{w.count || ''}</b>
                </span>
              ))}
            </div>
            <dl className={styles.tempoStats}>
              <div>
                <dt>Bu hafta</dt>
                <dd>{tempo.thisWeek} bitti</dd>
              </div>
              <div>
                <dt>Ort. bitirme</dt>
                <dd>{tempo.avgDays === null ? '—' : formatDays(tempo.avgDays)}</dd>
              </div>
            </dl>
          </div>
        ) : null}

        <div className={styles.actionsRow}>
        {can(access, 'task.create') && (
          <div className={styles.primary}>
            <button className={`btn btn-primary ${styles.goldBtn}`} onClick={() => onAction('new')} title={collapsed ? 'Yeni görev' : undefined}>
              <Plus size={16} />
              <span className={styles.sideLabel}>Yeni görev</span>
            </button>
            <button className={`btn btn-ai ${styles.aiBtn}`} onClick={() => onAction('ai-plan')} title={collapsed ? 'Yapay zekâ ile görev oluştur' : undefined}>
              <Sparkles size={15} />
              <span className={styles.sideLabel}>Yapay zekâ ile oluştur</span>
            </button>
          </div>
        )}

        <nav className={styles.sideNav} aria-label="Proje eylemleri">
          {item('ai', 'Yapay zekâ raporu', <ScrollText size={16} />)}
          {item('members', 'Üyeler ve roller', <Users size={16} />)}
          {can(access, 'member.invite') && item('invite', 'Kişi davet et', <UserPlus size={16} />)}
          {item('teams', 'Projedeki ekipler', <UsersRound size={16} />)}
          {can(access, 'project.update') && item('activity', 'Aktivite akışı', <Activity size={16} />)}
          {(can(access, 'project.update') || can(access, 'project.delete')) && item('settings', 'Proje ayarları', <Settings size={16} />)}
        </nav>
        </div>

        {members.length > 0 && (
          <button className={styles.people} onClick={() => onAction('members')} title={collapsed ? `${members.length} üye` : undefined}>
            <span className={styles.peopleStack}>
              {members.slice(0, collapsed ? 1 : 5).map((m) => (
                <Avatar key={m.user.id} user={m.user} size={28} />
              ))}
            </span>
            <span className={styles.sideLabel}>{members.length} üye</span>
          </button>
        )}
      </div>
    </aside>
  );
}
