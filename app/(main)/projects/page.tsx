'use client';

import Link from 'next/link';
import { FolderKanban } from 'lucide-react';
import TopBar from '@/app/components/layout/TopBar/TopBar';
import { projects, teams } from '@/app/lib/mockData';
import styles from './projects.module.css';

export default function ProjectsPage() {
  return (
    <>
      <TopBar title="Projeler" />
      <div className={styles.content}>
        <div className={styles.projectsList}>
          {projects.map((project, i) => {
            const team = teams.find(t => t.id === project.teamId);
            const progress = project.totalTasks > 0
              ? Math.round((project.completedTasks / project.totalTasks) * 100)
              : 0;

            return (
              <Link
                key={project.id}
                href={`/teams/${project.teamId}/projects/${project.id}`}
                className={`${styles.projectCard} animate-slide-up delay-${i + 1}`}
              >
                <div className={styles.projectIcon} style={{ background: team?.color || '#6366f1' }}>
                  <FolderKanban size={20} />
                </div>
                <div className={styles.projectInfo}>
                  <h3>{project.name}</h3>
                  <p>{project.description}</p>
                  <span className={styles.projectTeam}>{team?.name}</span>
                </div>
                <div className={styles.projectProgress}>
                  <div className={styles.progressStats}>
                    <span>{project.completedTasks}/{project.totalTasks}</span>
                    <span>{progress}%</span>
                  </div>
                  <div className="progress-bar">
                    <div className="progress-bar-fill" style={{ width: `${progress}%` }} />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </>
  );
}
