'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { FolderKanban, Globe, Lock, Plus, Users } from 'lucide-react';
import TopBar from '@/app/components/layout/TopBar/TopBar';
import PageHero from '@/app/components/ui/PageHero';
import CreateProjectModal from '@/app/components/projects/CreateProjectModal';
import { api, errorMessage } from '@/app/lib/client/api';
import { prefetchProject } from '@/app/lib/client/project-urls';
import type { ProjectListItem, TeamListItem } from '@/app/lib/client/types';
import styles from './projects.module.css';

const TILES = ['var(--deep-garnet)', 'var(--deep-pine)', 'var(--deep-erguvan)', 'var(--deep-saffron)'];

export default function ProjectsPage() {
  const [projects, setProjects] = useState<ProjectListItem[] | null>(() => api.peek<ProjectListItem[]>('/api/projects') ?? null);
  const [teams, setTeams] = useState<TeamListItem[]>(() => api.peek<TeamListItem[]>('/api/teams') ?? []);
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
      <PageHero
        title="Projeler"
        subtitle="Ekiplerinin yürüttüğü işler. Gizli projeleri yalnızca üyeleri görür."
        actions={creatableTeams.length > 0 && (
            <button className="btn btn-primary" onClick={() => setShowCreate(true)}><Plus size={18} /> Yeni proje</button>
          )}
        overlap={shown.length > 0}
      >
        {teams.length > 1 && (
          <div className="hero-tabs" role="tablist" aria-label="Ekibe göre süz">
            <button role="tab" aria-selected={filter === 'all'} onClick={() => setFilter('all')}>Tümü</button>
            {teams.map((t) => (
              <button role="tab" aria-selected={filter === t.id} key={t.id} onClick={() => setFilter(t.id)}>{t.name}</button>
            ))}
          </div>
        )}
      </PageHero>
      <div className="page-container">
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
              <Link href={`/projects/${p.id}`} key={p.id} onMouseEnter={() => prefetchProject(p.id)} onFocus={() => prefetchProject(p.id)} onTouchStart={() => prefetchProject(p.id)} className={styles.projectCard} style={{ ['--tile' as string]: TILES[p.id % TILES.length] }}>
                <div className={styles.cardTile}>
                  <div className={styles.cardTop}>
                    <span className={styles.teamName}>{p.team.name}</span>
                    {p.visibility === 'public' ? (
                      <span title="Ekibe açık" className={styles.visibility}><Globe size={16} /></span>
                    ) : (
                      <span title="Gizli" className={styles.visibility}><Lock size={16} /></span>
                    )}
                  </div>
                  <h2 className={styles.projectTitle}>{p.name}</h2>
                </div>
                <div className={styles.cardBody}>
                  <p className={styles.projectDesc}>{p.description || 'Açıklama eklenmemiş.'}</p>
                  <div className={styles.cardFooter}>
                    <span className={styles.percent}>%{progress}</span>
                    <div className={styles.progress}>
                      <div className={styles.progressTrack}><span style={{ width: `${progress}%` }} /></div>
                      <div className={styles.progressMeta}>
                        <span>{p.done_count}/{p.task_count} görev</span>
                        <span className={styles.metaItem} title="Proje üyeleri"><Users size={14} />{p._count.members}</span>
                      </div>
                    </div>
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
