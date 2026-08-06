import { useState, useEffect } from 'react';
import { X, Clock, User, Calendar, Tag, MessageSquare, Paperclip, Check } from 'lucide-react';
import styles from './kanban.module.css';

export default function TaskDetailPanel({
  task,
  onClose,
  onUpdate,
  onDelete,
  teamMembers,
  projectTeams,
  currentUser,
}: {
  task: any;
  onClose: () => void;
  onUpdate: () => void;
  onDelete: (id: string) => void;
  teamMembers: any[];
  projectTeams: any[];
  currentUser: any;
}) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [title, setTitle] = useState(task.title);
  
  const [isEditingDesc, setIsEditingDesc] = useState(false);
  const [description, setDescription] = useState(task.description || '');

  useEffect(() => {
    setTitle(task.title);
    setDescription(task.description || '');
  }, [task.title, task.description]);
  
  const [newComment, setNewComment] = useState('');
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  
  const [isAssigning, setIsAssigning] = useState(false);
  const [isCreatingLabel, setIsCreatingLabel] = useState(false);
  const [newLabelName, setNewLabelName] = useState('');

  // Allow assignment if user is task creator, or has an active role (admin, manager, member)
  const currentUserRole = teamMembers.find(m => m.user.id === currentUser.id)?.role?.name || '';
  const isCreator = task.created_by === currentUser.id;
  const isAdmin = isCreator || /admin|yönetici|üye|member|manager/i.test(currentUserRole);

  // Labels & Attachments state
  const [labels, setLabels] = useState<any[]>([]);
  const [attachments, setAttachments] = useState<any[]>([]);

  useEffect(() => {
    // Fetch labels for the project
    fetch(`/api/projects/${task.project_id}/labels`)
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) setLabels(data);
      })
      .catch(e => console.error(e));

    // Fetch attachments for this task
    fetch(`/api/attachments?entity_type=task&entity_id=${task.id}`)
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) setAttachments(data);
      })
      .catch(e => console.error(e));
  }, [task.project_id, task.id]);

  const handleAddLabelToTask = async (labelId: string) => {
    try {
      await fetch(`/api/tasks/${task.id}/labels`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ label_id: labelId })
      });
      onUpdate(); // refresh task
    } catch (e) {
      console.error(e);
    }
  };

  const handleCreateLabel = async () => {
    if (!newLabelName.trim()) return;
    try {
      const res = await fetch(`/api/projects/${task.project_id}/labels`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newLabelName, color: '#3b82f6' })
      });
      if (res.ok) {
        const lbl = await res.json();
        setLabels([...labels, lbl]);
        await handleAddLabelToTask(lbl.id.toString());
        setNewLabelName('');
        setIsCreatingLabel(false);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleUploadAttachment = async () => {
    // Dummy upload
    const dummyUrl = `https://mock.url/file_${Date.now()}.pdf`;
    try {
      const res = await fetch(`/api/attachments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entity_type: 'task',
          entity_id: task.id,
          file_url: dummyUrl,
          uploaded_by: currentUser.id
        })
      });
      if (res.ok) {
        const newAtt = await res.json();
        setAttachments([newAtt, ...attachments]);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const getPriorityLabel = (p: string) => {
    switch (p) {
      case 'urgent': return 'Acil';
      case 'high': return 'Yüksek';
      case 'medium': return 'Orta';
      case 'low': return 'Düşük';
      default: return p;
    }
  };

  const handlePatch = async (field: string, value: any) => {
    try {
      await fetch(`/api/tasks/${task.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [field]: value, current_user_id: currentUser.id })
      });
      onUpdate();
    } catch (e) {
      console.error('Update error', e);
    }
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    await onDelete(task.id);
    setIsDeleting(false);
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    setIsSubmittingComment(true);
    try {
      await fetch(`/api/tasks/${task.id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: currentUser.id,
          content: newComment,
        })
      });
      setNewComment('');
      onUpdate();
    } catch (e) {
      console.error(e);
    } finally {
      setIsSubmittingComment(false);
    }
  };

  return (
    <div className={styles.detailOverlay} onClick={onClose}>
      <div className={styles.detailPanel} onClick={e => e.stopPropagation()}>
        <div className={styles.detailHeader}>
          <div style={{ flex: 1, paddingRight: 16 }}>
            <span className={styles.detailTaskKey}>{task.taskKey}</span>
            {isEditingTitle ? (
              <input
                autoFocus
                type="text"
                className="input"
                value={title}
                onChange={e => setTitle(e.target.value)}
                onBlur={() => {
                  setIsEditingTitle(false);
                  if (title !== task.title) handlePatch('title', title);
                }}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    setIsEditingTitle(false);
                    if (title !== task.title) handlePatch('title', title);
                  }
                }}
              />
            ) : (
              <h2 className={styles.detailTitle} onClick={() => setIsEditingTitle(true)}>
                {task.title}
              </h2>
            )}
          </div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <button className="btn btn-secondary btn-sm" onClick={handleDelete} disabled={isDeleting}>
              Sil
            </button>
            <button className={styles.detailClose} onClick={onClose}>
              <X size={20} />
            </button>
          </div>
        </div>

        <div className={styles.detailBody}>
          <div className={styles.detailMeta}>
            <div className={styles.metaItem}>
              <span className={styles.metaLabel}><Clock size={14} /> Durum</span>
              <select
                className="select select-sm"
                value={task.status}
                onChange={e => handlePatch('status', e.target.value)}
              >
                <option value="todo">Yapılacak</option>
                <option value="in_progress">Devam Ediyor</option>
                <option value="review">İnceleme</option>
                <option value="done">Tamamlandı</option>
              </select>
            </div>
            
            <div className={styles.metaItem}>
              <span className={styles.metaLabel}><Tag size={14} /> Öncelik</span>
              <select
                className="select select-sm"
                value={task.priority}
                onChange={e => handlePatch('priority', e.target.value)}
              >
                <option value="low">Düşük</option>
                <option value="medium">Orta</option>
                <option value="high">Yüksek</option>
                <option value="urgent">Acil</option>
              </select>
            </div>

            <div className={styles.metaItem} style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '8px' }}>
              <span className={styles.metaLabel}><User size={14} /> Atananlar (Kişi/Ekip)</span>
              
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                {task.assignees?.map((a: any) => (
                  <span 
                    key={a.id || a.user?.id}
                    className="badge" 
                    style={{ background: 'var(--primary)', color: 'white', display: 'flex', alignItems: 'center', gap: '4px', padding: '4px 8px' }}
                  >
                    👤 {a.name || a.user?.name}
                    {isAdmin && (
                      <X size={12} style={{cursor:'pointer'}} onClick={() => {
                        const current = task.assignees.map((x:any)=>x.id || x.user?.id);
                        handlePatch('assignees', current.filter((id:number)=>id !== (a.id || a.user?.id)));
                      }} />
                    )}
                  </span>
                ))}
                {task.assigned_teams?.map((at: any) => (
                  <span 
                    key={`team-${at.id || at.team?.id}`}
                    className="badge" 
                    style={{ background: '#f59e0b', color: 'white', display: 'flex', alignItems: 'center', gap: '4px', padding: '4px 8px' }}
                  >
                    👥 {at.name || at.team?.name}
                    {isAdmin && (
                      <X size={12} style={{cursor:'pointer'}} onClick={() => {
                        const current = task.assigned_teams.map((x:any)=>x.id || x.team?.id);
                        handlePatch('assigned_teams', current.filter((id:number)=>id !== (at.id || at.team?.id)));
                      }} />
                    )}
                  </span>
                ))}
                {(!task.assignees?.length && !task.assigned_teams?.length) && (
                  <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Atanmamış</span>
                )}
              </div>

              {isAdmin && !isAssigning && (
                <button className="btn btn-secondary btn-sm" onClick={() => setIsAssigning(true)}>
                  + Atama Ekle
                </button>
              )}

              {isAdmin && isAssigning && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <select
                    className="select select-sm"
                    value=""
                    onChange={e => {
                      if (e.target.value) {
                        const id = Number(e.target.value);
                        const current = task.assignees?.map((x:any)=>x.id || x.user?.id) || [];
                        if (!current.includes(id)) handlePatch('assignees', [...current, id]);
                      }
                      setIsAssigning(false);
                    }}
                  >
                    <option value="" disabled>Kişi Ekle...</option>
                    {teamMembers.filter(m => m.role && m.role.id < 4).map((m: any) => (
                      <option key={`user-${m.user.id}`} value={m.user.id}>{m.user.name}</option>
                    ))}
                  </select>
                  <select
                    className="select select-sm"
                    value=""
                    onChange={e => {
                      if (e.target.value) {
                        const id = Number(e.target.value);
                        const current = task.assigned_teams?.map((x:any)=>x.id || x.team?.id) || [];
                        if (!current.includes(id)) handlePatch('assigned_teams', [...current, id]);
                      }
                      setIsAssigning(false);
                    }}
                  >
                    <option value="" disabled>Ekip Ekle...</option>
                    {projectTeams?.map((t: any) => (
                      <option key={`team-${t.id}`} value={t.id}>{t.name} ({t.role === 'owner' ? 'Ana Ekip' : 'Misafir'})</option>
                    ))}
                  </select>
                  <button className="btn btn-secondary btn-sm" onClick={() => setIsAssigning(false)} style={{marginTop:'4px'}}>İptal</button>
                </div>
              )}
            </div>

            <div className={styles.metaItem}>
              <span className={styles.metaLabel}><Calendar size={14} /> Son Tarih</span>
              <input
                type="datetime-local"
                max="9999-12-31"
                className="input"
                style={{ padding: '4px 8px', fontSize: '13px' }}
                value={task.dueDate ? new Date(new Date(task.dueDate).getTime() - new Date(task.dueDate).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : ''}
                onChange={e => handlePatch('due_date', e.target.value)}
              />
            </div>
          </div>

          <div className={styles.detailSection}>
            <h4>Açıklama</h4>
            {isEditingDesc ? (
              <textarea
                autoFocus
                className="input textarea"
                value={description}
                onChange={e => setDescription(e.target.value)}
                onBlur={() => {
                  setIsEditingDesc(false);
                  if (description !== task.description) handlePatch('description', description);
                }}
              />
            ) : (
              <div 
                className={styles.detailDesc} 
                onClick={() => setIsEditingDesc(true)}
                style={{ cursor: 'pointer', minHeight: '60px', background: 'var(--surface)', padding: '12px', borderRadius: '8px' }}
              >
                {task.description || <span style={{ color: 'var(--text-muted)' }}>Açıklama eklemek için tıklayın...</span>}
              </div>
            )}
          </div>

          <div className={styles.detailSection} style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '16px' }}>

            <div>
              <h4><Paperclip size={16} style={{ display: 'inline', verticalAlign: 'text-bottom', marginRight: '8px' }} />Ekler</h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginBottom: '8px' }}>
                {attachments.map(att => (
                  <a key={att.id} href="#" onClick={e => e.preventDefault()} style={{ fontSize: '13px', color: 'var(--primary)' }}>
                    📄 {att.file_url.split('/').pop()}
                  </a>
                ))}
              </div>
              <button className="btn btn-secondary btn-sm" onClick={handleUploadAttachment}>
                Dosya Yükle
              </button>
            </div>
          </div>

          <div className={styles.detailSection}>
            <h4><MessageSquare size={16} style={{ display: 'inline', verticalAlign: 'text-bottom', marginRight: '8px' }} />Yorumlar</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '16px' }}>
              {task.comments?.length > 0 ? task.comments.map((comment: any) => (
                <div key={comment.id} style={{ background: 'var(--surface)', padding: '12px', borderRadius: '8px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                    <strong style={{ fontSize: '13px' }}>{comment.user.name}</strong>
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{new Date(comment.created_at).toLocaleString('tr-TR')}</span>
                  </div>
                  <p style={{ fontSize: '14px', margin: 0 }}>{comment.content}</p>
                </div>
              )) : (
                <div style={{ color: 'var(--text-muted)', fontSize: '14px' }}>Henüz yorum yapılmamış.</div>
              )}
            </div>
            <form onSubmit={handleAddComment} style={{ display: 'flex', gap: '8px' }}>
              <input
                type="text"
                className="input"
                placeholder="Yorum yaz..."
                value={newComment}
                onChange={e => setNewComment(e.target.value)}
              />
              <button type="submit" className="btn btn-primary" disabled={isSubmittingComment || !newComment.trim()}>Gönder</button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
