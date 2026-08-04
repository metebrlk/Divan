'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Plus, Lock, Globe, Users, FolderKanban, X } from 'lucide-react';
import TopBar from '@/app/components/layout/TopBar/TopBar';
import styles from './teams.module.css';

// Type definitions based on new schema
export type Team = {
  id: number;
  name: string;
  description: string;
  color: string;
  team_code?: string;
  members: any[];
  projects?: any[];
  _count?: { projects: number };
  createdAt: string;
};

export default function TeamsPage() {
  const [teamsList, setTeamsList] = useState<Team[]>([]);
  const [filter, setFilter] = useState('all');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTeam, setNewTeam] = useState({ name: '', description: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchTeams = useCallback(async () => {
    try {
      const stored = localStorage.getItem('currentUser');
      const user = stored ? JSON.parse(stored) : null;
      const url = user ? `/api/teams?userId=${user.id}` : '/api/teams';
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
            const mapped: Team[] = data.map((t: any) => ({
              id: t.id,
              name: t.name,
              description: t.description || '',
              team_code: t.team_code,
              color: '#6366f1',      // Removed from DB, defaulting for UI
              members: t.members?.map((m: any) => ({
                role: m.role,
                user: m.user,
                joinedAt: m.joinedAt,
              })) || [],
              _count: t._count,
              createdAt: t.created_at,
            }));
            setTeamsList(mapped);
        }
      }
    } catch (e) {
      console.error('Fetch teams error:', e);
    }
  }, []);

  useEffect(() => {
    fetchTeams();
  }, [fetchTeams]);

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTeam.name.trim()) return;

    setIsSubmitting(true);

    try {
      const storedUserStr = localStorage.getItem('currentUser');
      if (!storedUserStr) {
        alert('Lütfen önce giriş yapın.');
        return;
      }
      const currentUser = JSON.parse(storedUserStr);

      const res = await fetch('/api/teams', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newTeam.name,
          description: newTeam.description,
          created_by: currentUser.id,
        }),
      });

      if (res.ok) {
        await fetchTeams();
      } else {
        let data;
        try {
          data = await res.json();
        } catch (err) {
          data = { error: 'Sunucu hatası oluştu. JSON okunamadı.' };
        }
        console.error('Team creation error:', data);
        alert(data.error || 'Ekip oluşturulamadı');
      }

      setShowCreateModal(false);
      setNewTeam({ name: '', description: '' });
    } catch (err) {
      console.error('Create team error:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredTeams = teamsList; // All teams are now private, no need for filter

  return (
    <>
      <TopBar title="Ekiplerim" />
      <div className={styles.content}>
        {/* Header */}
        <div className={styles.header}>
          <div className={styles.filters}>
            <button className={`${styles.filterBtn} ${styles.filterActive}`}>
              Tüm Ekiplerim
            </button>
          </div>
          <button className="btn btn-primary" onClick={() => setShowCreateModal(true)}>
            <Plus size={18} />
            Yeni Ekip Oluştur
          </button>
        </div>

        {/* Team Cards Grid */}
        <div className={styles.teamsGrid}>
          {filteredTeams.map((team, i) => (
            <Link
              key={team.id}
              href={`/teams/${team.id}`}
              className={`${styles.teamCard} animate-slide-up delay-${i + 1}`}
            >
              <div className={styles.cardHeader} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div className={styles.teamIcon} style={{ background: team.color }}>
                  {team.name.charAt(0)}
                </div>
                {team.team_code && (
                  <div style={{ fontSize: '11px', background: 'var(--bg-secondary)', padding: '4px 8px', borderRadius: '4px', border: '1px solid var(--border-color)', color: 'var(--text-color)' }}>
                    Kod: <strong>{team.team_code}</strong>
                  </div>
                )}
              </div>

              <h3 className={styles.teamName}>{team.name}</h3>
              <p className={styles.teamDesc}>{team.description}</p>

              <div className={styles.cardFooter}>
                <div className={styles.memberAvatars}>
                  {team.members.slice(0, 4).map((member) => (
                    <div
                      key={member.user?.id}
                      className={styles.memberAvatar}
                      style={{ background: '#6366f1' }}
                    >
                      {member.user?.name ? member.user.name.charAt(0).toUpperCase() : 'U'}
                    </div>
                  ))}
                  {team.members.length > 4 && (
                    <div className={`${styles.memberAvatar} ${styles.memberMore}`}>
                      +{team.members.length - 4}
                    </div>
                  )}
                </div>
                <div className={styles.cardStats}>
                  <span className={styles.cardStat}>
                    <Users size={14} /> {team.members.length}
                  </span>
                  <span className={styles.cardStat}>
                    <FolderKanban size={14} /> {team._count?.projects || 0}
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* Create Team Modal */}
      {showCreateModal && (
        <div className="modal-overlay" onClick={() => setShowCreateModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Yeni Ekip Oluştur</h3>
              <button className="modal-close" onClick={() => setShowCreateModal(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateTeam}>
              <div className="modal-body">
                <div className="input-group">
                  <label className="input-label">Ekip Adı</label>
                  <input
                    type="text"
                    className="input"
                    placeholder="Örn: Yazılım Geliştirme"
                    value={newTeam.name}
                    onChange={e => setNewTeam({ ...newTeam, name: e.target.value })}
                    required
                  />
                </div>
                <div className="input-group">
                  <label className="input-label">Açıklama</label>
                  <textarea
                    className="input textarea"
                    placeholder="Ekip hakkında kısa bir açıklama..."
                    value={newTeam.description}
                    onChange={e => setNewTeam({ ...newTeam, description: e.target.value })}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowCreateModal(false)}>İptal</button>
                <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
                  {isSubmitting ? 'Oluşturuluyor...' : 'Oluştur'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
