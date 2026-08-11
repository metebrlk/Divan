'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { toast } from 'react-hot-toast';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  Settings,
  Users,
  Copy,
  Plus,
  Lock,
  Globe,
  MoreVertical,
  X,
  Trash2,
} from 'lucide-react';
import TopBar from '@/app/components/layout/TopBar/TopBar';
import styles from './team-detail.module.css';

// Phase 1 API Types
export type Team = {
  id: number;
  name: string;
  description: string;
  color: string;
  team_code?: string;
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

const PERMISSION_LABELS: Record<string, string> = {
  'task.create': 'Görev Oluştur',
  'task.update': 'Görev Düzenle',
  'task.delete': 'Görev Sil',
  'task.assign': 'Görev Ata',
  'task.view': 'Görevleri Gör',
  'project.create': 'Proje Oluştur',
  'project.update': 'Proje Düzenle',
  'project.delete': 'Proje Sil',
  'project.view': 'Projeleri Gör',
  'member.invite': 'Üye Davet Et',
  'member.remove': 'Üye Çıkar',
  'member.role_change': 'Üye Rolü Değiştir',
  'team.update': 'Takımı Düzenle',
  'team.delete': 'Takımı Sil',
  'meeting.create': 'Toplantı Oluştur',
  'meeting.update': 'Toplantı Düzenle',
  'meeting.delete': 'Toplantı Sil',
  'comment.create': 'Yorum Yap',
  'comment.delete': 'Yorum Sil',
  'attachment.upload': 'Dosya Yükle',
  'attachment.delete': 'Dosya Sil',
};

export default function TeamDetailPage() {
  const params = useParams();
  const router = useRouter();
  const teamId = params.teamId as string;

  const [teamInfo, setTeamInfo] = useState<Team | undefined>(undefined);
  const [projectsList, setProjectsList] = useState<Project[]>([]);
  const [activeTab, setActiveTab] = useState('projects');
  const [showCreateProject, setShowCreateProject] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [myTeamRoleId, setMyTeamRoleId] = useState<number>(4);
  const [myPermissions, setMyPermissions] = useState<string[]>([]);

  const hasPerm = useCallback((perm: string) => {
    if (myTeamRoleId === 1) return true; // Admin bypass
    return myPermissions.includes(perm);
  }, [myTeamRoleId, myPermissions]);

  // In-app invite states
  const [inviteTab, setInviteTab] = useState<'in_app' | 'link'>('in_app');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);

  // Roles State
  const [roles, setRoles] = useState<any[]>([]);
  const [permissions, setPermissions] = useState<any[]>([]);
  const [showRoleModal, setShowRoleModal] = useState(false);
  const [newRoleName, setNewRoleName] = useState('');
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);
  const [isCreatingRole, setIsCreatingRole] = useState(false);
  const [editingRoleId, setEditingRoleId] = useState<number | null>(null);
  const [showViewRoleModal, setShowViewRoleModal] = useState(false);
  const [viewingRole, setViewingRole] = useState<any>(null);

  // New Project Form State
  const [projectName, setProjectName] = useState('');
  const [projectDesc, setProjectDesc] = useState('');
  const [projectVisibility, setProjectVisibility] = useState<'public' | 'private'>('public');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [isUpdatingRole, setIsUpdatingRole] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);

  // Invite Modal State
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteRole, setInviteRole] = useState(3);
  const [isInviting, setIsInviting] = useState(false);
  const [inviteLink, setInviteLink] = useState('');
  const [inviteLimit, setInviteLimit] = useState(1);

  // Team Settings State
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [editTeamName, setEditTeamName] = useState('');
  const [editTeamDesc, setEditTeamDesc] = useState('');
  const [isUpdatingTeam, setIsUpdatingTeam] = useState(false);
  const [isDeletingTeam, setIsDeletingTeam] = useState(false);

  // Custom Confirm Modal State
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmText?: string;
    isDanger?: boolean;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {}
  });

  const requestConfirm = (title: string, message: string, onConfirm: () => void, confirmText = 'Onayla', isDanger = true) => {
    setConfirmModal({
      isOpen: true,
      title,
      message,
      onConfirm,
      confirmText,
      isDanger
    });
  };

  useEffect(() => {
    const storedUserStr = typeof window !== 'undefined' ? localStorage.getItem('currentUser') : null;
    if (storedUserStr) setCurrentUser(JSON.parse(storedUserStr));
  }, []);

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
            team_code: found.team_code,
            color: '#6366f1',
            members: found.members?.map((m: any) => ({
              role: m.role.name,
              role_id: m.role.id,
              permissions: m.role.role_permissions?.map((rp: any) => rp.permission.permission_key) || [],
              user: m.user,
              joinedAt: m.joined_at,
            })) || [],
            projects: found.projects || [],
            createdAt: found.created_at,
          });
          const me = found.members.find((m: any) => m.user.id === currentUser.id);
          if (me) {
            setMyTeamRoleId(me.role.id);
            setMyPermissions(me.role.role_permissions?.map((rp: any) => rp.permission.permission_key) || []);
          }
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

      // 3. Fetch Permissions & Roles
      const [permRes, rolesRes] = await Promise.all([
        fetch('/api/permissions'),
        fetch(`/api/teams/${teamId}/roles`)
      ]);

      if (permRes.ok) {
        const perms = await permRes.json();
        setPermissions(perms);
      }
      if (rolesRes.ok) {
        const rData = await rolesRes.json();
        setRoles(rData);
      }

    } catch (e) {
      console.error('Fetch team data error:', e);
    } finally {
      setIsLoading(false);
    }
  }, [teamId, currentUser]);

  useEffect(() => {
    if (currentUser) fetchTeamData();
  }, [fetchTeamData, currentUser]);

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

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectName.trim()) return;

    setIsSubmitting(true);

    try {
      const storedUserStr = localStorage.getItem('currentUser');
      if (!storedUserStr) {
        toast.error('Lütfen önce giriş yapın.');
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
        toast.error(data?.error || "Bir hata oluştu");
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
          maxUses: inviteLimit,
        }),
      });

      const data = await res.json();
      
      if (res.ok) {
        setInviteLink(data.inviteUrl);
      } else {
        toast.error("Bir hata oluştu");
      }
    } catch (err) {
      console.error('Invite member error:', err);
    } finally {
      setIsInviting(false);
    }
  };

  const handleSearchUser = async () => {
    if (!searchQuery.trim() || !currentUser) return;
    setIsSearching(true);
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(searchQuery)}&userId=${currentUser.id}`);
      const data = await res.json();
      if (Array.isArray(data)) {
        const usersOnly = data.filter((item: any) => item.type === 'user').map((u: any) => ({
          id: u.id,
          name: u.title,
          email: u.subtitle
        }));
        setSearchResults(usersOnly);
      }
    } catch (e) {
      console.error('User search error:', e);
    } finally {
      setIsSearching(false);
    }
  };

  const handleSendInAppInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId) {
      toast.error('Lütfen davet edilecek bir kullanıcı seçin.');
      return;
    }
    setIsInviting(true);
    try {
      const storedUserStr = localStorage.getItem('currentUser');
      const currentUser = storedUserStr ? JSON.parse(storedUserStr) : null;
      if (!currentUser) return;

      const res = await fetch(`/api/teams/${teamId}/invitations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invitedUserId: selectedUserId,
          invitedBy: currentUser.id,
          roleId: inviteRole
        })
      });
      const data = await res.json();
      if (res.ok) {
        toast.success('Davet başarıyla gönderildi.');
        setShowInviteModal(false);
        setSearchQuery('');
        setSearchResults([]);
        setSelectedUserId(null);
      } else {
        toast.error(data?.error || "Bir hata oluştu");
      }
    } catch (e) {
      console.error(e);
      toast.error('Davet gönderilirken hata oluştu.');
    } finally {
      setIsInviting(false);
    }
  };

  const handleUpdateRole = async (targetUserId: number, newRoleId: number) => {
    if (!currentUser) return;
    setIsUpdatingRole(true);
    try {
      const res = await fetch(`/api/teams/${teamId}/members`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          target_user_id: targetUserId,
          current_user_id: currentUser.id,
          new_role_id: newRoleId
        })
      });
      if (res.ok) {
        await fetchTeamData();
      } else {
        const data = await res.json();
        toast.error("Bir hata oluştu");
      }
    } catch (err) {
      console.error('Update role error:', err);
    } finally {
      setIsUpdatingRole(false);
    }
  };

  const handleKickMember = (targetUserId: number) => {
    requestConfirm('Üyeyi Çıkar', 'Bu kişiyi ekipten atmak istediğinize emin misiniz?', async () => {
      if (!currentUser) return;
      setOpenMenuId(null);
      try {
        const res = await fetch(`/api/teams/${teamId}/members?target_user_id=${targetUserId}&current_user_id=${currentUser.id}`, {
          method: 'DELETE'
        });
        if (res.ok) {
          await fetchTeamData();
        } else {
          const data = await res.json();
          toast.error("Bir hata oluştu");
        }
      } catch (err) {
        console.error('Kick member error:', err);
      } finally {
        setConfirmModal(prev => ({ ...prev, isOpen: false }));
      }
    }, 'Çıkar', true);
  };

  const handleLeaveTeam = () => {
    requestConfirm('Ekipten Ayrıl', 'Bu ekipten ayrılmak istediğinize emin misiniz?', async () => {
      if (!currentUser) return;
      try {
        const res = await fetch(`/api/teams/${teamId}/members?target_user_id=${currentUser.id}&current_user_id=${currentUser.id}`, {
          method: 'DELETE'
        });
        if (res.ok) {
          toast.success('Ekipten ayrıldınız');
          router.push('/teams');
        } else {
          toast.error('Ayrılırken hata oluştu');
        }
      } catch (e) {
        console.error('Leave team error:', e);
        toast.error('Sunucu hatası');
      } finally {
        setConfirmModal(prev => ({ ...prev, isOpen: false }));
      }
    }, 'Ayrıl', true);
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(inviteLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleOpenSettings = () => {
    if (teamInfo) {
      setEditTeamName(teamInfo.name);
      setEditTeamDesc(teamInfo.description || '');
      setShowSettingsModal(true);
    }
  };

  const handleUpdateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTeamName.trim() || !currentUser) return;
    setIsUpdatingTeam(true);
    try {
      const res = await fetch(`/api/teams/${teamId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: editTeamName, description: editTeamDesc, current_user_id: currentUser.id })
      });
      if (res.ok) {
        toast.success('Ekip ayarları güncellendi');
        setShowSettingsModal(false);
        fetchTeamData();
      } else {
        const data = await res.json();
        toast.error(data.error || 'Hata oluştu');
      }
    } catch(err) {
      console.error(err);
      toast.error('Sunucu hatası');
    } finally {
      setIsUpdatingTeam(false);
    }
  };

  const handleDeleteTeam = () => {
    requestConfirm('Ekibi Sil', 'Bu ekibi silmek istediğinize emin misiniz? Bu işlem geri alınamaz.', async () => {
      if (!currentUser) return;
      setIsDeletingTeam(true);
      try {
        const res = await fetch(`/api/teams/${teamId}?current_user_id=${currentUser.id}`, {
          method: 'DELETE'
        });
        if (res.ok) {
          toast.success('Ekip silindi');
          router.push('/teams');
        } else {
          const data = await res.json();
          toast.error(data.error || 'Hata oluştu');
        }
      } catch(err) {
        console.error(err);
        toast.error('Sunucu hatası');
      } finally {
        setIsDeletingTeam(false);
        setConfirmModal(prev => ({ ...prev, isOpen: false }));
      }
    }, 'Ekibi Sil', true);
  };

  const handleCreateOrUpdateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoleName.trim()) {
      toast.error('Lütfen bir rol adı girin');
      return;
    }
    setIsCreatingRole(true);
    try {
      const url = editingRoleId 
        ? `/api/teams/${teamId}/roles/${editingRoleId}?userId=${currentUser?.id}`
        : `/api/teams/${teamId}/roles?userId=${currentUser?.id}`;
      
      const method = editingRoleId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newRoleName,
          permissions: selectedPermissions,
        }),
      });

      if (res.ok) {
        toast.success(editingRoleId ? 'Özel rol başarıyla güncellendi!' : 'Özel rol başarıyla oluşturuldu!');
        setShowRoleModal(false);
        fetchTeamData();
      } else {
        const data = await res.json();
        toast.error(data.error || 'İşlem başarısız');
      }
    } catch (err) {
      toast.error('Sunucu hatası');
    } finally {
      setIsCreatingRole(false);
    }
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
              <div className={styles.bannerTitleRow} style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                <h2 style={{ margin: 0 }}>{team.name}</h2>
                {team.team_code && (myTeamRole === 'Admin' || myTeamRole === 'Project Manager') && (
                  <span className="badge" style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', color: 'var(--text-color)', display: 'flex', gap: '6px', alignItems: 'center', padding: '6px 10px' }}>
                    Kod: <strong>{team.team_code}</strong>
                    <Copy 
                      size={14} 
                      style={{ cursor: 'pointer', opacity: 0.7 }} 
                      onClick={() => {
                        navigator.clipboard.writeText(team.team_code!);
                        toast.success('Ekip kodu kopyalandı!');
                      }} 
                    />
                  </span>
                )}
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
            <button className="btn btn-ghost btn-icon" onClick={handleOpenSettings}>
              <Settings size={18} />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="tabs">
          {[
            { key: 'projects', label: 'Projeler' },
            { key: 'members', label: 'Üyeler' },
            { key: 'roles', label: 'Roller ve Yetkiler', show: myTeamRoleId === 1 },
          ].filter(t => t.show !== false).map(tab => (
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
              {hasPerm('project.create') && (
                <button className="btn btn-primary btn-sm" onClick={() => setShowCreateProject(true)}>
                  <Plus size={16} /> Yeni Proje
                </button>
              )}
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

        {activeTab === 'roles' && (
          <div className={styles.rolesTab} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div className={styles.tabHeader} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3>Takım Rolleri ({roles.length})</h3>
                <p className="text-secondary" style={{ fontSize: '14px', marginTop: '4px' }}>Bu takımda geçerli olan roller ve yetkileri.</p>
              </div>
              {hasPerm('member.role_change') && (
                <div style={{ display: 'flex', gap: '10px' }}>
                  <button 
                    className="btn btn-secondary btn-sm" 
                    onClick={() => {
                      requestConfirm('Rolleri Sıfırla', 'Tüm özel roller silinecek ve temel roller fabrika ayarlarına döndürülecek. Özel rollere sahip kullanıcılar "Üye" rolüne çekilecek. Emin misiniz?', async () => {
                        if (!currentUser) return;
                        try {
                          const res = await fetch(`/api/teams/${teamId}/roles/reset?userId=${currentUser.id}`, { method: 'POST' });
                          const data = await res.json();
                          if (res.ok) {
                            toast.success('Roller başarıyla sıfırlandı');
                            fetchTeamData();
                          } else {
                            toast.error(data.error || 'Hata oluştu');
                          }
                        } catch (e) {
                          toast.error('Sunucu hatası');
                        } finally {
                          setConfirmModal(prev => ({ ...prev, isOpen: false }));
                        }
                      }, 'Sıfırla', true);
                    }}
                  >
                    <Settings size={16} /> Varsayılanlara Sıfırla
                  </button>
                  <button className="btn btn-primary btn-sm" onClick={() => {
                    setEditingRoleId(null);
                    setNewRoleName('');
                    setSelectedPermissions([]);
                    setShowRoleModal(true);
                  }}>
                    <Plus size={16} /> Yeni Özel Rol Ekle
                  </button>
                </div>
              )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '20px' }}>
              {roles.map(r => (
                <div key={r.id} style={{ border: '1px solid var(--border-color)', borderRadius: '12px', padding: '20px', background: 'var(--bg-secondary)', display: 'flex', flexDirection: 'column', gap: '15px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <h4 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '10px' }}>
                      {r.name}
                      {!r.team_id && <span className="badge badge-primary" style={{ fontSize: '11px' }}>Global (Sistem)</span>}
                      {r.team_id && <span className="badge badge-success" style={{ fontSize: '11px' }}>Özel Rol</span>}
                    </h4>
                    {r.team_id && hasPerm('member.role_change') && (
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button 
                          className="btn btn-ghost btn-icon btn-sm text-primary"
                          onClick={() => {
                            setEditingRoleId(r.id);
                            setNewRoleName(r.name);
                            setSelectedPermissions(r.role_permissions.map((rp: any) => rp.permission.permission_key));
                            setShowRoleModal(true);
                          }}
                          title="Rolü Düzenle"
                        >
                          <Settings size={16} />
                        </button>
                        <button 
                          className="btn btn-ghost btn-icon btn-sm text-danger"
                          title="Rolü Sil"
                          onClick={() => {
                            requestConfirm('Rolü Sil', `'${r.name}' rolünü silmek istediğinize emin misiniz?`, async () => {
                              if (!currentUser) return;
                              try {
                                const res = await fetch(`/api/teams/${teamId}/roles/${r.id}?userId=${currentUser.id}`, { method: 'DELETE' });
                                const data = await res.json();
                                if (res.ok) {
                                  toast.success('Rol silindi');
                                  fetchTeamData();
                                } else {
                                  toast.error(data.error || 'Hata oluştu');
                                }
                              } catch (e) {
                                toast.error('Sunucu hatası');
                              } finally {
                                setConfirmModal(prev => ({ ...prev, isOpen: false }));
                              }
                            }, 'Sil', true);
                          }}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    )}
                  </div>
                  
                  <div style={{ marginTop: 'auto', paddingTop: '15px', borderTop: '1px solid var(--border-color)' }}>
                    <button 
                      onClick={() => {
                        setViewingRole(r);
                        setShowViewRoleModal(true);
                      }}
                      style={{ background: 'none', border: 'none', padding: 0, color: 'var(--text-secondary)', fontSize: '13px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px', fontWeight: 500 }}
                    >
                      <Settings size={14} />
                      Yetkileri Gör
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'members' && (
          <div className={styles.membersTab}>
            <div className={styles.tabHeader}>
              <h3>Ekip Üyeleri ({team.members.length})</h3>
              {hasPerm('member.invite') && (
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
              {team.members.map((member, index) => (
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
                    <select
                      className="select select-sm"
                      style={{
                        padding: '2px 8px',
                        fontSize: '13px',
                        borderRadius: '12px',
                        backgroundColor: 'var(--surface)',
                        border: '1px solid var(--border-color)',
                        color: 'var(--text-color)',
                        fontWeight: 500,
                        width: 'auto'
                      }}
                      value={member.role_id}
                      disabled={(() => {
                        if (isUpdatingRole || !currentUser) return true;
                        if (!hasPerm('member.role_change')) return true;
                        
                        if (member.user.id === currentUser.id) {
                          if (myTeamRoleId === 1) return team.members.filter((m: any) => m.role_id === 1).length < 2;
                          return true;
                        }
                        return member.role_id <= myTeamRoleId;
                      })()}
                      onChange={e => handleUpdateRole(member.user.id, Number(e.target.value))}
                    >
                      {roles.map(r => {
                        const canAssign = myTeamRoleId === 1 || r.id >= myTeamRoleId || member.role_id === r.id || r.team_id !== null;
                        if (!canAssign) return null;
                        return (
                          <option 
                            key={r.id} 
                            value={r.id} 
                            style={{ 
                              backgroundColor: '#1e293b', 
                              color: r.id === 5 ? '#ef4444' : '#f8fafc', 
                              fontWeight: r.id === 5 ? 'bold' : 'normal' 
                            }}
                          >
                            {r.name}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                  <div className={styles.colDate}>
                    <span className="text-secondary text-sm">
                      {new Date(member.joinedAt || Date.now()).toLocaleDateString('tr-TR')}
                    </span>
                  </div>
                  <div className={styles.colAction} style={{ position: 'relative' }}>
                    <button 
                      className="btn btn-ghost btn-icon"
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenMenuId(openMenuId === member.user.id ? null : member.user.id);
                      }}
                    >
                      <MoreVertical size={16} />
                    </button>
                    {openMenuId === member.user.id && (
                      <div 
                        style={{
                          position: 'absolute',
                          right: 0,
                          top: (index >= team.members.length - 2 && team.members.length > 2) ? 'auto' : '100%',
                          bottom: (index >= team.members.length - 2 && team.members.length > 2) ? '100%' : 'auto',
                          marginBottom: '4px',
                          marginTop: '4px',
                          backgroundColor: '#1e293b',
                          border: '1px solid var(--border-color)',
                          borderRadius: '8px',
                          padding: '4px',
                          zIndex: 50,
                          minWidth: '150px',
                          boxShadow: '0 4px 12px rgba(0,0,0,0.5)'
                        }}
                      >
                        {member.role_id !== 5 && (
                          <button 
                            className="btn btn-ghost btn-sm" 
                            style={{ width: '100%', justifyContent: 'flex-start', color: 'var(--text-color)' }}
                            onClick={() => {
                              router.push(`/messages?userId=${member.user.id}`);
                            }}
                          >
                            Mesaj Gönder
                          </button>
                        )}
                        {(hasPerm('member.remove') && member.role_id > myTeamRoleId && member.user.id !== currentUser?.id) && (
                          <button 
                            className="btn btn-ghost btn-sm" 
                            style={{ width: '100%', justifyContent: 'flex-start', color: '#ef4444' }}
                            onClick={() => handleKickMember(member.user.id)}
                          >
                            Ekipten At
                          </button>
                        )}
                        {member.user.id === currentUser?.id && !(member.role_id === 1 && team.members.filter((m: any) => m.role_id === 1).length === 1) && (
                          <button 
                            className="btn btn-ghost btn-sm" 
                            style={{ width: '100%', justifyContent: 'flex-start', color: '#ef4444' }}
                            onClick={() => handleLeaveTeam()}
                          >
                            Ekipten Ayrıl
                          </button>
                        )}
                      </div>
                    )}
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
            <div style={{ display: 'flex', borderBottom: '1px solid var(--border-color)', marginBottom: '16px' }}>
              <button 
                type="button"
                className={`btn btn-ghost ${inviteTab === 'in_app' ? 'btn-primary' : ''}`}
                style={{ flex: 1, borderRadius: 0, borderBottom: inviteTab === 'in_app' ? '2px solid var(--accent-primary)' : 'none' }}
                onClick={() => setInviteTab('in_app')}
              >
                Kullanıcı Ara
              </button>
              <button 
                type="button"
                className={`btn btn-ghost ${inviteTab === 'link' ? 'btn-primary' : ''}`}
                style={{ flex: 1, borderRadius: 0, borderBottom: inviteTab === 'link' ? '2px solid var(--accent-primary)' : 'none' }}
                onClick={() => setInviteTab('link')}
              >
                Link (Bağlantı) Oluştur
              </button>
            </div>
            <form onSubmit={inviteTab === 'in_app' ? handleSendInAppInvite : handleInviteMember}>
              <div className="modal-body">
                <div className="input-group">
                  <label className="input-label">Rol Seçin</label>
                  <select
                    className="input"
                    value={inviteRole}
                    onChange={e => setInviteRole(Number(e.target.value))}
                    disabled={!!inviteLink}
                  >
                    {roles.map(r => (
                      <option key={r.id} value={r.id} style={{ background: 'var(--surface)', color: 'var(--text-color)' }}>
                        {r.name} {r.team_id ? '(Özel)' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {inviteTab === 'in_app' && (
                  <div className="input-group">
                    <label className="input-label">Kullanıcı Ara</label>
                    <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
                      <input 
                        type="text" 
                        className="input" 
                        placeholder="Ad veya e-posta yazın..." 
                        value={searchQuery} 
                        onChange={e => setSearchQuery(e.target.value)} 
                        onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), handleSearchUser())}
                      />
                      <button type="button" className="btn btn-secondary" onClick={handleSearchUser} disabled={isSearching}>
                        {isSearching ? '...' : 'Ara'}
                      </button>
                    </div>
                    
                    {searchResults.length > 0 && (
                      <div style={{ background: 'var(--surface)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '8px', maxHeight: '150px', overflowY: 'auto' }}>
                        {searchResults.map((u: any) => (
                          <div 
                            key={u.id} 
                            style={{ 
                              padding: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', 
                              cursor: 'pointer', background: selectedUserId === u.id ? 'rgba(99, 102, 241, 0.1)' : 'transparent', 
                              borderRadius: '4px', border: selectedUserId === u.id ? '1px solid rgba(99, 102, 241, 0.5)' : '1px solid transparent'
                            }}
                            onClick={() => setSelectedUserId(u.id)}
                          >
                            <div>
                              <div style={{ fontSize: '14px', fontWeight: 'bold' }}>{u.name}</div>
                              <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{u.email}</div>
                            </div>
                            {selectedUserId === u.id && <span style={{ color: '#10b981' }}>Seçildi</span>}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {inviteTab === 'link' && !inviteLink && (
                  <div className="input-group" style={{ marginTop: '16px' }}>
                    <label className="input-label">Tıklama Sınırı (Kişi Sayısı)</label>
                    <input 
                      type="number" 
                      className="input" 
                      min={1} 
                      max={100} 
                      value={inviteLimit} 
                      onChange={e => setInviteLimit(Number(e.target.value))} 
                    />
                    <small style={{ color: 'var(--text-secondary)', fontSize: '12px' }}>Bu bağlantı kullanılarak en fazla kaç kişi katılabilir?</small>
                  </div>
                )}

                {inviteTab === 'link' && inviteLink && (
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
                {inviteTab === 'link' && !inviteLink && (
                  <button type="submit" className="btn btn-primary" disabled={isInviting}>
                    {isInviting ? 'Oluşturuluyor...' : 'Link Oluştur'}
                  </button>
                )}
                {inviteTab === 'in_app' && (
                  <button type="submit" className="btn btn-primary" disabled={!selectedUserId || isInviting}>
                    {isInviting ? 'Gönderiliyor...' : 'Davet Et'}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Settings Modal */}
      {showSettingsModal && (
        <div className="modal-overlay" onClick={() => setShowSettingsModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Ekip Ayarları</h3>
              <button className="modal-close" onClick={() => setShowSettingsModal(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleUpdateTeam}>
              <div className="modal-body">
                <div className="input-group">
                  <label className="input-label">Ekip Adı</label>
                  <input
                    type="text"
                    className="input"
                    placeholder="Ekip adını girin..."
                    value={editTeamName}
                    onChange={e => setEditTeamName(e.target.value)}
                    required
                    disabled={myTeamRoleId !== 1}
                  />
                </div>
                <div className="input-group">
                  <label className="input-label">Açıklama</label>
                  <textarea
                    className="input textarea"
                    placeholder="Ekip açıklaması..."
                    value={editTeamDesc}
                    onChange={e => setEditTeamDesc(e.target.value)}
                    disabled={myTeamRoleId !== 1}
                  />
                </div>
                
                {myTeamRoleId === 1 && (
                  <div style={{ marginTop: '24px', paddingTop: '16px', borderTop: '1px solid var(--border-color)' }}>
                    <h4 style={{ color: '#ef4444', marginBottom: '8px' }}>Tehlikeli Bölge</h4>
                    <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '12px' }}>
                      Ekibi silmek tüm projeleri ve verileri geri döndürülemez şekilde siler.
                    </p>
                    <button 
                      type="button"
                      className="btn"
                      style={{ backgroundColor: 'rgba(239, 68, 68, 0.1)', color: '#ef4444', border: '1px solid rgba(239, 68, 68, 0.3)' }}
                      onClick={handleDeleteTeam}
                      disabled={isDeletingTeam}
                    >
                      {isDeletingTeam ? 'Siliniyor...' : 'Ekibi Sil'}
                    </button>
                  </div>
                )}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowSettingsModal(false)}>İptal</button>
                {myTeamRoleId === 1 && (
                  <button type="submit" className="btn btn-primary" disabled={isUpdatingTeam}>
                    {isUpdatingTeam ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Role Create Modal */}
      {showRoleModal && (
        <div className="modal-overlay" onClick={() => setShowRoleModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: '600px' }}>
            <div className="modal-header">
              <h3>{editingRoleId ? 'Özel Rolü Düzenle' : 'Yeni Özel Rol Ekle'}</h3>
              <button className="modal-close" onClick={() => setShowRoleModal(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateOrUpdateRole}>
              <div className="modal-body" style={{ maxHeight: '60vh', overflowY: 'auto' }}>
                <div className="input-group">
                  <label className="input-label">Rol Adı (Örn: Geliştirici, Test Uzmanı)</label>
                  <input
                    type="text"
                    className="input"
                    placeholder="Rol adını girin..."
                    value={newRoleName}
                    onChange={e => setNewRoleName(e.target.value)}
                    required
                  />
                </div>
                
                <div className="input-group" style={{ marginTop: '20px' }}>
                  <label className="input-label" style={{ marginBottom: '12px' }}>Bu rolün sahip olacağı yetkiler:</label>
                  
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                    {[
                      { title: 'Görevler', prefix: 'task.' },
                      { title: 'Projeler', prefix: 'project.' },
                      { title: 'Toplantılar', prefix: 'meeting.' },
                      { title: 'Ekip & Üyeler', prefix: 'team.', extraPrefix: 'member.' },
                      { title: 'İletişim & Ekler', prefix: 'comment.', extraPrefix: 'attachment.' }
                    ].map(group => {
                      const groupPerms = permissions.filter(p => p.permission_key.startsWith(group.prefix) || (group.extraPrefix && p.permission_key.startsWith(group.extraPrefix)));
                      if (groupPerms.length === 0) return null;
                      
                      return (
                        <div key={group.title} style={{ background: 'var(--bg-secondary)', padding: '15px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                          <h4 style={{ margin: '0 0 10px 0', fontSize: '14px', color: 'var(--text-color)' }}>{group.title}</h4>
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                            {groupPerms.map(p => (
                              <label key={p.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                                <input
                                  type="checkbox"
                                  checked={selectedPermissions.includes(p.permission_key)}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setSelectedPermissions(prev => [...prev, p.permission_key]);
                                    } else {
                                      setSelectedPermissions(prev => prev.filter(key => key !== p.permission_key));
                                    }
                                  }}
                                  style={{ width: '16px', height: '16px', accentColor: 'var(--accent-primary)' }}
                                />
                                <span style={{ fontSize: '13px' }}>{PERMISSION_LABELS[p.permission_key] || p.permission_key}</span>
                              </label>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowRoleModal(false)}>İptal</button>
                <button type="submit" className="btn btn-primary" disabled={isCreatingRole || !newRoleName.trim()}>
                  {isCreatingRole ? (editingRoleId ? 'Güncelleniyor...' : 'Oluşturuluyor...') : (editingRoleId ? 'Rolü Güncelle' : 'Rolü Kaydet')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Role Modal */}
      {showViewRoleModal && viewingRole && (
        <div className="modal-overlay" onClick={() => setShowViewRoleModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: '600px' }}>
            <div className="modal-header">
              <h3>{viewingRole.name} - Yetkiler</h3>
              <button className="modal-close" onClick={() => setShowViewRoleModal(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="modal-body" style={{ maxHeight: '60vh', overflowY: 'auto', padding: '20px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                {[
                  { title: 'Görevler', prefix: 'task.' },
                  { title: 'Projeler', prefix: 'project.' },
                  { title: 'Toplantılar', prefix: 'meeting.' },
                  { title: 'Ekip & Üyeler', prefix: 'team.', extraPrefix: 'member.' },
                  { title: 'İletişim & Ekler', prefix: 'comment.', extraPrefix: 'attachment.' }
                ].map(group => {
                  const groupPerms = viewingRole.role_permissions.filter((rp: any) => 
                    rp.permission.permission_key.startsWith(group.prefix) || 
                    (group.extraPrefix && rp.permission.permission_key.startsWith(group.extraPrefix))
                  );
                  if (groupPerms.length === 0) return null;
                  
                  return (
                    <div key={group.title} style={{ background: 'var(--bg-secondary)', padding: '15px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                      <h4 style={{ margin: '0 0 10px 0', fontSize: '14px', color: 'var(--text-color)' }}>{group.title}</h4>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                        {groupPerms.map((rp: any) => (
                          <div key={rp.permission.id} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <div style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: 'var(--accent-primary)' }}></div>
                            <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                              {PERMISSION_LABELS[rp.permission.permission_key] || rp.permission.permission_key}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
                {viewingRole.role_permissions.length === 0 && (
                  <p style={{ color: 'var(--text-secondary)', fontSize: '14px', textAlign: 'center' }}>Bu rolün hiçbir yetkisi bulunmuyor.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Custom Confirm Modal */}
      {confirmModal.isOpen && (
        <div className="modal-overlay" onClick={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: '400px', textAlign: 'center' }}>
            <div className="modal-header" style={{ justifyContent: 'center', borderBottom: 'none', paddingBottom: 0 }}>
              <h3 style={{ fontSize: '18px', color: confirmModal.isDanger ? 'var(--danger-color)' : 'var(--text-color)' }}>
                {confirmModal.title}
              </h3>
            </div>
            <div className="modal-body" style={{ padding: '20px' }}>
              <p style={{ color: 'var(--text-secondary)', fontSize: '15px', lineHeight: '1.5', margin: 0 }}>
                {confirmModal.message}
              </p>
            </div>
            <div className="modal-footer" style={{ borderTop: 'none', paddingTop: 0, justifyContent: 'center', gap: '12px' }}>
              <button 
                type="button" 
                className="btn btn-secondary" 
                onClick={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
                style={{ minWidth: '100px' }}
              >
                İptal
              </button>
              <button 
                type="button" 
                className={`btn ${confirmModal.isDanger ? 'btn-danger' : 'btn-primary'}`} 
                onClick={confirmModal.onConfirm}
                style={{ minWidth: '100px' }}
              >
                {confirmModal.confirmText || 'Onayla'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
