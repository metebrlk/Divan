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
  const [projects, setProjects] = useState<any[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState('');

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
    }
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !date || !selectedProjectId) return;
    try {
      const res = await fetch(`/api/projects/${selectedProjectId}/meetings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description,
          date,
          created_by: currentUser.id
        })
      });
      if (res.ok) {
        setIsCreating(false);
        setTitle('');
        setDescription('');
        setDate('');
        setSelectedProjectId('');
        fetchMeetings(currentUser);
      }
    } catch (e) {
      console.error(e);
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
                <div className={styles.metaItem} title="Tarih">
                  <Clock size={14} />
                  {new Date(meeting.date).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}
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
          onClose={() => setSelectedMeeting(null)}
          onUpdate={() => fetchMeetings(currentUser)}
        />
      )}

      {isCreating && (
        <div className={styles.detailOverlay} onClick={() => setIsCreating(false)}>
          <div className={styles.modalPanel} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '24px' }}>
              <h3 style={{ fontSize: '1.25rem', fontWeight: 600, color: 'white' }}>Yeni Toplantı Planla</h3>
              <button className={styles.detailClose} onClick={() => setIsCreating(false)}>X</button>
            </div>
            
            <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.875rem', marginBottom: '8px', color: 'var(--text-secondary)' }}>Proje Seçimi</label>
                <select 
                  className="input" 
                  value={selectedProjectId} 
                  onChange={e => setSelectedProjectId(e.target.value)}
                  required
                >
                  <option value="">Proje Seçin</option>
                  {projects.map(p => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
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

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '12px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsCreating(false)}>İptal</button>
                <button type="submit" className="btn btn-primary" disabled={!title || !date || !selectedProjectId}>Oluştur</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Meeting Detail Panel ─────────────────────────
function MeetingDetailPanel({ meeting, currentUser, onClose, onUpdate }: any) {
  const [newComment, setNewComment] = useState('');
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [localComments, setLocalComments] = useState<any[]>(meeting.comments || []);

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

  const handleAI = () => {
    setIsSummarizing(true);
    setTimeout(() => {
      alert("AI Analizi Tamamlandı! Mock Görevler çıkarıldı.");
      setIsSummarizing(false);
    }, 2000);
  };

  return (
    <div className={styles.detailOverlay} onClick={onClose}>
      <div className={styles.detailPanel} onClick={e => e.stopPropagation()}>
        <div className={styles.detailHeader}>
          <h2 className={styles.detailTitle}>{meeting.title}</h2>
          <button className={styles.detailClose} onClick={onClose}>X</button>
        </div>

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
            <h4>Yapay Zeka (AI) Toplantı Asistanı</h4>
            <div className={styles.aiBox}>
              <p style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', marginBottom: '16px', lineHeight: '1.5' }}>
                Toplantı notlarını veya transkriptini analiz ederek ana fikri özetle ve kararlaştırılan aksiyon maddelerinden otomatik olarak proje görevleri (Tasks) oluştur.
              </p>
              <button 
                className="btn btn-primary" 
                onClick={handleAI} 
                disabled={isSummarizing}
                style={{ width: '100%' }}
              >
                <Bot size={18} />
                {isSummarizing ? "Analiz Ediliyor..." : "Toplantıyı Özetle ve Görev Çıkar"}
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

        </div>
      </div>
    </div>
  );
}
