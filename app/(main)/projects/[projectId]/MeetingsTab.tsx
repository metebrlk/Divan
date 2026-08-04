import { useState, useEffect } from 'react';
import { Plus, Calendar, User, MessageSquare, Bot } from 'lucide-react';
import styles from './kanban.module.css';

export default function MeetingsTab({
  projectId,
  teamMembers,
  currentUser
}: {
  projectId: string;
  teamMembers: any[];
  currentUser: any;
}) {
  const [meetings, setMeetings] = useState<any[]>([]);
  const [isCreating, setIsCreating] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState('');
  
  const [selectedMeeting, setSelectedMeeting] = useState<any>(null);

  const fetchMeetings = async () => {
    try {
      const res = await fetch(`/api/projects/${projectId}/meetings`);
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
    fetchMeetings();
  }, [projectId]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !date) return;
    try {
      const res = await fetch(`/api/projects/${projectId}/meetings`, {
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
        fetchMeetings();
      }
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div style={{ padding: '24px', flex: 1, display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ fontSize: '20px', fontWeight: 600 }}>Toplantılar</h2>
        <button className="btn btn-primary" onClick={() => setIsCreating(true)}>
          <Plus size={16} style={{ marginRight: '8px' }} />
          Yeni Toplantı
        </button>
      </div>

      {isCreating && (
        <div style={{ background: 'var(--surface)', padding: '16px', borderRadius: '8px', border: '1px solid var(--border)' }}>
          <h3 style={{ marginBottom: '16px', fontSize: '16px' }}>Toplantı Oluştur</h3>
          <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <input
              type="text"
              className="input"
              placeholder="Toplantı Başlığı"
              value={title}
              onChange={e => setTitle(e.target.value)}
              required
            />
            <textarea
              className="input textarea"
              placeholder="Gündem / Açıklama"
              value={description}
              onChange={e => setDescription(e.target.value)}
            />
            <input
              type="datetime-local"
              max="9999-12-31T23:59"
              className="input"
              value={date}
              onChange={e => setDate(e.target.value)}
              required
            />
            <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setIsCreating(false)}>İptal</button>
              <button type="submit" className="btn btn-primary">Oluştur</button>
            </div>
          </form>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '16px' }}>
        {meetings.length === 0 && !isCreating && (
          <p style={{ color: 'var(--text-muted)' }}>Henüz toplantı planlanmamış.</p>
        )}
        {meetings.map(meeting => (
          <div
            key={meeting.id}
            onClick={() => setSelectedMeeting(meeting)}
            style={{ 
              background: 'var(--surface)', 
              padding: '16px', 
              borderRadius: '8px', 
              border: '1px solid var(--border)',
              cursor: 'pointer',
              transition: 'transform 0.2s, box-shadow 0.2s',
            }}
            className="hover:shadow-md"
          >
            <h4 style={{ fontSize: '16px', marginBottom: '8px' }}>{meeting.title}</h4>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-muted)', fontSize: '13px', marginBottom: '12px' }}>
              <Calendar size={14} />
              {new Date(meeting.date).toLocaleString('tr-TR')}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '13px', color: 'var(--text-muted)' }}>
                <User size={14} />
                {meeting.creator.name}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '13px', color: 'var(--text-muted)' }}>
                <MessageSquare size={14} />
                {meeting._count.comments}
              </div>
            </div>
          </div>
        ))}
      </div>

      {selectedMeeting && (
        <MeetingDetailPanel
          meeting={selectedMeeting}
          teamMembers={teamMembers}
          currentUser={currentUser}
          onClose={() => setSelectedMeeting(null)}
          onUpdate={fetchMeetings}
        />
      )}
    </div>
  );
}

// ─── Meeting Detail Panel ─────────────────────────
function MeetingDetailPanel({ meeting, teamMembers, currentUser, onClose, onUpdate }: any) {
  const [newComment, setNewComment] = useState('');
  const [isSummarizing, setIsSummarizing] = useState(false);

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    try {
      await fetch(`/api/meetings/${meeting.id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: currentUser.id, content: newComment })
      });
      setNewComment('');
      onUpdate();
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
            <div className={styles.metaItem}>
              <span className={styles.metaLabel}><Calendar size={14} /> Tarih</span>
              <span style={{ fontSize: '14px' }}>{new Date(meeting.date).toLocaleString('tr-TR')}</span>
            </div>
            <div className={styles.metaItem}>
              <span className={styles.metaLabel}><User size={14} /> Oluşturan</span>
              <span style={{ fontSize: '14px' }}>{meeting.creator.name}</span>
            </div>
          </div>

          <div className={styles.detailSection}>
            <h4>Açıklama / Gündem</h4>
            <div style={{ background: 'var(--surface)', padding: '12px', borderRadius: '8px', fontSize: '14px' }}>
              {meeting.description || <span style={{ color: 'var(--text-muted)' }}>Belirtilmemiş.</span>}
            </div>
          </div>

          <div className={styles.detailSection}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <h4>Yapay Zeka (AI) Toplantı Asistanı</h4>
            </div>
            <div style={{ background: 'linear-gradient(135deg, rgba(139,92,246,0.1) 0%, rgba(59,130,246,0.1) 100%)', padding: '16px', borderRadius: '8px', border: '1px solid rgba(139,92,246,0.2)' }}>
              <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '12px' }}>
                Toplantı notlarını veya transkriptini analiz ederek ana fikri özetle ve kararlaştırılan aksiyon maddelerinden otomatik projeye görevler (Tasks) oluştur.
              </p>
              <button 
                className="btn btn-primary" 
                onClick={handleAI} 
                disabled={isSummarizing}
                style={{ width: '100%', display: 'flex', justifyContent: 'center', gap: '8px', background: 'var(--primary)' }}
              >
                <Bot size={16} />
                {isSummarizing ? "Analiz Ediliyor..." : "Toplantıyı Özetle ve Görev Çıkar"}
              </button>
            </div>
          </div>

          <div className={styles.detailSection}>
            <h4>Notlar & Transkript</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '16px' }}>
              {meeting.comments?.length > 0 ? meeting.comments.map((comment: any) => (
                <div key={comment.id} style={{ background: 'var(--surface)', padding: '12px', borderRadius: '8px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                    <strong style={{ fontSize: '13px' }}>{comment.user.name}</strong>
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{new Date(comment.created_at).toLocaleString('tr-TR')}</span>
                  </div>
                  <p style={{ fontSize: '14px', margin: 0 }}>{comment.content}</p>
                </div>
              )) : (
                <div style={{ color: 'var(--text-muted)', fontSize: '14px' }}>Henüz not eklenmemiş.</div>
              )}
            </div>
            <form onSubmit={handleAddComment} style={{ display: 'flex', gap: '8px' }}>
              <input
                type="text"
                className="input"
                placeholder="Not veya transkript ekle..."
                value={newComment}
                onChange={e => setNewComment(e.target.value)}
              />
              <button type="submit" className="btn btn-primary" disabled={!newComment.trim()}>Ekle</button>
            </form>
          </div>

        </div>
      </div>
    </div>
  );
}
