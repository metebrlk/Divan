'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { FolderKanban, Globe, Lock, Plus, Users } from 'lucide-react';
import TopBar from '@/app/components/layout/TopBar/TopBar';
import CreateProjectModal from '@/app/components/projects/CreateProjectModal';
import { api, errorMessage } from '@/app/lib/client/api';
import type { ProjectListItem, TeamListItem } from '@/app/lib/client/types';
import styles from './projects.module.css';

export default function ProjectsPage() {
  const [projects, setProjects] = useState<ProjectListItem[] | null>(null);
  const [teams, setTeams] = useState<TeamListItem[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [filter, setFilter] = useState<number | 'all'>('all');

  useEffect(() => {
    Promise.all([api.get<ProjectListItem[]>('/api/projects'), api.get<TeamListItem[]>('/api/teams')])
      .then(([p, t]) => {
        setProjects(p);
        setTeams(t);
      })
      .catch((e) => toast.error(errorMessage(e)));
  }, []);

  const creatableTeams = teams.filter((t) => t.my_permissions.includes('project.create'));
  const shown = (projects ?? []).filter((p) => filter === 'all' || p.team_id === filter);

  return (
    <>
      <TopBar title="Projeler" />
      <div className="page-container">
        <div className="page-header">
          <div>
            <h1>Projeler</h1>
            <p>Ekiplerinin yürüttüğü işler. Gizli projeleri yalnızca üyeleri görür.</p>
          </div>
          {creatableTeams.length > 0 && (
            <button className="btn btn-primary" onClick={() => setShowCreate(true)}><Plus size={18} /> Yeni proje</button>
          )}
        </div>

        {teams.length > 1 && (
          <div className={styles.filters} role="tablist" aria-label="Ekibe göre süz">
            <button role="tab" aria-selected={filter === 'all'} className={filter === 'all' ? styles.filterActive : ''} onClick={() => setFilter('all')}>Tümü</button>
            {teams.map((t) => (
              <button role="tab" aria-selected={filter === t.id} key={t.id} className={filter === t.id ? styles.filterActive : ''} onClick={() => setFilter(t.id)}>{t.name}</button>
            ))}
          </div>
        )}

        {projects && shown.length === 0 && (
          <div className="empty-state">
            <div className="empty-state-icon"><FolderKanban size={32} /></div>
            <div className="empty-state-title">Görebildiğiniz bir proje yok</div>
            <p className="empty-state-desc">
              {teams.length === 0 ? 'Proje oluşturmak için önce bir ekip kurun ya da bir ekibe katılın.' : 'Ekiplerinizden birinde yeni bir proje başlatın.'}
            </p>
            {teams.length === 0 ? (
              <Link href="/teams" className="btn btn-primary">Ekiplere git</Link>
            ) : creatableTeams.length > 0 && (
              <button className="btn btn-primary" onClick={() => setShowCreate(true)}><Plus size={18} /> Proje oluştur</button>
            )}
          </div>
        )}

        <div className={styles.projectsGrid}>
          {shown.map((p) => {
            const progress = p.task_count ? Math.round((p.done_count / p.task_count) * 100) : 0;
            return (
              <Link href={`/projects/${p.id}`} key={p.id} className={styles.projectCard}>
                <div className={styles.cardTop}>
                  <span className={styles.teamName}>{p.team.name}</span>
                  {p.visibility === 'public' ? (
                    <span title="Ekibe açık" className={styles.visibility}><Globe size={14} /></span>
                  ) : (
                    <span title="Gizli" className={styles.visibility}><Lock size={14} /></span>
                  )}
                </div>
                <h2 className={styles.projectTitle}>{p.name}</h2>
                <p className={styles.projectDesc}>{p.description || 'Açıklama eklenmemiş.'}</p>
                <div className={styles.cardFooter}>
                  <div className={styles.progress}>
                    <div className={styles.progressTrack}><span style={{ width: `${progress}%` }} /></div>
                    <span>{p.done_count}/{p.task_count} görev</span>
                  </div>
                  <div className={styles.metaItem} title="Proje üyeleri"><Users size={14} /><span>{p._count.members}</span></div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
      {showCreate && <CreateProjectModal teams={creatableTeams} onClose={() => setShowCreate(false)} />}
    </>
  );
}
