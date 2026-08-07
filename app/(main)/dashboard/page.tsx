'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  CheckCircle2, Clock, AlertTriangle, ListTodo,
  Bell, Calendar, Plus, Pin, Trash2, X,
  Folder, StickyNote, BellRing, ArrowRight, Tag, MessageSquare, CheckSquare, User
} from 'lucide-react';
import Link from 'next/link';
import TopBar from '@/app/components/layout/TopBar/TopBar';
import styles from './dashboard.module.css';

const PRIORITY_COLORS: Record<string, string> = {
  critical: '#ef4444',
  high: '#f97316',
  medium: '#eab308',
  low: '#22c55e',
};

const PRIORITY_ORDER: Record<string, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
};

const NOTE_COLORS = [
  { value: null, label: 'Varsayılan', bg: 'var(--bg-surface)', border: 'var(--border-default)', colorDot: 'var(--bg-surface)' },
  { value: '#6366f1', label: 'Mor', bg: 'rgba(99, 102, 241, 0.15)', border: '#6366f1', colorDot: '#6366f1' },
  { value: '#14b8a6', label: 'Turkuaz', bg: 'rgba(20, 184, 166, 0.15)', border: '#14b8a6', colorDot: '#14b8a6' },
  { value: '#f59e0b', label: 'Turuncu', bg: 'rgba(245, 158, 11, 0.15)', border: '#f59e0b', colorDot: '#f59e0b' },
  { value: '#ef4444', label: 'Kırmızı', bg: 'rgba(239, 68, 68, 0.15)', border: '#ef4444', colorDot: '#ef4444' },
  { value: '#ec4899', label: 'Pembe', bg: 'rgba(236, 72, 153, 0.15)', border: '#ec4899', colorDot: '#ec4899' },
];

export default function DashboardPage() {
  const [user, setUser] = useState<any>(null);
  const [tasks, setTasks] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [meetings, setMeetings] = useState<any[]>([]);
  const [notes, setNotes] = useState<any[]>([]);
  const [taskSort, setTaskSort] = useState<'date' | 'priority'>('priority');

  // Note modal state
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteColor, setNoteColor] = useState<string | null>(null);
  const [noteMeetingId, setNoteMeetingId] = useState<number | null>(null);
  const [editingNoteId, setEditingNoteId] = useState<number | null>(null);
  const [isSavingNote, setIsSavingNote] = useState(false);

  // Meeting modal state
  const [selectedMeeting, setSelectedMeeting] = useState<any>(null);
  const [personalNotes, setPersonalNotes] = useState('');
  const [isSavingMeetingNote, setIsSavingMeetingNote] = useState(false);

  // Task modal state
  const [selectedTask, setSelectedTask] = useState<any>(null);

  useEffect(() => {
    const u = localStorage.getItem('currentUser');
    if (u) {
      try {
        const parsed = JSON.parse(u);
        setUser(parsed);
      } catch (e) {}
    }
  }, []);

  const fetchDashboardData = useCallback(async () => {
    const storedUser = user || (localStorage.getItem('currentUser') ? JSON.parse(localStorage.getItem('currentUser')!) : null);
    if (!storedUser?.id) return;
    try {
      const [tasksRes, notifsRes, meetingsRes, notesRes] = await Promise.all([
        fetch(`/api/tasks?userId=${storedUser.id}`),
        fetch(`/api/notifications?userId=${storedUser.id}`),
        fetch(`/api/meetings?userId=${storedUser.id}`),
        fetch(`/api/notes?userId=${storedUser.id}`),
      ]);

      if (tasksRes.ok) {
        const data = await tasksRes.json();
        setTasks(Array.isArray(data) ? data : []);
      }
      if (notifsRes.ok) {
        const data = await notifsRes.json();
        setNotifications(Array.isArray(data) ? data : []);
      }
      if (meetingsRes.ok) {
        const data = await meetingsRes.json();
        setMeetings(Array.isArray(data) ? data : []);
      }
      if (notesRes.ok) {
        const data = await notesRes.json();
        setNotes(Array.isArray(data) ? data : []);
      }
    } catch (e) {
      console.error('Dashboard fetch error:', e);
    }
  }, [user]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  // ── Task sorting ──
  const sortedTasks = [...tasks].sort((a, b) => {
    if (taskSort === 'priority') {
      const pa = PRIORITY_ORDER[a.priority] ?? 99;
      const pb = PRIORITY_ORDER[b.priority] ?? 99;
      if (pa !== pb) return pa - pb;
      return new Date(a.due_date || '9999-12-31').getTime() - new Date(b.due_date || '9999-12-31').getTime();
    } else {
      const da = new Date(a.due_date || '9999-12-31').getTime();
      const db = new Date(b.due_date || '9999-12-31').getTime();
      if (da !== db) return da - db;
      return (PRIORITY_ORDER[a.priority] ?? 99) - (PRIORITY_ORDER[a.priority] ?? 99);
    }
  });

  // ── Stats ──
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter(t => t.status === 'done').length;
  const overdueTasks = tasks.filter(t => t.due_date && new Date(t.due_date) < new Date() && t.status !== 'done').length;
  
  const now = new Date();
  const oneMonthFromNow = new Date();
  oneMonthFromNow.setMonth(now.getMonth() + 1);
  const upcomingMeetings = meetings
    .filter(m => {
      const d = new Date(m.date);
      return d >= now && d <= oneMonthFromNow;
    })
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  const unreadNotifs = notifications.filter(n => !n.is_read).length;

  // ── Note CRUD ──
  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim() || !noteContent.trim()) return;

    const currentUser = user || (localStorage.getItem('currentUser') ? JSON.parse(localStorage.getItem('currentUser')!) : null);
    if (!currentUser?.id) {
      alert('Giriş oturumu bulunamadı. Lütfen tekrar giriş yapın.');
      return;
    }

    setIsSavingNote(true);

    if (editingNoteId) {
      try {
        const res = await fetch('/api/notes', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: editingNoteId, title: noteTitle, content: noteContent, color: noteColor, meeting_id: noteMeetingId }),
        });
        if (res.ok) {
          closeNoteModal();
          await fetchDashboardData();
        } else {
          const errData = await res.json();
          alert('Not güncellenemedi: ' + (errData.error || 'Bilinmeyen hata'));
        }
      } catch (e: any) {
        console.error('Note update error:', e);
        alert('Not güncelleme hatası: ' + e.message);
      } finally {
        setIsSavingNote(false);
      }
    } else {
      try {
        const res = await fetch('/api/notes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ user_id: currentUser.id, title: noteTitle, content: noteContent, color: noteColor, meeting_id: noteMeetingId }),
        });
        if (res.ok) {
          closeNoteModal();
          await fetchDashboardData();
        } else {
          const errData = await res.json();
          alert('Not oluşturulamadı: ' + (errData.error || 'Bilinmeyen hata'));
        }
      } catch (e: any) {
        console.error('Note create error:', e);
        alert('Not oluşturma hatası: ' + e.message);
      } finally {
        setIsSavingNote(false);
      }
    }
  };

  const handleDeleteNote = async (noteId: number) => {
    try {
      const res = await fetch(`/api/notes?id=${noteId}`, { method: 'DELETE' });
      if (res.ok) fetchDashboardData();
    } catch (e) { console.error(e); }
  };

  const handlePinNote = async (note: any) => {
    try {
      const res = await fetch('/api/notes', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: note.id, pinned: !note.pinned }),
      });
      if (res.ok) fetchDashboardData();
    } catch (e) { console.error(e); }
  };

  const openEditNote = (note: any) => {
    setEditingNoteId(note.id);
    setNoteTitle(note.title);
    setNoteContent(note.content);
    setNoteColor(note.color);
    setNoteMeetingId(note.meeting_id || null);
    setShowNoteModal(true);
  };

  const closeNoteModal = () => {
    setShowNoteModal(false);
    setNoteTitle('');
    setNoteContent('');
    setNoteColor(null);
    setNoteMeetingId(null);
    setEditingNoteId(null);
    setIsSavingNote(false);
  };

  const handleMarkNotifRead = async (notifId: number) => {
    try {
      await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notificationId: notifId }),
      });
      fetchDashboardData();
    } catch (e) { console.error(e); }
  };

  const handleDeleteNotif = async (notifId: number, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await fetch(`/api/notifications?id=${notifId}`, { method: 'DELETE' });
      fetchDashboardData();
    } catch (err) { console.error(err); }
  };

  const handleDeleteMeeting = async (meetingId: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Bu toplantıyı silmek istediğinize emin misiniz?')) return;
    try {
      await fetch(`/api/meetings?id=${meetingId}`, { method: 'DELETE' });
      fetchDashboardData();
    } catch (err) { console.error(err); }
  };

  const openMeeting = (m: any) => {
    setSelectedMeeting(m);
    // Find if user has personal notes
    const p = m.participants?.find((p: any) => p.user_id === user?.id);
    setPersonalNotes(p?.personal_notes || '');
  };

  const closeMeeting = () => {
    setSelectedMeeting(null);
    setPersonalNotes('');
  };

  const handleSaveMeetingNote = async () => {
    if (!selectedMeeting || !user) return;
    setIsSavingMeetingNote(true);
    try {
      const res = await fetch('/api/meetings/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          meeting_id: selectedMeeting.id,
          user_id: user.id,
          personal_notes: personalNotes
        }),
      });
      if (res.ok) {
        alert('Kişisel notlarınız kaydedildi.');
        fetchDashboardData(); // to refresh the notes in the object
      } else {
        alert('Hata oluştu.');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsSavingMeetingNote(false);
    }
  };

  const openTask = (t: any) => setSelectedTask(t);
  const closeTask = () => setSelectedTask(null);

  if (!user) return <div style={{ padding: '2rem' }}>Yükleniyor...</div>;

  const topStats = (
    <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'var(--bg-primary)', padding: '6px 12px', borderRadius: '8px', border: '1px solid var(--border-default)' }}>
        <ListTodo size={16} style={{ color: '#818cf8' }} />
        <span style={{ fontSize: '14px', fontWeight: 600 }}>{totalTasks} <span style={{ color: 'var(--text-tertiary)', fontWeight: 400, fontSize: '13px' }}>Toplam Görev</span></span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'var(--bg-primary)', padding: '6px 12px', borderRadius: '8px', border: '1px solid var(--border-default)' }}>
        <AlertTriangle size={16} style={{ color: '#f87171' }} />
        <span style={{ fontSize: '14px', fontWeight: 600 }}>{overdueTasks} <span style={{ color: 'var(--text-tertiary)', fontWeight: 400, fontSize: '13px' }}>Geciken</span></span>
      </div>
    </div>
  );

  return (
    <>
      <TopBar leftContent={topStats} />
      <div className={styles.content}>
        {/* ── Main Grid: 2 columns ── */}

        <div className={styles.dashboardLayout}>
          {/* ── SOL SÜTUN ── */}
          <div className={styles.leftColumn}>
            
            {/* ── Üst Satır (Toplantılar ve Bildirimler) ── */}
            <div className={styles.topRow}>
              
              {/* ── Toplantılar ── */}
              <div className={styles.topRowSection}>
                <div className={styles.sectionHeader}>
                  <h3><Calendar size={16} /> Yaklaşan Toplantılar <span className={styles.sectionBadge}>{upcomingMeetings.length}</span></h3>
                </div>
                <div className={styles.meetingList} style={{ flex: 1, overflowY: 'auto' }}>
                  {upcomingMeetings.length === 0 ? (
                    <div className={styles.emptyState}>
                      <Calendar size={32} />
                      <span>Yaklaşan toplantınız yok.</span>
                    </div>
                  ) : upcomingMeetings.map(meeting => {
                    const d = new Date(meeting.date);
                    return (
                      <div 
                        key={meeting.id} 
                        className={styles.meetingItem}
                        onClick={() => openMeeting(meeting)}
                      >
                        <div className={styles.meetingIcon}>
                          <Calendar size={20} />
                        </div>
                        <div className={styles.meetingInfo}>
                          <div className={styles.meetingTitle}>{meeting.title}</div>
                        </div>
                        <div className={styles.meetingDate}>
                          <span className={styles.meetingDateDay}>{d.toLocaleDateString('tr-TR', { day: '2-digit', month: 'short' })}</span>
                          <span className={styles.meetingDateTime}>{d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* ── Görevlerim (Alt Kısım) ── */}
            <div className={styles.tasksSection}>
              <div className={styles.sectionHeader}>
                <h3><ListTodo size={16} /> Görevlerim <span className={styles.sectionBadge}>{sortedTasks.length}</span></h3>
                <div className={styles.sortButtons}>
                  <button
                    className={taskSort === 'priority' ? styles.sortBtnActive : styles.sortBtn}
                    onClick={() => setTaskSort('priority')}
                  >
                    Öncelik
                  </button>
                  <button
                    className={taskSort === 'date' ? styles.sortBtnActive : styles.sortBtn}
                    onClick={() => setTaskSort('date')}
                  >
                    Tarih
                  </button>
                </div>
              </div>
              <div className={styles.taskList}>
                {sortedTasks.length === 0 ? (
                  <div className={styles.emptyState}>
                    <CheckCircle2 size={32} />
                    <span>Atanmış göreviniz yok. Harika!</span>
                  </div>
                ) : sortedTasks.map(task => {
                  const isOverdue = task.due_date && new Date(task.due_date) < new Date() && task.status !== 'done';
                  return (
                    <div 
                      key={task.id} 
                      className={styles.taskItem}
                      onClick={() => openTask(task)}
                      style={{ cursor: 'pointer' }}
                    >
                      <div className={styles.taskPriority} style={{ background: PRIORITY_COLORS[task.priority] || '#64748b' }} />
                      <div className={styles.taskInfo}>
                        <div className={styles.taskTitle}>{task.title}</div>
                        <div className={styles.taskMeta}>
                          {task.project && <><Folder size={10} /> {task.project.name}</>}
                          {task.priority && <span style={{ color: PRIORITY_COLORS[task.priority], fontWeight: 600, textTransform: 'capitalize' }}>{task.priority}</span>}
                        </div>
                      </div>
                      {task.due_date && (
                        <div className={isOverdue ? styles.taskDateOverdue : styles.taskDate}>
                          <Clock size={12} />
                          {' '}{new Date(task.due_date).toLocaleDateString('tr-TR', { day: '2-digit', month: 'short' })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* ── SAĞ SÜTUN (Notlarım) ── */}
          <div className={styles.rightColumn}>
            <div className={styles.notesSection}>
              <div className={styles.sectionHeader}>
                <h3><StickyNote size={16} /> Notlarım <span className={styles.sectionBadge}>{notes.length}</span></h3>
                <button className={styles.viewAll} onClick={() => setShowNoteModal(true)}>
                  <Plus size={14} /> Yeni Not
                </button>
              </div>
              <div className={styles.notesGrid}>
                {notes.map(note => {
                  const colorObj = NOTE_COLORS.find(c => c.value === note.color) || NOTE_COLORS[0];
                  return (
                    <div
                      key={note.id}
                      className={note.pinned ? styles.noteCardPinned : styles.noteCard}
                      style={{
                        background: colorObj.bg,
                        borderColor: note.color ? colorObj.border : undefined,
                        borderTop: note.color ? `3px solid ${colorObj.border}` : undefined,
                      }}
                      onClick={() => openEditNote(note)}
                    >
                      {note.pinned && <Pin size={12} style={{ position: 'absolute', top: 10, right: 10, color: '#facc15', transform: 'rotate(45deg)' }} />}
                      <div className={styles.noteTitle}>{note.title}</div>
                      <div className={styles.noteContent}>{note.content}</div>
                      {note.meeting && (
                        <div style={{ marginTop: 8, fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: 4, color: 'var(--text-tertiary)' }} title="Toplantı Notu">
                          <Calendar size={12} /> {note.meeting.title}
                        </div>
                      )}
                      <div className={styles.noteFooter}>
                        <span className={styles.noteDate}>
                          {new Date(note.created_at).toLocaleDateString('tr-TR', { day: '2-digit', month: 'short' })}
                        </span>
                        <div className={styles.noteActions}>
                          <button
                            className={styles.noteActionBtn}
                            onClick={(e) => { e.stopPropagation(); handlePinNote(note); }}
                            title={note.pinned ? 'Sabitlemeyi Kaldır' : 'Sabitle'}
                          >
                            <Pin size={14} />
                          </button>
                          <button
                            className={styles.noteActionBtn}
                            onClick={(e) => { e.stopPropagation(); handleDeleteNote(note.id); }}
                            title="Sil"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div className={styles.newNoteCard} onClick={() => { closeNoteModal(); setShowNoteModal(true); }}>
                  <Plus size={24} />
                  <span>Yeni Not Ekle</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Note Modal ── */}
      {showNoteModal && (
        <div className={styles.noteModalOverlay} onClick={closeNoteModal}>
          <div className={styles.noteModal} onClick={e => e.stopPropagation()}>
            <div className={styles.noteModalHeader}>
              <h3>{editingNoteId ? 'Notu Düzenle' : 'Yeni Not'}</h3>
              <button className={styles.noteModalClose} onClick={closeNoteModal}><X size={16} /></button>
            </div>
            <form className={styles.noteForm} onSubmit={handleSaveNote}>
              <div>
                <label style={{ display: 'block', fontSize: '0.8125rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>Başlık</label>
                <input
                  type="text"
                  className="input"
                  placeholder="Not başlığı..."
                  value={noteTitle}
                  onChange={e => setNoteTitle(e.target.value)}
                  required
                  autoFocus
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.8125rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>İçerik</label>
                <textarea
                  className="input"
                  rows={12}
                  placeholder="Notunuzu yazın..."
                  value={noteContent}
                  onChange={e => setNoteContent(e.target.value)}
                  required
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.8125rem', color: 'var(--text-secondary)', marginBottom: '8px' }}>Renk Seçimi</label>
                <div className={styles.colorPicker}>
                  {NOTE_COLORS.map((c, i) => (
                    <div
                      key={i}
                      className={`${styles.colorDot} ${noteColor === c.value ? styles.colorDotActive : ''}`}
                      style={{
                        background: c.colorDot,
                        border: noteColor === c.value ? '2px solid #ffffff' : (c.value ? `2px solid ${c.border}` : '2px solid var(--border-default)'),
                        transform: noteColor === c.value ? 'scale(1.25)' : 'scale(1)',
                      }}
                      title={c.label}
                      onClick={() => setNoteColor(c.value)}
                    />
                  ))}
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '8px' }}>
                <button type="button" className="btn btn-secondary" onClick={closeNoteModal}>İptal</button>
                <button type="submit" className="btn btn-primary" disabled={isSavingNote || !noteTitle.trim() || !noteContent.trim()}>
                  {isSavingNote ? 'Kaydediliyor...' : (editingNoteId ? 'Güncelle' : 'Kaydet')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Meeting Modal ── */}
      {selectedMeeting && (
        <div className={styles.noteModalOverlay} onClick={closeMeeting}>
          <div className={styles.noteModal} onClick={e => e.stopPropagation()} style={{ width: '600px' }}>
            <div className={styles.noteModalHeader}>
              <h3><Calendar size={18} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 8 }} /> Toplantı Detayı</h3>
              <button className={styles.noteModalClose} onClick={closeMeeting}><X size={16} /></button>
            </div>
            <div style={{ marginBottom: 16 }}>
              <h4 style={{ fontSize: '1.2rem', marginBottom: 8 }}>{selectedMeeting.title}</h4>
              {selectedMeeting.description && (
                <p style={{ color: 'var(--text-secondary)', marginBottom: 12 }}>{selectedMeeting.description}</p>
              )}
              <div style={{ display: 'flex', gap: 16, fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                <span><Clock size={14} style={{ display: 'inline', verticalAlign: 'middle' }} /> {new Date(selectedMeeting.date).toLocaleString('tr-TR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                {selectedMeeting.project && <span><Folder size={14} style={{ display: 'inline', verticalAlign: 'middle' }} /> {selectedMeeting.project.name}</span>}
              </div>
            </div>
            
            <hr style={{ borderColor: 'var(--border-default)', margin: '16px 0' }} />
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h4 style={{ fontSize: '1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                  <StickyNote size={16} /> Bu Toplantıdaki Notlarım
                </h4>
                <button 
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    closeMeeting();
                    setNoteMeetingId(selectedMeeting.id);
                    setShowNoteModal(true);
                  }}
                >
                  <Plus size={14} /> Yeni Not Ekle
                </button>
              </div>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)', marginTop: -8 }}>
                Ana not defterinize kaydedilir ve bu toplantıyla ilişkilendirilir.
              </p>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: '200px', overflowY: 'auto' }}>
                {notes.filter(n => n.meeting_id === selectedMeeting.id).length === 0 ? (
                  <div style={{ padding: '16px', background: 'var(--bg-tertiary)', borderRadius: '8px', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
                    Henüz bu toplantı için bir not almadınız.
                  </div>
                ) : (
                  notes.filter(n => n.meeting_id === selectedMeeting.id).map(note => {
                    const colorObj = NOTE_COLORS.find(c => c.value === note.color) || NOTE_COLORS[0];
                    return (
                      <div 
                        key={note.id} 
                        style={{ padding: '12px', background: colorObj.bg, borderLeft: `3px solid ${colorObj.border}`, borderRadius: '6px', cursor: 'pointer' }}
                        onClick={() => { closeMeeting(); openEditNote(note); }}
                      >
                        <strong style={{ display: 'block', fontSize: '0.875rem', marginBottom: 4 }}>{note.title}</strong>
                        <div style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {note.content}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Task Modal ── */}
      {/* ── Task Modal ── */}
      {selectedTask && (
        <div className={styles.noteModalOverlay} onClick={closeTask}>
          <div className={styles.noteModal} onClick={e => e.stopPropagation()} style={{ width: '600px', padding: '32px' }}>
            <div className={styles.noteModalHeader} style={{ marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <span style={{ 
                  padding: '4px 10px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 600, textTransform: 'capitalize',
                  background: PRIORITY_COLORS[selectedTask.priority] ? `${PRIORITY_COLORS[selectedTask.priority]}15` : 'var(--bg-tertiary)',
                  color: PRIORITY_COLORS[selectedTask.priority] || 'var(--text-secondary)'
                }}>
                  {selectedTask.priority === 'urgent' ? 'Acil' : selectedTask.priority === 'high' ? 'Yüksek' : selectedTask.priority === 'medium' ? 'Orta' : selectedTask.priority === 'low' ? 'Düşük' : selectedTask.priority}
                </span>
                {selectedTask.project && (
                  <span style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>
                    <Folder size={14} /> {selectedTask.project.name}
                  </span>
                )}
              </div>
              <button className={styles.noteModalClose} onClick={closeTask}><X size={16} /></button>
            </div>
            
            <h3 style={{ fontSize: '1.25rem', fontWeight: 600, marginBottom: '16px', color: 'var(--text-primary)' }}>
              {selectedTask.title}
            </h3>

            {selectedTask.description && (
              <div style={{ background: 'var(--bg-tertiary)', padding: '16px', borderRadius: '8px', fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '20px', lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
                {selectedTask.description}
              </div>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', marginBottom: '24px' }}>
              {selectedTask.due_date && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                  <Clock size={16} />
                  <span>Son Tarih: <strong style={{ color: 'var(--text-primary)' }}>{new Date(selectedTask.due_date).toLocaleDateString('tr-TR')}</strong></span>
                </div>
              )}
              {selectedTask.assignees && selectedTask.assignees.length > 0 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                  <User size={16} />
                  <span>Atananlar: <strong style={{ color: 'var(--text-primary)' }}>{selectedTask.assignees.map((a:any) => a.user.name).join(', ')}</strong></span>
                </div>
              )}
              {selectedTask.labels && selectedTask.labels.length > 0 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                  <Tag size={16} />
                  <div style={{ display: 'flex', gap: '4px' }}>
                    {selectedTask.labels.map((l:any) => (
                      <span key={l.label.id} style={{ background: `${l.label.color}20`, color: l.label.color, padding: '2px 6px', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 500 }}>
                        {l.label.name}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {((selectedTask.subtasks && selectedTask.subtasks.length > 0) || (selectedTask._count && selectedTask._count.comments > 0)) && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                  {selectedTask.subtasks && selectedTask.subtasks.length > 0 && (
                    <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><CheckSquare size={16} /> {selectedTask.subtasks.filter((s:any)=>s.completed).length}/{selectedTask.subtasks.length} Alt Görev</span>
                  )}
                  {selectedTask._count && selectedTask._count.comments > 0 && (
                    <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><MessageSquare size={16} /> {selectedTask._count.comments} Yorum</span>
                  )}
                </div>
              )}
            </div>

            {selectedTask.project && (
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '8px', borderTop: '1px solid var(--border-default)', paddingTop: '16px' }}>
                <Link 
                  href={`/projects/${selectedTask.project.id}?taskId=${selectedTask.id}`}
                  className="btn btn-primary"
                  style={{ display: 'flex', alignItems: 'center', gap: '8px', textDecoration: 'none' }}
                >
                  Projede Gör <ArrowRight size={16} />
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
