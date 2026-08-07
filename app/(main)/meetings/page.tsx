'use client';
import { useState, useEffect } from 'react';
import { Plus, Calendar, User, MessageSquare, Bot, Folder, Clock, Users } from 'lucide-react';
import styles from './meetings.module.css';

export default function GlobalMeetingsPage() {
  const [meetings, setMeetings] = useState<any[]>([]);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [selectedMeeting, setSelectedMeeting] = useState<any>(null);
  
  // Creation state
  const [isCreating, setIsCreating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [projects, setProjects] = useState<any[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState('');
  const [selectedProjectIds, setSelectedProjectIds] = useState<number[]>([]);
  const [selectedTeamIds, setSelectedTeamIds] = useState<number[]>([]);
  const [notifyOnlyManagers, setNotifyOnlyManagers] = useState(false);
  const [teams, setTeams] = useState<any[]>([]);

  const fetchMeetings = async (user: any) => {
    try {
      const res = await fetch(`/api/meetings?userId=${user.id}`);
      if (res.ok) {
        const data = await res.json();
        setMeetings(data);
        if (selectedMeeting) {
          const fresh = data.find((m: any) => m.id === selectedMeeting.id);
          if (fresh) setSelectedMeeting(fresh);
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    const stored = localStorage.getItem('currentUser');
    if (stored) {
      const user = JSON.parse(stored);
      setCurrentUser(user);
      fetchMeetings(user);
      
      fetch(`/api/projects?userId=${user.id}`)
        .then(res => res.json())
        .then(data => setProjects(Array.isArray(data) ? data : []))
        .catch(e => console.error(e));

      fetch(`/api/teams?userId=${user.id}`)
        .then(res => res.json())
        .then(data => setTeams(Array.isArray(data) ? data : []))
        .catch(e => console.error(e));
    }
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !date || (selectedTeamIds.length === 0 && selectedProjectIds.length === 0)) return;
    setIsSaving(true);
    try {
      const res = await fetch(`/api/meetings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description,
          date,
          project_ids: selectedProjectIds,
          team_ids: selectedTeamIds,
          notify_only_managers: notifyOnlyManagers,
          created_by: currentUser.id
        })
      });
      if (res.ok) {
        setIsCreating(false);
        setTitle('');
        setDescription('');
        setDate('');
        setSelectedProjectIds([]);
        setSelectedTeamIds([]);
        setNotifyOnlyManagers(false);
        fetchMeetings(currentUser);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsSaving(false);
    }
  };

  if (!currentUser) return <div>Yükleniyor...</div>;

  return (
    <div className={styles.pageContainer}>
      <div className={styles.header}>
        <h2 className={styles.pageTitle}>Tüm Toplantılar</h2>
        <button className="btn btn-primary" onClick={() => setIsCreating(true)}>
          <Plus size={16} />
          Yeni Toplantı
        </button>
      </div>

      <div className={styles.meetingsGrid}>
        {meetings.length === 0 && (
          <p style={{ color: 'var(--text-secondary)' }}>Yaklaşan toplantınız bulunmuyor.</p>
        )}
        {meetings.map(meeting => (
          <div
            key={meeting.id}
            onClick={() => setSelectedMeeting(meeting)}
            className={styles.meetingCard}
          >
            <div className={styles.cardHeader}>
              <div className={styles.iconWrapper}>
                <Calendar size={24} />
              </div>
            </div>
            
            <h4 className={styles.meetingTitle}>{meeting.title}</h4>
            
            {meeting.project && (
              <div className={styles.meetingProject}>
                <Folder size={14} />
                {meeting.project.name}
              </div>
            )}

            <div className={styles.cardFooter}>
              <div className={styles.metaInfo}>
                <div className={styles.metaItem} title="Oluşturan">
                  <User size={14} />
                  {meeting.creator?.name?.split(' ')[0]}
                </div>
                <div className={styles.metaItem} title="Tarih ve Saat">
                  <Clock size={14} />
                  {new Date(meeting.date).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })} - {new Date(meeting.date).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}
                </div>
                <div className={styles.metaItem} title="Yorumlar/Notlar">
                  <MessageSquare size={14} />
                  {meeting._count?.comments || 0}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {selectedMeeting && (
        <MeetingDetailPanel
          meeting={selectedMeeting}
          currentUser={currentUser}
          teams={teams}
          projects={projects}
          onClose={() => setSelectedMeeting(null)}
          onUpdate={() => fetchMeetings(currentUser)}
        />
      )}

      {isCreating && (
        <div className={styles.detailOverlay} onClick={() => setIsCreating(false)}>
          <div className={styles.modalPanel} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '24px' }}>
              <h3 style={{ fontSize: '1.25rem', fontWeight: 600, color: 'var(--text-primary)' }}>Yeni Toplantı Planla</h3>
              <button className={styles.detailClose} onClick={() => setIsCreating(false)}>X</button>
            </div>
            
            <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div style={{ display: 'flex', gap: '16px' }}>
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', fontSize: '0.875rem', marginBottom: '8px', color: 'var(--text-secondary)' }}>Ekip Seçimi</label>
                  <div className="input" style={{ maxHeight: '150px', overflowY: 'auto', padding: '8px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {teams.map(t => (
                      <label key={t.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.875rem', color: 'var(--text-primary)' }}>
                        <input 
                          type="checkbox"
                          checked={selectedTeamIds.includes(t.id)}
                          onChange={(e) => {
                            if (e.target.checked) setSelectedTeamIds([...selectedTeamIds, t.id]);
                            else setSelectedTeamIds(selectedTeamIds.filter(id => id !== t.id));
                          }}
                          style={{ width: '16px', height: '16px', accentColor: 'var(--accent-primary)' }}
                        />
                        {t.name}
                      </label>
                    ))}
                    {teams.length === 0 && <span style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>Ekip bulunamadı.</span>}
                  </div>
                </div>
                
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', fontSize: '0.875rem', marginBottom: '8px', color: 'var(--text-secondary)' }}>Proje Seçimi</label>
                  <div className="input" style={{ maxHeight: '150px', overflowY: 'auto', padding: '8px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {projects.map(p => (
                      <label key={p.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.875rem', color: 'var(--text-primary)' }}>
                        <input 
                          type="checkbox"
                          checked={selectedProjectIds.includes(p.id)}
                          onChange={(e) => {
                            if (e.target.checked) setSelectedProjectIds([...selectedProjectIds, p.id]);
                            else setSelectedProjectIds(selectedProjectIds.filter(id => id !== p.id));
                          }}
                          style={{ width: '16px', height: '16px', accentColor: 'var(--accent-primary)' }}
                        />
                        {p.name}
                      </label>
                    ))}
                    {projects.length === 0 && <span style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>Proje bulunamadı.</span>}
                  </div>
                </div>
              </div>
              
              <div>
                <label style={{ display: 'block', fontSize: '0.875rem', marginBottom: '8px', color: 'var(--text-secondary)' }}>Toplantı Başlığı</label>
                <input 
                  type="text" 
                  className="input" 
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  placeholder="Örn: Haftalık Sprint Değerlendirmesi"
                  required
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.875rem', marginBottom: '8px', color: 'var(--text-secondary)' }}>Tarih ve Saat</label>
                <input 
                  type="datetime-local" 
                  max="9999-12-31T23:59"
                  className="input" 
                  value={date}
                  onChange={e => setDate(e.target.value)}
                  required
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.875rem', marginBottom: '8px', color: 'var(--text-secondary)' }}>Açıklama / Gündem (Opsiyonel)</label>
                <textarea 
                  className="input" 
                  rows={3}
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="Gündem maddelerini buraya yazabilirsiniz..."
                />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px' }}>
                <input 
                  type="checkbox" 
                  id="notifyManagers" 
                  checked={notifyOnlyManagers}
                  onChange={e => setNotifyOnlyManagers(e.target.checked)}
                  style={{ width: '16px', height: '16px', accentColor: 'var(--accent-primary)' }}
                />
                <label htmlFor="notifyManagers" style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', cursor: 'pointer' }}>
                  Sadece yöneticilere mail ve bildirim gitsin
                </label>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '12px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsCreating(false)}>İptal</button>
                <button type="submit" className="btn btn-primary" disabled={isSaving || !title || !date || (selectedTeamIds.length === 0 && selectedProjectIds.length === 0)}>
                  {isSaving ? 'Oluşturuluyor...' : 'Oluştur'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Meeting Detail Panel ─────────────────────────
function MeetingDetailPanel({ meeting, currentUser, teams = [], projects = [], onClose, onUpdate }: any) {
  const [newComment, setNewComment] = useState('');
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [localComments, setLocalComments] = useState<any[]>(meeting.comments || []);
  
  // Edit State
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(meeting.title);
  const [editDate, setEditDate] = useState(new Date(meeting.date).toISOString().slice(0, 16));
  const [editDesc, setEditDesc] = useState(meeting.description || '');
  const [newTeamIds, setNewTeamIds] = useState<number[]>([]);
  const [newProjectIds, setNewProjectIds] = useState<number[]>([]);
  const [isUpdatingMeeting, setIsUpdatingMeeting] = useState(false);

  // Personal Notes state
  const [personalNotes, setPersonalNotes] = useState<any[]>([]);
  const [newNoteTitle, setNewNoteTitle] = useState('');
  const [newNoteContent, setNewNoteContent] = useState('');
  const [isSavingNote, setIsSavingNote] = useState(false);
  const [showNoteForm, setShowNoteForm] = useState(false);

  useEffect(() => {
    fetch(`/api/notes?userId=${currentUser.id}`)
      .then(r => r.json())
      .then(data => {
        if(Array.isArray(data)) {
          setPersonalNotes(data.filter((n: any) => n.meeting_id === meeting.id));
        }
      });
  }, [meeting.id, currentUser.id]);

  const handleSavePersonalNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteTitle.trim() || !newNoteContent.trim()) return;
    setIsSavingNote(true);
    try {
      const res = await fetch('/api/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: currentUser.id,
          title: newNoteTitle,
          content: newNoteContent,
          meeting_id: meeting.id
        })
      });
      if (res.ok) {
        const note = await res.json();
        setPersonalNotes([note, ...personalNotes]);
        setNewNoteTitle('');
        setNewNoteContent('');
        setShowNoteForm(false);
      }
    } finally {
      setIsSavingNote(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm('Bu toplantıyı silmek istediğinizden emin misiniz?')) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/meetings/${meeting.id}?userId=${currentUser.id}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        onClose();
        onUpdate();
      } else {
        alert('Toplantı silinemedi.');
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    
    // Hızlı UI güncellemesi (Optimistic Update)
    const optimisticComment = {
      id: Date.now(), // Geçici ID
      content: newComment,
      created_at: new Date().toISOString(),
      user: { name: currentUser.name }
    };
    setLocalComments(prev => [optimisticComment, ...prev]);
    const commentText = newComment;
    setNewComment('');

    try {
      const res = await fetch(`/api/meetings/${meeting.id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: currentUser.id, content: commentText })
      });
      if(res.ok) {
        onUpdate(); // Arka planda DB state'ini senkronize et
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleAI = async () => {
    setIsSummarizing(true);
    try {
      const res = await fetch('/api/ai/meeting-tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ meetingId: meeting.id, userId: currentUser.id })
      });
      const data = await res.json();
      if (res.ok) {
        alert(`Yapay zeka başarıyla ${data.count} aksiyon maddesi buldu ve "Yapılacaklar" (Todo) olarak atadı!`);
        // We could refresh project tasks here, but user can check their task list.
      } else {
        alert(data.error || "Yapay zeka işlemi sırasında bir hata oluştu.");
      }
    } catch (e) {
      console.error(e);
      alert("Sunucu hatası.");
    } finally {
      setIsSummarizing(false);
    }
  };

  const handleUpdateMeeting = async () => {
    setIsUpdatingMeeting(true);
    try {
      const res = await fetch(`/api/meetings/${meeting.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: currentUser.id,
          title: editTitle,
          description: editDesc,
          date: editDate,
          new_team_ids: newTeamIds,
          new_project_ids: newProjectIds
        })
      });
      if (res.ok) {
        setIsEditing(false);
        setNewTeamIds([]);
        setNewProjectIds([]);
        onUpdate();
      } else {
        alert('Toplantı güncellenemedi.');
      }
    } catch(e) {
      console.error(e);
    } finally {
      setIsUpdatingMeeting(false);
    }
  };

  return (
    <div className={styles.detailOverlay} onClick={onClose}>
      <div className={styles.detailPanel} onClick={e => e.stopPropagation()}>
        <div className={styles.detailHeader}>
          {isEditing ? (
            <input 
              className="input" 
              style={{ flex: 1, fontSize: '1.25rem', fontWeight: 600, padding: '8px' }}
              value={editTitle}
              onChange={e => setEditTitle(e.target.value)}
            />
          ) : (
            <h2 className={styles.detailTitle}>{meeting.title}</h2>
          )}
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            {currentUser.id === meeting.created_by && !isEditing && (
              <button 
                className="btn btn-secondary btn-sm"
                onClick={() => setIsEditing(true)}
              >
                Düzenle
              </button>
            )}
            <button className={styles.detailClose} onClick={onClose}>X</button>
          </div>
        </div>

        {isEditing ? (
          <div className={styles.detailBody}>
            <div className={styles.detailSection}>
              <h4>Tarih ve Saat</h4>
              <input 
                type="datetime-local" 
                className="input"
                value={editDate}
                onChange={e => setEditDate(e.target.value)}
              />
            </div>
            <div className={styles.detailSection}>
              <h4>Açıklama / Gündem</h4>
              <textarea 
                className="input" 
                rows={3}
                value={editDesc}
                onChange={e => setEditDesc(e.target.value)}
              />
            </div>
            <div className={styles.detailSection}>
              <h4>Yeni Katılımcı Ekle (Mevcutlar Korunur)</h4>
              <div style={{ display: 'flex', gap: '16px' }}>
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', fontSize: '0.875rem', marginBottom: '8px', color: 'var(--text-secondary)' }}>Ekip Seçimi</label>
                  <div className="input" style={{ maxHeight: '150px', overflowY: 'auto', padding: '8px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {teams.map((t: any) => (
                      <label key={t.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.875rem' }}>
                        <input 
                          type="checkbox"
                          checked={newTeamIds.includes(t.id)}
                          onChange={(e) => {
                            if (e.target.checked) setNewTeamIds([...newTeamIds, t.id]);
                            else setNewTeamIds(newTeamIds.filter(id => id !== t.id));
                          }}
                        />
                        {t.name}
                      </label>
                    ))}
                  </div>
                </div>
                
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', fontSize: '0.875rem', marginBottom: '8px', color: 'var(--text-secondary)' }}>Proje Seçimi</label>
                  <div className="input" style={{ maxHeight: '150px', overflowY: 'auto', padding: '8px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {projects.map((p: any) => (
                      <label key={p.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.875rem' }}>
                        <input 
                          type="checkbox"
                          checked={newProjectIds.includes(p.id)}
                          onChange={(e) => {
                            if (e.target.checked) setNewProjectIds([...newProjectIds, p.id]);
                            else setNewProjectIds(newProjectIds.filter(id => id !== p.id));
                          }}
                        />
                        {p.name}
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '16px' }}>
              <button className="btn btn-secondary" onClick={() => setIsEditing(false)}>İptal</button>
              <button className="btn btn-primary" onClick={handleUpdateMeeting} disabled={isUpdatingMeeting}>
                {isUpdatingMeeting ? 'Kaydediliyor...' : 'Kaydet'}
              </button>
            </div>
          </div>
        ) : (
          <div className={styles.detailBody}>
            <div className={styles.detailMeta}>
              <div style={{ flex: 1 }}>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Tarih</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.875rem' }}>
                  <Calendar size={14} color="var(--accent-primary)" />
                  {new Date(meeting.date).toLocaleString('tr-TR')}
                </div>
              </div>
              <div style={{ flex: 1 }}>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Oluşturan</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.875rem' }}>
                  <User size={14} color="var(--accent-primary)" />
                  {meeting.creator?.name}
                </div>
              </div>
            </div>

            <div className={styles.detailSection}>
              <h4>Açıklama / Gündem</h4>
              <div style={{ background: 'rgba(255,255,255,0.03)', padding: '16px', borderRadius: '12px', fontSize: '0.875rem', border: '1px solid rgba(255,255,255,0.05)' }}>
                {meeting.description || <span style={{ color: 'var(--text-tertiary)' }}>Belirtilmemiş.</span>}
              </div>
            </div>

            <div className={styles.detailSection}>
              <h4>Katılımcılar</h4>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {meeting.participants?.length > 0 ? meeting.participants.map((p: any, i: number) => (
                  <div key={p.id || i} style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'rgba(255,255,255,0.05)', padding: '4px 10px', borderRadius: '20px', fontSize: '0.8125rem' }}>
                    <User size={12} color="var(--accent-primary)" />
                    {p.user?.name || 'Bilinmeyen Kullanıcı'}
                  </div>
                )) : (
                  <span style={{ color: 'var(--text-tertiary)', fontSize: '0.8125rem' }}>Katılımcı bulunmuyor.</span>
                )}
              </div>
            </div>

            <div className={styles.detailSection}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h4 style={{ margin: 0 }}>Kişisel Toplantı Notlarım</h4>
                {!showNoteForm && (
                  <button className="btn btn-secondary btn-sm" onClick={() => setShowNoteForm(true)}>+ Yeni Not</button>
                )}
              </div>

              {showNoteForm && (
                <form onSubmit={handleSavePersonalNote} style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '16px', background: 'rgba(255,255,255,0.05)', padding: '12px', borderRadius: '8px' }}>
                  <input 
                    type="text" 
                    className="input" 
                    placeholder="Not Başlığı" 
                    value={newNoteTitle} 
                    onChange={e => setNewNoteTitle(e.target.value)} 
                  />
                  <textarea 
                    className="input" 
                    placeholder="Notunuzu buraya yazın..." 
                    rows={3} 
                    value={newNoteContent} 
                    onChange={e => setNewNoteContent(e.target.value)} 
                  />
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowNoteForm(false)}>İptal</button>
                    <button type="submit" className="btn btn-primary btn-sm" disabled={!newNoteTitle.trim() || !newNoteContent.trim() || isSavingNote}>
                      {isSavingNote ? 'Kaydediliyor...' : 'Kaydet'}
                    </button>
                  </div>
                </form>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {personalNotes.length === 0 && !showNoteForm ? (
                  <span style={{ color: 'var(--text-tertiary)', fontSize: '0.8125rem' }}>Bu toplantı için kişisel notunuz bulunmuyor.</span>
                ) : (
                  personalNotes.map(note => (
                    <div key={note.id} style={{ padding: '12px', background: 'var(--bg-tertiary)', borderLeft: '3px solid var(--accent-primary)', borderRadius: '6px' }}>
                      <strong style={{ display: 'block', fontSize: '0.875rem', marginBottom: 4 }}>{note.title}</strong>
                      <div style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>
                        {note.content}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className={styles.detailSection}>
              <h4>Yapay Zeka (AI) Toplantı Asistanı</h4>
              <div className={styles.aiBox} style={{ background: 'var(--bg-tertiary)', padding: '16px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                <p style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', marginBottom: '16px', lineHeight: '1.5' }}>
                  Toplantıdaki kişisel notlarınızı okuyarak, projedeki ekibe otomatik olarak "Yapılacaklar" (Aksiyon Maddeleri) atayın.
                </p>
                <button 
                  className="btn btn-primary" 
                  onClick={handleAI} 
                  disabled={isSummarizing || personalNotes.length === 0}
                  style={{ width: '100%', display: 'flex', justifyContent: 'center', gap: '8px' }}
                >
                  {isSummarizing ? 'AI Analiz Ediyor...' : 'Aksiyonları Görevlere Dönüştür'}
                </button>
              </div>
            </div>

            <div className={styles.detailSection}>
              <h4>Notlar & Transkript</h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '16px' }}>
                {localComments.length > 0 ? localComments.map((comment: any) => (
                  <div key={comment.id} className={styles.commentCard}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                      <strong style={{ fontSize: '0.8125rem', color: 'var(--accent-primary)' }}>{comment.user?.name}</strong>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>
                        {new Date(comment.created_at).toLocaleString('tr-TR')}
                      </span>
                    </div>
                    <p style={{ fontSize: '0.875rem', margin: 0, lineHeight: '1.5' }}>{comment.content}</p>
                  </div>
                )) : (
                  <div style={{ color: 'var(--text-tertiary)', fontSize: '0.875rem', padding: '16px', textAlign: 'center', background: 'rgba(255,255,255,0.02)', borderRadius: '12px' }}>
                    Henüz not eklenmemiş. Gündemi tartışmaya başlayın.
                  </div>
                )}
              </div>
              
              <form onSubmit={handleAddComment} style={{ display: 'flex', gap: '12px' }}>
                <input
                  type="text"
                  className="input"
                  placeholder="Toplantı sırasında alınan notları buraya girin..."
                  value={newComment}
                  onChange={e => setNewComment(e.target.value)}
                />
                <button type="submit" className="btn btn-primary" disabled={!newComment.trim()}>Gönder</button>
              </form>
            </div>
            
            {currentUser.id === meeting.created_by && !isEditing && (
              <div style={{ marginTop: '24px', display: 'flex', justifyContent: 'center' }}>
                <button 
                  className="btn btn-danger" 
                  onClick={handleDelete}
                  disabled={isDeleting}
                  style={{ width: '100%', padding: '12px', fontSize: '1rem', fontWeight: 600, display: 'flex', justifyContent: 'center', alignItems: 'center' }}
                >
                  {isDeleting ? 'Siliniyor...' : 'Toplantıyı Sil'}
                </button>
              </div>
            )}

          </div>
        )}
      </div>
    </div>
  );
}
