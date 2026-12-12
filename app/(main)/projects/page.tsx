'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { Folder, FolderKanban, Globe, Lock, Plus, Users } from 'lucide-react';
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
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button className={`btn btn-sm ${filter === 'all' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setFilter('all')}>Tümü</button>
            {teams.map((t) => (
              <button key={t.id} className={`btn btn-sm ${filter === t.id ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setFilter(t.id)}>{t.name}</button>
            ))}
          </div>
          {creatableTeams.length > 0 && (
            <button className="btn btn-primary" onClick={() => setShowCreate(true)}><Plus size={18} /> Yeni proje</button>
          )}
        </div>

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
                <div className={styles.cardHeader}>
                  <div className={styles.iconWrapper}><Folder size={22} /></div>
                  {p.visibility === 'public' ? (
                    <span title="Ekibe açık" className="text-tertiary"><Globe size={16} /></span>
                  ) : (
                    <span title="Özel" style={{ color: 'var(--accent-warning)' }}><Lock size={16} /></span>
                  )}
                </div>
                <h4 className={styles.projectTitle}>{p.name}</h4>
                <p className={styles.projectDesc}>{p.description || 'Açıklama eklenmemiş.'}</p>
                <div style={{ margin: '12px 0 4px' }}>
                  <div className="progress-bar"><div className="progress-bar-fill" style={{ width: `${progress}%` }} /></div>
                  <span className="text-tertiary text-xs">{p.done_count}/{p.task_count} görev tamamlandı</span>
                </div>
                <div className={styles.cardFooter}>
                  <span className={styles.teamBadge}>{p.team.name}</span>
                  <div className={styles.metaInfo}>
                    <div className={styles.metaItem} title="Proje üyeleri"><Users size={14} /><span>{p._count.members}</span></div>
                  </div>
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
