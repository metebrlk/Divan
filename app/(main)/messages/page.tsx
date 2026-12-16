'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { ArrowLeft, MessageSquare, Plus, Send, Trash2 } from 'lucide-react';
import TopBar from '@/app/components/layout/TopBar/TopBar';
import Modal from '@/app/components/ui/Modal';
import Avatar from '@/app/components/ui/Avatar';
import { useConfirm } from '@/app/components/ui/ConfirmDialog';
import { api, errorMessage } from '@/app/lib/client/api';
import { useCurrentUser } from '@/app/lib/client/user';
import { formatDate, formatMessageTime, formatTime } from '@/app/lib/client/format';
import type { TeamListItem, UserSummary } from '@/app/lib/client/types';
import styles from './messages.module.css';

interface Message {
  id: number;
  conversation_id: number;
  sender_id: number;
  content: string;
  sent_at: string;
  sender: UserSummary;
}

interface Conversation {
  id: number;
  is_group: boolean;
  participants: { user: UserSummary }[];
  messages: Message[];
  unread_count: number;
  last_activity: string;
}

const MESSAGE_POLL_MS = 4000;
const LIST_POLL_MS = 15000;

/** Sekme görünürken belirli aralıklarla çalışan zamanlayıcı. */
function useVisibleInterval(callback: () => void, ms: number, enabled = true) {
  const saved = useRef(callback);
  useEffect(() => {
    saved.current = callback;
  });
  useEffect(() => {
    if (!enabled) return;
    const id = setInterval(() => document.visibilityState === 'visible' && saved.current(), ms);
    const onVisible = () => document.visibilityState === 'visible' && saved.current();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [ms, enabled]);
}

function MessagesView() {
  const { user } = useCurrentUser();
  const router = useRouter();
  const searchParams = useSearchParams();
  const activeId = Number(searchParams.get('c')) || null;
  const startWith = Number(searchParams.get('userId')) || null;

  const [conversations, setConversations] = useState<Conversation[] | null>(() => api.peek<Conversation[]>('/api/conversations') ?? null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [picking, setPicking] = useState(false);
  const [confirm, confirmDialog] = useConfirm();
  const bottomRef = useRef<HTMLDivElement>(null);

  const loadConversations = useCallback(async () => {
    try {
      setConversations(await api.get<Conversation[]>('/api/conversations'));
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }, []);

  const select = useCallback((id: number | null) => router.replace(id ? `/messages?c=${id}` : '/messages', { scroll: false }), [router]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  // Profil sayfasından gelen ?userId= → konuşmayı bul ya da başlat
  useEffect(() => {
    if (!startWith) return;
    api
      .post<{ id: number }>('/api/conversations', { targetUserId: startWith })
      .then(async (c) => {
        await loadConversations();
        select(c.id);
      })
      .catch((err) => {
        toast.error(errorMessage(err));
        select(null);
      });
  }, [startWith, loadConversations, select]);

  // Konuşma değişince mesajları baştan yükle
  useEffect(() => {
    setMessages([]);
    if (!activeId) return;
    api
      .get<Message[]>(`/api/conversations/${activeId}/messages`)
      .then((list) => {
        setMessages(list);
        setConversations((prev) => prev?.map((c) => (c.id === activeId ? { ...c, unread_count: 0 } : c)) ?? prev);
      })
      .catch((err) => {
        toast.error(errorMessage(err));
        select(null);
      });
  }, [activeId, select]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' });
  }, [messages.length]);

  const lastId = messages[messages.length - 1]?.id;
  useVisibleInterval(
    async () => {
      if (!activeId) return;
      try {
        const fresh = await api.get<Message[]>(`/api/conversations/${activeId}/messages${lastId ? `?after=${lastId}` : ''}`);
        if (fresh.length > 0) setMessages((prev) => [...prev, ...fresh.filter((m) => !prev.some((p) => p.id === m.id))]);
      } catch {
        /* geçici ağ hatası: bir sonraki turda tekrar denenir */
      }
    },
    MESSAGE_POLL_MS,
    !!activeId,
  );
  useVisibleInterval(loadConversations, LIST_POLL_MS);

  const active = conversations?.find((c) => c.id === activeId) ?? null;
  const other = (c: Conversation) => c.participants.find((p) => p.user.id !== user?.id)?.user ?? c.participants[0]?.user;

  const send = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const content = draft.trim();
    if (!content || !activeId) return;
    setSending(true);
    try {
      const msg = await api.post<Message>(`/api/conversations/${activeId}/messages`, { content });
      setMessages((prev) => [...prev, msg]);
      setDraft('');
      setConversations((prev) =>
        prev
          ? [{ ...prev.find((c) => c.id === activeId)!, messages: [msg], last_activity: msg.sent_at }, ...prev.filter((c) => c.id !== activeId)]
          : prev,
      );
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSending(false);
    }
  };

  const clear = async () => {
    if (!active) return;
    const ok = await confirm({
      title: 'Sohbeti sil',
      message: 'Mesajlar yalnızca sizin tarafınızda silinir; karşı taraf görmeye devam eder.',
      confirmText: 'Sil',
    });
    if (!ok) return;
    try {
      await api.delete(`/api/conversations/${active.id}`);
      setConversations((prev) => prev?.filter((c) => c.id !== active.id) ?? prev);
      select(null);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const grouped = useMemo(() => {
    const out: { day: string; items: Message[] }[] = [];
    for (const m of messages) {
      const day = formatDate(m.sent_at);
      if (out[out.length - 1]?.day !== day) out.push({ day, items: [] });
      out[out.length - 1].items.push(m);
    }
    return out;
  }, [messages]);

  return (
    <>
      <TopBar title="Mesajlar" />
      <div className={`${styles.layout} ${activeId ? styles.hasChat : ''}`}>
        <aside className={styles.sidebar}>
          <div className={styles.sidebarHeader}>
            <h3>Sohbetler</h3>
            <button className="btn btn-secondary btn-sm" onClick={() => setPicking(true)}>
              <Plus size={14} /> Yeni
            </button>
          </div>
          <div className={styles.conversations}>
            {conversations === null && <div className={styles.placeholder}>Yükleniyor…</div>}
            {conversations?.length === 0 && (
              <div className={styles.placeholder}>Henüz sohbet yok. Ekip arkadaşlarınızdan birine yazın.</div>
            )}
            {conversations?.map((c) => {
              const person = other(c);
              const last = c.messages[0];
              return (
                <button
                  key={c.id}
                  className={`${styles.conversation} ${c.id === activeId ? styles.conversationActive : ''}`}
                  onClick={() => select(c.id)}
                >
                  <Avatar user={person} size={38} />
                  <div className={styles.conversationMain}>
                    <div className={styles.conversationTop}>
                      {person?.name ?? 'Sohbet'}
                      <span>{formatMessageTime(c.last_activity)}</span>
                    </div>
                    <div className={styles.preview}>
                      {last ? `${last.sender_id === user?.id ? 'Siz: ' : ''}${last.content}` : 'Henüz mesaj yok'}
                    </div>
                  </div>
                  {c.unread_count > 0 && c.id !== activeId && <span className={styles.unread}>{c.unread_count}</span>}
                </button>
              );
            })}
          </div>
        </aside>

        <section className={styles.chat}>
          {active ? (
            <>
              <div className={styles.chatHeader}>
                <button className={`btn btn-ghost btn-sm ${styles.back}`} onClick={() => select(null)} aria-label="Sohbetlere dön">
                  <ArrowLeft size={18} />
                </button>
                <Avatar user={other(active)} size={34} />
                <strong>{other(active)?.name}</strong>
                <button className="btn btn-ghost btn-sm" onClick={clear} aria-label="Sohbeti sil">
                  <Trash2 size={16} />
                </button>
              </div>
              <div className={styles.messages}>
                {grouped.map((g) => (
                  <div key={g.day} style={{ display: 'contents' }}>
                    <div className={styles.day}>{g.day}</div>
                    {g.items.map((m) => (
                      <div key={m.id} className={`${styles.bubble} ${m.sender_id === user?.id ? styles.mine : ''}`}>
                        {m.content}
                        <span className={styles.time}>{formatTime(m.sent_at)}</span>
                      </div>
                    ))}
                  </div>
                ))}
                {messages.length === 0 && <div className={styles.placeholder}>İlk mesajı siz yazın.</div>}
                <div ref={bottomRef} />
              </div>
              <form className={styles.composer} onSubmit={send}>
                <textarea
                  className="input"
                  rows={1}
                  placeholder="Mesaj yazın…"
                  maxLength={4000}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      send();
                    }
                  }}
                />
                <button className="btn btn-primary" disabled={sending || !draft.trim()} aria-label="Gönder">
                  <Send size={16} />
                </button>
              </form>
            </>
          ) : (
            <div className={styles.placeholder}>
              <MessageSquare size={36} />
              Bir sohbet seçin ya da yeni bir sohbet başlatın.
            </div>
          )}
        </section>
      </div>

      {picking && user && (
        <ContactPicker
          currentUserId={user.id}
          onPick={async (id) => {
            try {
              const c = await api.post<{ id: number }>('/api/conversations', { targetUserId: id });
              setPicking(false);
              await loadConversations();
              select(c.id);
            } catch (err) {
              toast.error(errorMessage(err));
            }
          }}
          onClose={() => setPicking(false)}
        />
      )}
      {confirmDialog}
    </>
  );
}

/** Ekip arkadaşları listesinden kişi seçimi: mesajlaşma yalnızca ortak ekibi olanlar arasında. */
function ContactPicker({ currentUserId, onPick, onClose }: { currentUserId: number; onPick: (id: number) => void; onClose: () => void }) {
  const [people, setPeople] = useState<(UserSummary & { teams: string[] })[] | null>(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    api
      .get<TeamListItem[]>('/api/teams')
      .then((teams) => {
        const map = new Map<number, UserSummary & { teams: string[] }>();
        for (const t of teams)
          for (const m of t.members) {
            if (m.user.id === currentUserId) continue;
            const entry = map.get(m.user.id) ?? { ...m.user, teams: [] };
            entry.teams.push(t.name);
            map.set(m.user.id, entry);
          }
        setPeople(Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, 'tr')));
      })
      .catch((err) => toast.error(errorMessage(err)));
  }, [currentUserId]);

  const q = query.trim().toLocaleLowerCase('tr');
  const shown = (people ?? []).filter((p) => !q || `${p.name} ${p.email ?? ''}`.toLocaleLowerCase('tr').includes(q));

  return (
    <Modal title="Yeni sohbet" onClose={onClose}>
      <input className="input" autoFocus placeholder="İsim ya da e-posta" value={query} onChange={(e) => setQuery(e.target.value)} style={{ marginBottom: 12 }} />
      <div className={styles.contacts}>
        {people === null && <p className="text-secondary text-sm">Yükleniyor…</p>}
        {people && shown.length === 0 && (
          <p className="text-secondary text-sm">{people.length === 0 ? 'Mesajlaşmak için önce bir ekibe katılın.' : 'Eşleşen kişi yok.'}</p>
        )}
        {shown.map((p) => (
          <button key={p.id} className={styles.conversation} onClick={() => onPick(p.id)}>
            <Avatar user={p} size={34} />
            <div className={styles.conversationMain}>
              <div className={styles.conversationTop}>{p.name}</div>
              <div className={styles.preview}>{p.teams.join(', ')}</div>
            </div>
          </button>
        ))}
      </div>
    </Modal>
  );
}

export default function MessagesPage() {
  return (
    <Suspense>
      <MessagesView />
    </Suspense>
  );
}
