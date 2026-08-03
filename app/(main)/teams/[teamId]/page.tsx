'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  Settings,
  Users,
  Copy,
  Plus,
  Lock,
  Globe,
  MoreVertical,
  X,
} from 'lucide-react';
import TopBar from '@/app/components/layout/TopBar/TopBar';
import styles from './team-detail.module.css';

// Phase 1 API Types
export type Team = {
  id: number;
  name: string;
  description: string;
  color: string;
  members: any[];
  projects?: any[];
  createdAt: string;
};

export type Project = {
  id: number;
  name: string;
  description: string;
  team_id: number;
  visibility: 'private' | 'public';
  totalTasks: number;
  completedTasks: number;
  columns: any[];
  createdAt: string;
};

export default function TeamDetailPage() {
  const params = useParams();
  const teamId = params.teamId as string;

  const [teamInfo, setTeamInfo] = useState<Team | undefined>(undefined);
  const [projectsList, setProjectsList] = useState<Project[]>([]);
  const [activeTab, setActiveTab] = useState('projects');
  const [showCreateProject, setShowCreateProject] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // New Project Form State
  const [projectName, setProjectName] = useState('');
  const [projectDesc, setProjectDesc] = useState('');
  const [projectVisibility, setProjectVisibility] = useState<'public' | 'private'>('public');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Invite Modal State
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteRole, setInviteRole] = useState(3);
  const [isInviting, setIsInviting] = useState(false);
  const [inviteLink, setInviteLink] = useState('');

  const storedUserStr = typeof window !== 'undefined' ? localStorage.getItem('currentUser') : null;
  const currentUser = storedUserStr ? JSON.parse(storedUserStr) : null;

  const myTeamRole = useMemo(() => {
    if (!currentUser || !teamInfo) return '';
    const me = teamInfo.members.find(m => m.user?.id === currentUser.id);
    return me ? me.role : '';
  }, [currentUser, teamInfo]);

  // Fetch Team Info and Projects from PostgreSQL API
  const fetchTeamData = useCallback(async () => {
    try {
      if (!currentUser) return;

      // 1. Fetch Teams
      const teamsRes = await fetch(`/api/teams?userId=${currentUser.id}`);
      if (teamsRes.ok) {
        const teamsData = await teamsRes.json();
        const found = teamsData.find((t: any) => t.id === Number(teamId));
        if (found) {
          setTeamInfo({
            id: found.id,
            name: found.name,
            description: found.description || '',
            color: '#6366f1',
            members: found.members?.map((m: any) => ({
              role: m.role.name,
              user: m.user,
              joinedAt: m.joined_at,
            })) || [],
            projects: found.projects || [],
            createdAt: found.created_at,
          });
        }
      }

      // 2. Fetch Projects for this Team
      const projRes = await fetch(`/api/projects?team_id=${teamId}&userId=${currentUser.id}`);
      if (projRes.ok) {
        const data = await projRes.json();
        if (Array.isArray(data)) {
          const mapped: Project[] = data.map((p: any) => ({
            id: p.id,
            name: p.name,
            description: p.description || '',
            team_id: p.team_id,
            visibility: p.visibility || 'public',
            totalTasks: 0, // TaskPhase 2
            completedTasks: 0, // TaskPhase 2
            columns: [],
            createdAt: p.created_at,
          }));
          setProjectsList(mapped);
        }
      }
    } catch (e) {
      console.error('Fetch team data error:', e);
    } finally {
      setIsLoading(false);
    }
  }, [teamId]);

  useEffect(() => {
    fetchTeamData();
  }, [fetchTeamData]);

  if (!teamInfo && !isLoading) {
    return (
      <>
        <TopBar title="Ekip Bulunamadı" />
        <div className={styles.notFound}>
          <h2>Ekip bulunamadı</h2>
          <p className="text-secondary">Bu ekip mevcut değil veya erişim izniniz yok.</p>
          <Link href="/teams" className="btn btn-primary">Ekiplere Dön</Link>
        </div>
      </>
    );
  }

  const team = teamInfo || {
    id: Number(teamId),
    name: 'Yükleniyor...',
    description: '',
    color: '#6366f1',
    members: [],
    projects: [],
    createdAt: new Date().toISOString(),
  };

  const handleCopyInvite = () => {
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectName.trim()) return;

    setIsSubmitting(true);

    try {
      const storedUserStr = localStorage.getItem('currentUser');
      if (!storedUserStr) {
        alert('Lütfen önce giriş yapın.');
        return;
      }
      const currentUser = JSON.parse(storedUserStr);

      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: projectName,
          description: projectDesc,
          team_id: Number(teamId),
          visibility: projectVisibility,
          created_by: currentUser.id,
        }),
      });

      if (res.ok) {
        await fetchTeamData();
      } else {
        let data;
        try {
          data = await res.json();
        } catch (e) {
          data = { error: 'Sunucu hatası. JSON alınamadı.' };
        }
        console.error('Project creation failed:', data);
        alert(data.error || 'Proje oluşturulamadı.');
      }

      setShowCreateProject(false);
      setProjectName('');
      setProjectDesc('');
    } catch (err) {
      console.error('Create project error:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleInviteMember = async (e: React.FormEvent) => {
    e.preventDefault();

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
          teamId: Number(teamId),
          invitedBy: currentUser.id,
          roleId: inviteRole,
        }),
      });

      const data = await res.json();
      
      if (res.ok) {
        setInviteLink(data.inviteUrl);
      } else {
        alert(data.error || 'Link oluşturulamadı.');
      }
    } catch (err) {
      console.error('Invite member error:', err);
    } finally {
      setIsInviting(false);
    }
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(inviteLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const getRoleBadgeClass = (role: string) => {
    switch (role) {
      case 'Admin': return 'badge-danger';
      case 'Project Manager': return 'badge-warning';
      case 'Member': return 'badge-primary';
      case 'Viewer': return 'badge-neutral';
      default: return 'badge-neutral';
    }
  };

  const getRoleLabel = (role: string) => {
    switch (role) {
      case 'Admin': return 'Yönetici';
      case 'Project Manager': return 'Proje Yöneticisi';
      case 'Member': return 'Üye';
      case 'Viewer': return 'İzleyici';
      default: return role;
    }
  };

  return (
    <>
      <TopBar breadcrumb="Ekiplerim" title={team.name} />
      <div className={styles.content}>
        {/* Team Banner */}
        <div className={styles.banner}>
          <div className={styles.bannerLeft}>
            <div className={styles.teamIcon} style={{ background: team.color }}>
              {team.name.charAt(0)}
            </div>
            <div className={styles.bannerInfo}>
              <div className={styles.bannerTitleRow}>
                <h2>{team.name}</h2>
              </div>
              <p className={styles.bannerDesc}>{team.description}</p>
              <div className={styles.bannerStats}>
                <span><Users size={14} /> {team.members.length} üye</span>
                <span>•</span>
                <span>{projectsList.length} proje</span>
              </div>
            </div>
          </div>
          <div className={styles.bannerActions}>
            <button className="btn btn-secondary btn-sm" onClick={handleCopyInvite}>
              <Copy size={14} />
              {copied ? 'Kopyalandı!' : 'Davet Linki'}
            </button>
            <button className="btn btn-ghost btn-icon">
              <Settings size={18} />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="tabs">
          {[
            { key: 'projects', label: 'Projeler' },
            { key: 'members', label: 'Üyeler' },
          ].map(tab => (
            <button
              key={tab.key}
              className={`tab ${activeTab === tab.key ? 'tab-active' : ''}`}
              onClick={() => setActiveTab(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        {activeTab === 'projects' && (
          <div className={styles.projectsTab}>
            <div className={styles.tabHeader}>
              <h3>Projeler ({projectsList.length})</h3>
              <button className="btn btn-primary btn-sm" onClick={() => setShowCreateProject(true)}>
                <Plus size={16} /> Yeni Proje
              </button>
            </div>
            <div className={styles.projectsList}>
              {projectsList.map((project) => {
                const progress = project.totalTasks > 0
                  ? Math.round((project.completedTasks / project.totalTasks) * 100)
                  : 0;

                return (
                  <Link
                    key={project.id}
                    href={`/projects/${project.id}`}
                    className={styles.projectCard}
                  >
                    <div className={styles.projectInfo}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                        <h4 style={{ margin: 0 }}>{project.name}</h4>
                        <span className={`badge ${project.visibility === 'public' ? 'badge-success' : 'badge-warning'}`} style={{ padding: '0.1rem 0.4rem', fontSize: '0.7rem' }}>
                          {project.visibility === 'public' ? <><Globe size={10} /> Public</> : <><Lock size={10} /> Private</>}
                        </span>
                      </div>
                      <p>{project.description}</p>
                    </div>
                    <div className={styles.projectProgress}>
                      <div className={styles.progressInfo}>
                        <span>{project.completedTasks}/{project.totalTasks} görev</span>
                        <span>{progress}%</span>
                      </div>
                      <div className="progress-bar">
                        <div className="progress-bar-fill" style={{ width: `${progress}%` }} />
                      </div>
                    </div>
                  </Link>
                );
              })}
              {projectsList.length === 0 && (
                <div className="empty-state">
                  <div className="empty-state-icon">📁</div>
                  <div className="empty-state-title">Henüz proje yok</div>
                  <p className="empty-state-desc">İlk projenizi oluşturarak başlayın.</p>
                  <button className="btn btn-primary" onClick={() => setShowCreateProject(true)}>
                    <Plus size={16} /> Proje Oluştur
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'members' && (
          <div className={styles.membersTab}>
            <div className={styles.tabHeader}>
              <h3>Üyeler ({team.members.length})</h3>
              {myTeamRole === 'Admin' && (
                <button className="btn btn-primary btn-sm" onClick={() => setShowInviteModal(true)}>
                  <Plus size={16} /> Davet Et
                </button>
              )}
            </div>
            <div className={styles.membersTable}>
              <div className={styles.tableHeader}>
                <span className={styles.colUser}>Kullanıcı</span>
                <span className={styles.colRole}>Rol</span>
                <span className={styles.colDate}>Katılma Tarihi</span>
                <span className={styles.colAction}></span>
              </div>
              {team.members.map((member) => (
                <div key={member.user?.id} className={styles.memberRow}>
                  <div className={`${styles.colUser} ${styles.memberUser}`}>
                    <div className={styles.memberAvatar} style={{ background: '#6366f1' }}>
                      {member.user?.name ? member.user.name.charAt(0).toUpperCase() : 'U'}
                    </div>
                    <div>
                      <span className={styles.memberName}>{member.user?.name || 'Kullanıcı'}</span>
                      <span className={styles.memberEmail}>{member.user?.email || ''}</span>
                    </div>
                  </div>
                  <div className={styles.colRole}>
                    <span className={`badge ${getRoleBadgeClass(member.role)}`}>
                      {getRoleLabel(member.role)}
                    </span>
                  </div>
                  <div className={styles.colDate}>
                    <span className="text-secondary text-sm">
                      {new Date(member.joinedAt || Date.now()).toLocaleDateString('tr-TR')}
                    </span>
                  </div>
                  <div className={styles.colAction}>
                    <button className="btn btn-ghost btn-icon">
                      <MoreVertical size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Create Project Modal */}
      {showCreateProject && (
        <div className="modal-overlay" onClick={() => setShowCreateProject(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Yeni Proje Oluştur</h3>
              <button className="modal-close" onClick={() => setShowCreateProject(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateProject}>
              <div className="modal-body">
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
                <button type="button" className="btn btn-secondary" onClick={() => setShowCreateProject(false)}>İptal</button>
                <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
                  {isSubmitting ? 'Oluşturuluyor...' : 'Oluştur'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Invite Member Modal */}
      {showInviteModal && (
        <div className="modal-overlay" onClick={() => setShowInviteModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Ekibe Davet Et</h3>
              <button className="modal-close" onClick={() => setShowInviteModal(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleInviteMember}>
              <div className="modal-body">
                <div className="input-group">
                  <label className="input-label">Rol Seçin</label>
                  <select
                    className="input"
                    value={inviteRole}
                    onChange={e => setInviteRole(Number(e.target.value))}
                    disabled={!!inviteLink}
                  >
                    <option value={1} style={{ background: 'var(--surface)', color: 'var(--text-color)' }}>Yönetici</option>
                    <option value={2} style={{ background: 'var(--surface)', color: 'var(--text-color)' }}>Proje Yöneticisi</option>
                    <option value={3} style={{ background: 'var(--surface)', color: 'var(--text-color)' }}>Üye</option>
                    <option value={4} style={{ background: 'var(--surface)', color: 'var(--text-color)' }}>İzleyici</option>
                  </select>
                </div>

                {inviteLink && (
                  <div style={{ marginTop: '16px', padding: '12px', background: 'rgba(99, 102, 241, 0.1)', borderRadius: '8px', border: '1px solid rgba(99, 102, 241, 0.3)' }}>
                    <label className="input-label" style={{ color: '#818cf8', marginBottom: '8px' }}>Davet Linki (Kopyala)</label>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <input 
                        type="text" 
                        readOnly 
                        value={inviteLink} 
                        className="input" 
                        style={{ flex: 1, fontFamily: 'monospace', fontSize: '13px' }} 
                      />
                      <button 
                        type="button" 
                        className="btn btn-primary"
                        onClick={copyToClipboard}
                      >
                        <Copy size={16} />
                      </button>
                    </div>
                    {copied && <span style={{ color: '#10b981', fontSize: '12px', marginTop: '4px', display: 'block' }}>Kopyalandı!</span>}
                  </div>
                )}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => { setShowInviteModal(false); setInviteLink(''); }}>Kapat</button>
                {!inviteLink && (
                  <button type="submit" className="btn btn-primary" disabled={isInviting}>
                    {isInviting ? 'Oluşturuluyor...' : 'Link Oluştur'}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
