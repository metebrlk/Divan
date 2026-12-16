'use client';

import { prefetchProject } from '@/app/lib/client/project-urls';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { Copy, Globe, Lock, LogOut, MessageSquare, Pencil, Plus, Settings, Shield, Trash2, UserMinus, Users } from 'lucide-react';
import TopBar from '@/app/components/layout/TopBar/TopBar';
import PageHero from '@/app/components/ui/PageHero';
import Modal from '@/app/components/ui/Modal';
import Avatar from '@/app/components/ui/Avatar';
import { useConfirm } from '@/app/components/ui/ConfirmDialog';
import CreateProjectModal from '@/app/components/projects/CreateProjectModal';
import InviteModal from '@/app/components/teams/InviteModal';
import RoleEditorModal from '@/app/components/teams/RoleEditorModal';
import { api, errorMessage } from '@/app/lib/client/api';
import { formatDate } from '@/app/lib/client/format';
import { useCurrentUser } from '@/app/lib/client/user';
import { can, type ProjectListItem, type RoleInfo, type TeamDetail } from '@/app/lib/client/types';
import { canAssignRole, canManageRole, ROLE } from '@/app/lib/roles';
import styles from './team-detail.module.css';

type Tab = 'projects' | 'members' | 'roles';

const TILES = ['var(--deep-garnet)', 'var(--deep-pine)', 'var(--deep-erguvan)', 'var(--deep-saffron)'];

export default function TeamDetailPage() {
  const { teamId } = useParams<{ teamId: string }>();
  const router = useRouter();
  const { user, refresh: refreshUser } = useCurrentUser();
  const [confirm, confirmDialog] = useConfirm();

  const [team, setTeam] = useState<TeamDetail | null>(() => api.peek<TeamDetail>(`/api/teams/${teamId}`) ?? null);
  const [projects, setProjects] = useState<ProjectListItem[]>(() => api.peek<ProjectListItem[]>(`/api/projects?team_id=${teamId}`) ?? []);
  const [roles, setRoles] = useState<RoleInfo[]>(() => api.peek<RoleInfo[]>(`/api/teams/${teamId}/roles`) ?? []);
  const [notFound, setNotFound] = useState(false);
  const [tab, setTab] = useState<Tab>('projects');
  const [modal, setModal] = useState<null | 'project' | 'invite' | 'settings'>(null);
  const [roleModal, setRoleModal] = useState<{ role: RoleInfo | null; readOnly: boolean } | null>(null);
  const [settings, setSettings] = useState({ name: '', description: '' });

  const load = useCallback(async () => {
    try {
      const [t, p, r] = await Promise.all([
        api.get<TeamDetail>(`/api/teams/${teamId}`),
        api.get<ProjectListItem[]>(`/api/projects?team_id=${teamId}`),
        api.get<RoleInfo[]>(`/api/teams/${teamId}/roles`),
      ]);
      setTeam(t);
      setProjects(p);
      setRoles(r);
    } catch {
      setNotFound(true);
    }
  }, [teamId]);

  useEffect(() => {
    load();
  }, [load]);

  if (notFound) {
    return (
      <>
        <TopBar title="Ekip bulunamadı" />
        <div className="empty-state">
          <div className="empty-state-title">Ekip bulunamadı</div>
          <p className="empty-state-desc">Bu ekip silinmiş olabilir ya da üyesi değilsiniz.</p>
          <Link href="/teams" className="btn btn-primary">Ekiplere dön</Link>
        </div>
      </>
    );
  }
  if (!team) return <TopBar breadcrumb="Ekiplerim" title="Yükleniyor..." />;

  const myRole = team.access.role_id;
  const adminCount = team.members.filter((m) => m.role_id === ROLE.ADMIN).length;

  const changeRole = async (userId: number, roleId: number) => {
    try {
      await api.put(`/api/teams/${team.id}/members`, { target_user_id: userId, new_role_id: roleId });
      toast.success('Rol güncellendi');
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const removeMember = async (userId: number, name: string) => {
    if (!(await confirm({ title: 'Üyeyi çıkar', message: `${name} ekipten ve ekibin projelerinden çıkarılacak.`, confirmText: 'Çıkar' }))) return;
    try {
      await api.delete(`/api/teams/${team.id}/members?target_user_id=${userId}`);
      toast.success('Üye çıkarıldı');
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const leave = async () => {
    if (!user || !(await confirm({ title: 'Ekipten ayrıl', message: 'Ekipten ve ekibin projelerinden ayrılacaksınız.', confirmText: 'Ayrıl' }))) return;
    try {
      await api.delete(`/api/teams/${team.id}/members?target_user_id=${user.id}`);
      toast.success('Ekipten ayrıldınız');
      await refreshUser();
      router.push('/teams');
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.put(`/api/teams/${team.id}`, settings);
      toast.success('Ekip güncellendi');
      setModal(null);
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const deleteTeam = async () => {
    if (!(await confirm({ title: 'Ekibi sil', message: `"${team.name}" ekibi, tüm projeleri ve görevleriyle birlikte silinecek. Bu işlem geri alınamaz.`, confirmText: 'Ekibi sil' }))) return;
    try {
      await api.delete(`/api/teams/${team.id}`);
      toast.success('Ekip silindi');
      router.push('/teams');
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const deleteRole = async (role: RoleInfo) => {
    if (!(await confirm({ title: 'Rolü sil', message: `"${role.name}" rolü silinecek.`, confirmText: 'Sil' }))) return;
    try {
      await api.delete(`/api/teams/${team.id}/roles/${role.id}`);
      toast.success('Rol silindi');
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const resetRoles = async () => {
    if (!(await confirm({ title: 'Özel rolleri sıfırla', message: 'Tüm özel roller silinecek; bu rollere sahip kişiler "Üye" olacak.', confirmText: 'Sıfırla' }))) return;
    try {
      await api.post(`/api/teams/${team.id}/roles/reset`);
      toast.success('Özel roller kaldırıldı');
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const tabs: { key: Tab; label: string }[] = [
    { key: 'projects', label: `Projeler (${projects.length})` },
    { key: 'members', label: `Üyeler (${team.members.length})` },
    { key: 'roles', label: 'Roller ve yetkiler' },
  ];

  return (
    <>
      <TopBar breadcrumb="Ekiplerim" title={team.name} />
      <PageHero
        above={
          <span className={styles.teamIcon} style={{ background: TILES[team.id % TILES.length] }}>
            {team.name.charAt(0).toLocaleUpperCase('tr-TR')}
          </span>
        }
        title={team.name}
        subtitle={team.description || undefined}
        actions={
          <>
            {can(team.access, 'member.invite') && (
              <button className="btn btn-primary" onClick={() => setModal('invite')}><Plus size={16} /> Davet et</button>
            )}
            {can(team.access, 'team.update') && (
              <button className="btn btn-secondary" title="Ekip ayarları"
                onClick={() => { setSettings({ name: team.name, description: team.description ?? '' }); setModal('settings'); }}>
                <Settings size={16} /> Ekip ayarları
              </button>
            )}
          </>
        }
      >
        <div className={styles.heroFacts}>
          <span>{team.access.role_name}</span>
          <span><Users size={14} /> {team.members.length} üye</span>
          <span>{projects.length} proje</span>
          {team.team_code && can(team.access, 'project.update') && (
            <button
              className={styles.codeChip}
              title="Bu kodu başka bir ekibin projesine misafir ekip olarak katılmak için kullanabilirsiniz"
              onClick={() => { navigator.clipboard.writeText(team.team_code!); toast.success('Ekip kodu kopyalandı'); }}
            >
              Ekip kodu: <strong>{team.team_code}</strong> <Copy size={12} />
            </button>
          )}
        </div>
        <div className="hero-tabs" role="tablist" aria-label="Ekip bölümleri">
          {tabs.map((t) => (
            <button key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}>{t.label}</button>
          ))}
        </div>
      </PageHero>
      <div className="page-container">
        {tab === 'projects' && (
          <div className={styles.projectsTab}>
            <div className={styles.tabHeader}>
              <h3>Projeler</h3>
              {can(team.access, 'project.create') && (
                <button className="btn btn-primary btn-sm" onClick={() => setModal('project')}><Plus size={16} /> Yeni proje</button>
              )}
            </div>
            <div className={styles.projectsList}>
              {projects.map((p) => {
                const progress = p.task_count ? Math.round((p.done_count / p.task_count) * 100) : 0;
                return (
                  <Link key={p.id} href={`/projects/${p.id}`} onMouseEnter={() => prefetchProject(p.id)} onFocus={() => prefetchProject(p.id)} onTouchStart={() => prefetchProject(p.id)} className={styles.projectCard}>
                    <div className={styles.projectInfo}>
                      <h4>
                        {p.name}{' '}
                        <span className={`badge ${p.visibility === 'public' ? 'badge-success' : 'badge-warning'}`}>
                          {p.visibility === 'public' ? <><Globe size={10} /> Ekibe açık</> : <><Lock size={10} /> Özel</>}
                        </span>
                        {p.team_id !== team.id && <span className="badge badge-info">Misafir · {p.team.name}</span>}
                      </h4>
                      <p>{p.description}</p>
                    </div>
                    <div className={styles.projectProgress}>
                      <div className={styles.progressInfo}>
                        <span>{p.done_count}/{p.task_count} görev</span>
                        <span>%{progress}</span>
                      </div>
                      <div className="progress-bar"><div className="progress-bar-fill" style={{ width: `${progress}%` }} /></div>
                    </div>
                  </Link>
                );
              })}
              {projects.length === 0 && (
                <div className="empty-state">
                  <div className="empty-state-title">Henüz görebildiğiniz bir proje yok</div>
                  {can(team.access, 'project.create') && (
                    <button className="btn btn-primary" onClick={() => setModal('project')}><Plus size={16} /> Proje oluştur</button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'members' && (
          <div className={styles.membersTab}>
            <div className={styles.membersTable}>
              <div className={styles.tableHeader}>
                <span className={styles.colUser}>Kullanıcı</span>
                <span className={styles.colRole}>Rol</span>
                <span className={styles.colDate}>Katılma</span>
                <span className={styles.colAction} />
              </div>
              {team.members.map((m) => {
                const isMe = m.user_id === user?.id;
                const editable = !isMe && can(team.access, 'member.role_change') && canManageRole(myRole, m.role_id);
                const removable = !isMe && can(team.access, 'member.remove') && canManageRole(myRole, m.role_id);
                return (
                  <div key={m.user_id} className={styles.memberRow}>
                    <Link href={`/users/${m.user_id}`} className={`${styles.colUser} ${styles.memberUser}`}>
                      <Avatar user={m.user} size={36} />
                      <div>
                        <span className={styles.memberName}>{m.user.name}{isMe && ' (siz)'}</span>
                        <span className={styles.memberEmail}>{m.user.email}</span>
                      </div>
                    </Link>
                    <div className={styles.colRole}>
                      {editable ? (
                        <select className="select select-sm" value={m.role_id} onChange={(e) => changeRole(m.user_id, Number(e.target.value))}>
                          {roles.filter((r) => r.id === m.role_id || canAssignRole(myRole, r.id)).map((r) => (
                            <option key={r.id} value={r.id}>{r.name}</option>
                          ))}
                        </select>
                      ) : (
                        <span className="badge badge-neutral">{m.role.name}</span>
                      )}
                    </div>
                    <div className={styles.colDate}><span className="text-secondary text-sm">{formatDate(m.joined_at)}</span></div>
                    <div className={styles.colAction}>
                      {!isMe && (
                        <Link href={`/users/${m.user_id}`} className="btn btn-ghost btn-icon" title="Profil / mesaj"><MessageSquare size={16} /></Link>
                      )}
                      {removable && (
                        <button className="btn btn-ghost btn-icon text-danger" title="Ekipten çıkar" onClick={() => removeMember(m.user_id, m.user.name)}>
                          <UserMinus size={16} />
                        </button>
                      )}
                      {isMe && !(m.role_id === ROLE.ADMIN && adminCount === 1) && (
                        <button className="btn btn-ghost btn-sm text-danger" onClick={leave}><LogOut size={14} /> Ayrıl</button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'roles' && (
          <div>
            <div className={styles.tabHeader}>
              <div>
                <h3>Roller</h3>
                <p className="text-secondary text-sm">Sistem rolleri her ekipte vardır. Ekibinize özel roller de tanımlayabilirsiniz.</p>
              </div>
              {can(team.access, 'member.role_change') && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {roles.some((r) => !r.is_system) && <button className="btn btn-secondary btn-sm" onClick={resetRoles}>Özel rolleri sıfırla</button>}
                  <button className="btn btn-primary btn-sm" onClick={() => setRoleModal({ role: null, readOnly: false })}><Plus size={16} /> Özel rol</button>
                </div>
              )}
            </div>
            <div className={styles.rolesGrid}>
              {roles.map((r) => (
                <div key={r.id} className="card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <h4 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Shield size={16} /> {r.name}
                    </h4>
                    <span className={`badge ${r.is_system ? 'badge-neutral' : 'badge-primary'}`}>{r.is_system ? 'Sistem' : 'Özel'}</span>
                  </div>
                  <p className="text-tertiary text-sm" style={{ margin: '8px 0 12px' }}>
                    {r.id === ROLE.ADMIN ? 'Tüm yetkiler' : `${r.permissions.length} yetki`} · {team.members.filter((m) => m.role_id === r.id).length} üye
                  </p>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button className="btn btn-ghost btn-sm" onClick={() => setRoleModal({ role: r, readOnly: true })}>Yetkileri gör</button>
                    {!r.is_system && can(team.access, 'member.role_change') && (
                      <>
                        <button className="btn btn-ghost btn-icon btn-sm" title="Düzenle" onClick={() => setRoleModal({ role: r, readOnly: false })}><Pencil size={14} /></button>
                        <button className="btn btn-ghost btn-icon btn-sm text-danger" title="Sil" onClick={() => deleteRole(r)}><Trash2 size={14} /></button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {modal === 'project' && <CreateProjectModal teams={[team]} defaultTeamId={team.id} onClose={() => setModal(null)} />}
      {modal === 'invite' && <InviteModal teamId={team.id} roles={roles} myRoleId={myRole} onClose={() => setModal(null)} />}
      {modal === 'settings' && (
        <Modal
          title="Ekip ayarları"
          onClose={() => setModal(null)}
          footer={
            <>
              {can(team.access, 'team.delete') && (
                <button className="btn btn-danger" style={{ marginRight: 'auto' }} onClick={deleteTeam}><Trash2 size={16} /> Ekibi sil</button>
              )}
              <button className="btn btn-secondary" onClick={() => setModal(null)}>Vazgeç</button>
              <button className="btn btn-primary" type="submit" form="team-settings">Kaydet</button>
            </>
          }
        >
          <form id="team-settings" onSubmit={saveSettings} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="input-group">
              <label className="input-label">Ekip adı</label>
              <input className="input" value={settings.name} maxLength={80} required onChange={(e) => setSettings({ ...settings, name: e.target.value })} />
            </div>
            <div className="input-group">
              <label className="input-label">Açıklama</label>
              <textarea className="input textarea" value={settings.description} maxLength={500} onChange={(e) => setSettings({ ...settings, description: e.target.value })} />
            </div>
          </form>
        </Modal>
      )}
      {roleModal && (
        <RoleEditorModal
          teamId={team.id}
          role={roleModal.role}
          readOnly={roleModal.readOnly}
          myPermissions={team.access.permissions}
          isAdmin={myRole === ROLE.ADMIN}
          onClose={() => setRoleModal(null)}
          onSaved={() => { setRoleModal(null); load(); }}
        />
      )}
      {confirmDialog}
    </>
  );
}
