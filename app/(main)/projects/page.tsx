'use client';
import { useState, useEffect } from 'react';
import { Folder, Users, Star, Plus, Shield, Globe } from 'lucide-react';
import Link from 'next/link';
import styles from './projects.module.css';

export default function GlobalProjectsPage() {
  const [projects, setProjects] = useState<any[]>([]);
  const [currentUser, setCurrentUser] = useState<any>(null);

  useEffect(() => {
    const stored = localStorage.getItem('currentUser');
    if (stored) {
      const user = JSON.parse(stored);
      setCurrentUser(user);
      
      fetch(`/api/projects?userId=${user.id}`)
        .then(res => res.json())
        .then(data => setProjects(Array.isArray(data) ? data : []))
        .catch(e => console.error(e));
    }
  }, []);

  if (!currentUser) return <div>Yükleniyor...</div>;

  return (
    <div className={styles.pageContainer}>
      <div className={styles.header}>
        <h2 className={styles.pageTitle}>Tüm Projeler</h2>
        <button className={styles.newProjectBtn}>
          <Plus size={18} />
          Yeni Proje
        </button>
      </div>

      <div className={styles.projectsGrid}>
        {projects.length === 0 && (
          <p style={{ color: 'var(--text-muted)' }}>Dahil olduğunuz bir proje bulunamadı.</p>
        )}
        {projects.map(project => (
          <Link href={`/projects/${project.id}`} key={project.id} className={styles.projectCard}>
            <div className={styles.cardHeader}>
              <div className={styles.iconWrapper}>
                <Folder size={24} />
              </div>
              {project.visibility === 'public' ? (
                <Globe size={16} color="#94a3b8" title="Herkese Açık (Public)" />
              ) : (
                <Shield size={16} color="#f59e0b" title="Özel (Private)" />
              )}
            </div>
            
            <h4 className={styles.projectTitle}>{project.name}</h4>
            <p className={styles.projectDesc}>
              {project.description || 'Bu proje için henüz bir açıklama eklenmemiş.'}
            </p>

            <div className={styles.cardFooter}>
              <span className={styles.teamBadge}>
                {project.team?.name || 'Bireysel'}
              </span>
              
              <div className={styles.metaInfo}>
                <div className={styles.metaItem} title="Proje Üyeleri">
                  <Users size={14} />
                  <span>{project._count?.members || 1}</span>
                </div>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
