'use client';
import { useState, useEffect, useCallback } from 'react';
import { Folder, Users, Plus, Shield, Globe, X, Lock } from 'lucide-react';
import Link from 'next/link';
import styles from './projects.module.css';

export default function GlobalProjectsPage() {
  const [projects, setProjects] = useState<any[]>([]);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [teams, setTeams] = useState<any[]>([]);

  // Create project modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [projectName, setProjectName] = useState('');
  const [projectDesc, setProjectDesc] = useState('');
  const [selectedTeamId, setSelectedTeamId] = useState('');
  const [projectVisibility, setProjectVisibility] = useState<'public' | 'private'>('public');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchData = useCallback(async (user: any) => {
    try {
      const [projRes, teamsRes] = await Promise.all([
        fetch(`/api/projects?userId=${user.id}`),
        fetch(`/api/teams?userId=${user.id}`),
      ]);

      if (projRes.ok) {
        const data = await projRes.json();
        setProjects(Array.isArray(data) ? data : []);
      }
      if (teamsRes.ok) {
        const data = await teamsRes.json();
        setTeams(Array.isArray(data) ? data : []);
      }
    } catch (e) {
      console.error(e);
    }
  }, []);

  useEffect(() => {
    const stored = localStorage.getItem('currentUser');
    if (stored) {
      const user = JSON.parse(stored);
      setCurrentUser(user);
      fetchData(user);
    }
  }, [fetchData]);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectName.trim() || !selectedTeamId) return;

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: projectName,
          description: projectDesc,
          team_id: Number(selectedTeamId),
          visibility: projectVisibility,
          created_by: currentUser.id,
        }),
      });

      if (res.ok) {
        setShowCreateModal(false);
        setProjectName('');
        setProjectDesc('');
        setSelectedTeamId('');
        fetchData(currentUser);
      } else {
        const data = await res.json().catch(() => ({ error: 'Sunucu hatası' }));
        alert(data.error || 'Proje oluşturulamadı.');
      }
    } catch (err) {
      console.error('Create project error:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!currentUser) return <div>Yükleniyor...</div>;

  return (
    <div className={styles.pageContainer}>
      <div className={styles.header}>
        <h2 className={styles.pageTitle}>Tüm Projeler</h2>
        <button className={styles.newProjectBtn} onClick={() => setShowCreateModal(true)}>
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
                <span title="Herkese Açık (Public)"><Globe size={16} color="#94a3b8" /></span>
              ) : (
                <span title="Özel (Private)"><Shield size={16} color="#f59e0b" /></span>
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

      {/* Create Project Modal */}
      {showCreateModal && (
        <div className="modal-overlay" onClick={() => setShowCreateModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Yeni Proje Oluştur</h3>
              <button className="modal-close" onClick={() => setShowCreateModal(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateProject}>
              <div className="modal-body">
                <div className="input-group">
                  <label className="input-label">Ekip Seçimi</label>
                  <select
                    className="input"
                    value={selectedTeamId}
                    onChange={e => setSelectedTeamId(e.target.value)}
                    required
                  >
                    <option value="">Hangi ekip için proje oluşturmak istiyorsunuz?</option>
                    {teams.map(team => (
                      <option key={team.id} value={team.id}>{team.name}</option>
                    ))}
                  </select>
                </div>
                <div className="input-group">
                  <label className="input-label">Proje Adı</label>
                  <input
                    type="text"
                    className="input"
                    placeholder="Örn: Website Redesign"
                    value={projectName}
                    onChange={e => setProjectName(e.target.value)}
                    required
                  />
                </div>
                <div className="input-group">
                  <label className="input-label">Açıklama</label>
                  <textarea
                    className="input textarea"
                    placeholder="Proje hakkında kısa bir açıklama..."
                    value={projectDesc}
                    onChange={e => setProjectDesc(e.target.value)}
                  />
                </div>
                <div className="input-group">
                  <label className="input-label">Görünürlük</label>
                  <div className="button-group">
                    <button
                      type="button"
                      className={`btn btn-sm ${projectVisibility === 'public' ? 'btn-primary' : 'btn-ghost'}`}
                      onClick={() => setProjectVisibility('public')}
                      style={{ flex: 1 }}
                    >
                      <Globe size={16} /> Public (Ekibe Açık)
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${projectVisibility === 'private' ? 'btn-primary' : 'btn-ghost'}`}
                      onClick={() => setProjectVisibility('private')}
                      style={{ flex: 1 }}
                    >
                      <Lock size={16} /> Private (Gizli)
                    </button>
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowCreateModal(false)}>İptal</button>
                <button type="submit" className="btn btn-primary" disabled={isSubmitting || !selectedTeamId}>
                  {isSubmitting ? 'Oluşturuluyor...' : 'Oluştur'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
