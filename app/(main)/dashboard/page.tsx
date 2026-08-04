'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  CheckCircle2, Clock, AlertTriangle, ListTodo,
  Bell, Calendar, Plus, Pin, Trash2, X,
  Folder, StickyNote, BellRing
} from 'lucide-react';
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
  const [editingNoteId, setEditingNoteId] = useState<number | null>(null);
  const [isSavingNote, setIsSavingNote] = useState(false);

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
          body: JSON.stringify({ id: editingNoteId, title: noteTitle, content: noteContent, color: noteColor }),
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
          body: JSON.stringify({ user_id: currentUser.id, title: noteTitle, content: noteContent, color: noteColor }),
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
    setShowNoteModal(true);
  };

  const closeNoteModal = () => {
    setShowNoteModal(false);
    setNoteTitle('');
    setNoteContent('');
    setNoteColor(null);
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

  if (!user) return <div style={{ padding: '2rem' }}>Yükleniyor...</div>;

  return (
    <>
      <TopBar title={`Hoş geldin, ${user.name.split(' ')[0]} 👋`} />
      <div className={styles.content}>
        {/* ── Stat Cards ── */}
        <div className={styles.statsGrid}>
          <div className={styles.statCard}>
            <div className={styles.statIcon} style={{ background: 'rgba(99,102,241,0.12)', color: '#818cf8' }}>
              <ListTodo size={24} />
            </div>
            <div className={styles.statInfo}>
              <div className={styles.statValue}>{totalTasks}</div>
              <div className={styles.statLabel}>Toplam Görev</div>
            </div>
          </div>

          <div className={styles.statCard}>
            <div className={styles.statIcon} style={{ background: 'rgba(20,184,166,0.12)', color: '#2dd4bf' }}>
              <CheckCircle2 size={24} />
            </div>
            <div className={styles.statInfo}>
              <div className={styles.statValue}>{completedTasks}</div>
              <div className={styles.statLabel}>Tamamlanan</div>
            </div>
          </div>

          <div className={styles.statCard}>
            <div className={styles.statIcon} style={{ background: 'rgba(239,68,68,0.12)', color: '#f87171' }}>
              <AlertTriangle size={24} />
            </div>
            <div className={styles.statInfo}>
              <div className={styles.statValue}>{overdueTasks}</div>
              <div className={styles.statLabel}>Geciken</div>
            </div>
          </div>

          <div className={styles.statCard}>
            <div className={styles.statIcon} style={{ background: 'rgba(250,204,21,0.12)', color: '#facc15' }}>
              <BellRing size={24} />
            </div>
            <div className={styles.statInfo}>
              <div className={styles.statValue}>{unreadNotifs}</div>
              <div className={styles.statLabel}>Okunmamış Bildirim</div>
            </div>
          </div>
        </div>

        {/* ── Main Grid: 2 columns ── */}
        <div className={styles.mainGrid}>
          {/* ── Görevlerim ── */}
          <div className={styles.section}>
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
                  <div key={task.id} className={styles.taskItem}>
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

          {/* ── Bildirimler ── */}
          <div className={styles.section}>
            <div className={styles.sectionHeader}>
              <h3><Bell size={16} /> Bildirimler {unreadNotifs > 0 && <span className={styles.sectionBadge}>{unreadNotifs} yeni</span>}</h3>
            </div>
            <div className={styles.notifList}>
              {notifications.length === 0 ? (
                <div className={styles.emptyState}>
                  <Bell size={32} />
                  <span>Bildiriminiz bulunmuyor.</span>
                </div>
              ) : notifications.slice(0, 8).map(notif => (
                <div
                  key={notif.id}
                  className={notif.is_read ? styles.notifItem : styles.notifUnread}
                  onClick={() => !notif.is_read && handleMarkNotifRead(notif.id)}
                >
                  <div className={notif.is_read ? styles.notifDotRead : styles.notifDot} />
                  <div>
                    <div className={styles.notifContent}>{notif.content}</div>
                    <span className={styles.notifTime}>
                      {new Date(notif.created_at).toLocaleString('tr-TR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* ── Toplantılar ── */}
          <div className={styles.section}>
            <div className={styles.sectionHeader}>
              <h3><Calendar size={16} /> Yaklaşan Toplantılar <span className={styles.sectionBadge}>{meetings.length}</span></h3>
            </div>
            <div className={styles.meetingList}>
              {meetings.length === 0 ? (
                <div className={styles.emptyState}>
                  <Calendar size={32} />
                  <span>Yaklaşan toplantınız yok.</span>
                </div>
              ) : meetings.slice(0, 6).map(meeting => {
                const d = new Date(meeting.date);
                return (
                  <div key={meeting.id} className={styles.meetingItem}>
                    <div className={styles.meetingIcon}>
                      <Calendar size={20} />
                    </div>
                    <div className={styles.meetingInfo}>
                      <div className={styles.meetingTitle}>{meeting.title}</div>
                      <div className={styles.meetingMeta}>
                        {meeting.project?.name && <><Folder size={10} /> {meeting.project.name}</>}
                      </div>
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

          {/* ── Notlarım ── */}
          <div className={styles.section}>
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
                  rows={5}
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
    </>
  );
}
