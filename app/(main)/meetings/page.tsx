'use client';

import { useState } from 'react';
import {
  Calendar,
  Users,
  Plus,
  Sparkles,
  CheckCircle2,
  ListTodo,
  X,
  FileText,
  Clock,
  ArrowRight,
} from 'lucide-react';
import TopBar from '@/app/components/layout/TopBar/TopBar';
import {
  mockMeetings,
  teams,
  users,
  currentUser,
  formatDate,
  type MockMeeting,
} from '@/app/lib/mockData';
import styles from './meetings.module.css';

export default function MeetingsPage() {
  const [meetingsList, setMeetingsList] = useState<MockMeeting[]>(mockMeetings);
  const [selectedMeeting, setSelectedMeeting] = useState<MockMeeting | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [isSummarizing, setIsSummarizing] = useState(false);

  // New Meeting Form
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [selectedTeamId, setSelectedTeamId] = useState(teams[0]?.id || '');
  const [selectedParticipantIds, setSelectedParticipantIds] = useState<string[]>([currentUser.id]);

  const handleCreateMeeting = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    const team = teams.find(t => t.id === selectedTeamId);
    const selectedUsers = users.filter(u => selectedParticipantIds.includes(u.id));

    const newMeeting: MockMeeting = {
      id: `m_${Date.now()}`,
      title: newTitle,
      description: newDesc,
      date: new Date().toISOString(),
      teamId: selectedTeamId,
      teamName: team?.name || 'Genel Ekip',
      creator: currentUser,
      participants: selectedUsers,
      notes: newNotes,
    };

    setMeetingsList([newMeeting, ...meetingsList]);
    setShowCreateModal(false);
    setNewTitle('');
    setNewDesc('');
    setNewNotes('');
    setSelectedMeeting(newMeeting);
  };

  const handleSummarizeAI = async (meeting: MockMeeting) => {
    if (!meeting.notes) return;
    setIsSummarizing(true);

    try {
      const res = await fetch('/api/meetings/summarize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          meetingId: meeting.id,
          notes: meeting.notes,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const updated = {
          ...meeting,
          summary: data.meeting.summary,
          decisions: data.meeting.decisions,
          suggestedTasks: data.meeting.suggestedTasks.map((t: { id: string; title: string; assigneeName?: string }) => ({
            id: t.id,
            title: t.title,
            assigneeName: t.assigneeName,
            isCreated: false,
          })),
        };

        setMeetingsList(prev => prev.map(m => m.id === meeting.id ? updated : m));
        setSelectedMeeting(updated);
      }
    } catch (err) {
      console.error('Summarize error:', err);
    } finally {
      setIsSummarizing(false);
    }
  };

  const handleConvertToTask = (taskId: string) => {
    if (!selectedMeeting) return;
    const updatedTasks = selectedMeeting.suggestedTasks?.map(t =>
      t.id === taskId ? { ...t, isCreated: true } : t
    );
    const updatedMeeting = { ...selectedMeeting, suggestedTasks: updatedTasks };
    setSelectedMeeting(updatedMeeting);
    setMeetingsList(prev => prev.map(m => m.id === selectedMeeting.id ? updatedMeeting : m));
  };

  const toggleParticipant = (userId: string) => {
    if (selectedParticipantIds.includes(userId)) {
      setSelectedParticipantIds(selectedParticipantIds.filter(id => id !== userId));
    } else {
      setSelectedParticipantIds([...selectedParticipantIds, userId]);
    }
  };

  return (
    <>
      <TopBar title="Toplantılar & Notlar" />

      <div className={styles.content}>
        {/* Header */}
        <div className={styles.header}>
          <div>
            <h2>Toplantı Notları</h2>
            <p className="text-secondary text-sm">
              Ekip toplantı notlarınızı tutun, AI ile saniyeler içinde özet ve görev çıkarın.
            </p>
          </div>
          <button className="btn btn-primary" onClick={() => setShowCreateModal(true)}>
            <Plus size={18} /> Yeni Toplantı Ekle
          </button>
        </div>

        {/* Meetings Grid */}
        <div className={styles.meetingsGrid}>
          {meetingsList.map((meeting, i) => (
            <div
              key={meeting.id}
              className={`${styles.meetingCard} animate-slide-up delay-${i + 1}`}
              onClick={() => setSelectedMeeting(meeting)}
            >
              <div className={styles.cardTop}>
                <span className={styles.teamTag}>{meeting.teamName}</span>
                <span className={styles.meetingDate}>
                  <Calendar size={12} /> {formatDate(meeting.date)}
                </span>
              </div>

              <h3 className={styles.meetingTitle}>{meeting.title}</h3>
              {meeting.description && (
                <p className={styles.meetingDesc}>{meeting.description}</p>
              )}

              {/* Status Badge */}
              <div className={styles.statusRow}>
                {meeting.summary ? (
                  <span className="badge badge-success">
                    <Sparkles size={10} /> AI Özeti Hazır
                  </span>
                ) : (
                  <span className="badge badge-neutral">Not Alındı</span>
                )}
              </div>

              {/* Footer */}
              <div className={styles.cardFooter}>
                <div className={styles.avatarStack}>
                  {meeting.participants.map(p => (
                    <div
                      key={p.id}
                      className={styles.avatar}
                      style={{ background: p.color }}
                      title={p.name}
                    >
                      {p.initials}
                    </div>
                  ))}
                </div>
                <span className={styles.viewDetailLink}>
                  Detaylar <ArrowRight size={14} />
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Meeting Detail Slide Panel */}
      {selectedMeeting && (
        <div className={styles.overlay} onClick={() => setSelectedMeeting(null)}>
          <div className={styles.panel} onClick={e => e.stopPropagation()}>
            <div className={styles.panelHeader}>
              <div>
                <span className={styles.panelTeam}>{selectedMeeting.teamName}</span>
                <h2>{selectedMeeting.title}</h2>
              </div>
              <button className={styles.closeBtn} onClick={() => setSelectedMeeting(null)}>
                <X size={20} />
              </button>
            </div>

            <div className={styles.panelBody}>
              {/* Meta */}
              <div className={styles.metaBox}>
                <div className={styles.metaItem}>
                  <Calendar size={14} className="text-tertiary" />
                  <span>{new Date(selectedMeeting.date).toLocaleString('tr-TR')}</span>
                </div>
                <div className={styles.metaItem}>
                  <Users size={14} className="text-tertiary" />
                  <span>{selectedMeeting.participants.length} Katılımcı</span>
                </div>
              </div>

              {/* Participants */}
              <div className={styles.section}>
                <h4>Katılımcılar</h4>
                <div className={styles.participantList}>
                  {selectedMeeting.participants.map(p => (
                    <div key={p.id} className={styles.participantPill}>
                      <div className={styles.pillAvatar} style={{ background: p.color }}>
                        {p.initials}
                      </div>
                      <span>{p.name}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Written Notes */}
              <div className={styles.section}>
                <div className={styles.sectionTitleRow}>
                  <h4>Toplantı Notları</h4>
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={() => handleSummarizeAI(selectedMeeting)}
                    disabled={isSummarizing || !selectedMeeting.notes}
                  >
                    {isSummarizing ? (
                      <span className={styles.spinner} />
                    ) : (
                      <>
                        <Sparkles size={14} /> AI ile Özetle & Görev Çıkar
                      </>
                    )}
                  </button>
                </div>
                <div className={styles.notesBox}>
                  {selectedMeeting.notes ? (
                    <pre className={styles.notesText}>{selectedMeeting.notes}</pre>
                  ) : (
                    <p className="text-tertiary text-sm">Henüz not eklenmedi.</p>
                  )}
                </div>
              </div>

              {/* AI Summary Section (If Generated) */}
              {selectedMeeting.summary && (
                <div className={`${styles.section} ${styles.aiBox}`}>
                  <div className={styles.aiBoxHeader}>
                    <Sparkles size={16} className={styles.aiIcon} />
                    <h4>AI Toplantı Özeti</h4>
                  </div>
                  <p className={styles.summaryText}>{selectedMeeting.summary}</p>
                </div>
              )}

              {/* AI Decisions */}
              {selectedMeeting.decisions && (
                <div className={styles.section}>
                  <h4>🎯 Alınan Kararlar</h4>
                  <pre className={styles.decisionsText}>{selectedMeeting.decisions}</pre>
                </div>
              )}

              {/* AI Suggested Tasks */}
              {selectedMeeting.suggestedTasks && selectedMeeting.suggestedTasks.length > 0 && (
                <div className={styles.section}>
                  <h4>📋 Önerilen Aksiyon Maddeleri</h4>
                  <div className={styles.taskList}>
                    {selectedMeeting.suggestedTasks.map(task => (
                      <div key={task.id} className={styles.taskRow}>
                        <div className={styles.taskRowLeft}>
                          <ListTodo size={16} className={styles.taskIcon} />
                          <div>
                            <span className={styles.taskRowTitle}>{task.title}</span>
                            {task.assigneeName && (
                              <span className={styles.taskAssignee}>Atanan: {task.assigneeName}</span>
                            )}
                          </div>
                        </div>
                        {task.isCreated ? (
                          <span className="badge badge-success">
                            <CheckCircle2 size={12} /> Kart Yapıldı
                          </span>
                        ) : (
                          <button
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleConvertToTask(task.id)}
                          >
                            + Görev Yap
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create Meeting Modal */}
      {showCreateModal && (
        <div className="modal-overlay" onClick={() => setShowCreateModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Yeni Toplantı Ekle</h3>
              <button className="modal-close" onClick={() => setShowCreateModal(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateMeeting}>
              <div className="modal-body">
                <div className="input-group">
                  <label className="input-label">Toplantı Başlığı</label>
                  <input
                    type="text"
                    className="input"
                    placeholder="Örn: Haftalık Sprint Değerlendirmesi"
                    value={newTitle}
                    onChange={e => setNewTitle(e.target.value)}
                    required
                  />
                </div>

                <div className="input-group">
                  <label className="input-label">Ekip</label>
                  <select
                    className="select"
                    value={selectedTeamId}
                    onChange={e => setSelectedTeamId(e.target.value)}
                  >
                    {teams.map(t => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                </div>

                <div className="input-group">
                  <label className="input-label">Katılımcılar</label>
                  <div className={styles.participantSelector}>
                    {users.map(u => {
                      const isSelected = selectedParticipantIds.includes(u.id);
                      return (
                        <button
                          type="button"
                          key={u.id}
                          className={`${styles.userPillBtn} ${isSelected ? styles.userPillSelected : ''}`}
                          onClick={() => toggleParticipant(u.id)}
                        >
                          <div className={styles.pillAvatar} style={{ background: u.color }}>
                            {u.initials}
                          </div>
                          <span>{u.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="input-group">
                  <label className="input-label">Açıklama / Gündem</label>
                  <input
                    type="text"
                    className="input"
                    placeholder="Kısa gündem veya hedef..."
                    value={newDesc}
                    onChange={e => setNewDesc(e.target.value)}
                  />
                </div>

                <div className="input-group">
                  <label className="input-label">Toplantı Notları</label>
                  <textarea
                    className="input textarea"
                    placeholder="Toplantıda konuşulan konuları ve alınan notları buraya yazın..."
                    rows={5}
                    value={newNotes}
                    onChange={e => setNewNotes(e.target.value)}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowCreateModal(false)}>İptal</button>
                <button type="submit" className="btn btn-primary">Toplantıyı Kaydet</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
