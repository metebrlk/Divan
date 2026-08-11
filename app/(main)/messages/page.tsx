'use client';

import { useState, useEffect, useRef, Suspense } from 'react';
import { Send, MessageSquareOff, User as UserIcon, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import io, { Socket } from 'socket.io-client';
import styles from './messages.module.css';

function MessagesContent() {
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [conversations, setConversations] = useState<any[]>([]);
  const [activeConversation, setActiveConversation] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [searchEmail, setSearchEmail] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  
  const searchParams = useSearchParams();
  const autoOpenUserId = searchParams.get('userId');
  const [autoOpened, setAutoOpened] = useState(false);
  
  const socketRef = useRef<Socket | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // 1. Get currentUser from local storage
  useEffect(() => {
    const u = localStorage.getItem('currentUser');
    if (u) {
      setCurrentUser(JSON.parse(u));
    }
  }, []);

  // 2. Fetch users and conversations once currentUser is loaded
  useEffect(() => {
    if (!currentUser) return;

    fetchUsers();
    fetchConversations();

    // Initialize Socket.io
    const socket = io();
    socketRef.current = socket;

    socket.on('connect', () => {
      console.log('Connected to socket server');
      socket.emit('join_user', currentUser.id);
    });

    socket.on('new_message', (message) => {
      setMessages((prev) => {
        // Only append if it's not already there (prevent duplicates if we sent it)
        const exists = prev.find(m => m.id === message.id);
        if (exists) return prev;
        return [...prev, message];
      });
      // Scroll to bottom
      setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
      
      // We should also update the conversations list to show the latest message
      fetchConversations();
    });

    return () => {
      socket.disconnect();
    };
  }, [currentUser]);

  // Auto-open chat when coming from team page with ?userId=X
  useEffect(() => {
    if (!autoOpenUserId || !currentUser || autoOpened) return;
    const targetId = parseInt(autoOpenUserId);
    if (isNaN(targetId)) return;
    
    // Wait for conversations to load, then find or create the chat
    const timer = setTimeout(async () => {
      await handleStartChat(targetId);
      setAutoOpened(true);
    }, 500);
    return () => clearTimeout(timer);
  }, [autoOpenUserId, currentUser, conversations, autoOpened]);

  // VERCEL'E ÖZEL GEÇİCİ ÇÖZÜM (POLLING):
  // NOT: Bu projeyi Vercel'den kendi fiziksel sunucunuza (VPS/EC2 vb.) taşıdığınızda
  // aşağıdaki useEffect bloğunu (5 saniyede bir kontrol eden kısmı) SİLEBİLİRSİNİZ.
  // Normal sunucularda yukarıdaki Socket.io (WebSocket) yapısı kusursuz çalışacağı için
  // bu polling işlemine gerek kalmayacak ve sunucu yükü azalacaktır.
  useEffect(() => {
    if (!currentUser) return;
    const interval = setInterval(() => {
      fetchConversations();
      if (activeConversation) {
        fetchMessages(activeConversation.id);
      }
    }, 5000); // 5 saniyede bir kontrol et
    return () => clearInterval(interval);
  }, [currentUser, activeConversation]);

  // Join conversation room when activeConversation changes
  useEffect(() => {
    if (activeConversation && socketRef.current) {
      socketRef.current.emit('join_conversation', activeConversation.id);
      fetchMessages(activeConversation.id);
    }
  }, [activeConversation]);

  const fetchUsers = async () => {
    try {
      const res = await fetch(`/api/messages/contacts?userId=${currentUser?.id}`);
      const data = await res.json();
      if (Array.isArray(data)) {
        setUsers(data.filter((u: any) => u.id !== currentUser?.id));
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchConversations = async () => {
    try {
      const res = await fetch(`/api/conversations?userId=${currentUser?.id}`);
      const data = await res.json();
      setConversations(data);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchMessages = async (convId: number) => {
    try {
      const res = await fetch(`/api/conversations/${convId}/messages`);
      const data = await res.json();
      if (Array.isArray(data)) {
        setMessages(data);
      } else {
        console.error('Invalid messages response:', data);
        setMessages([]);
      }
      setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'auto' });
      }, 100);
    } catch (e) {
      console.error(e);
    }
  };

  const handleStartChat = async (targetUserId: number) => {
    try {
      const res = await fetch('/api/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentUserId: currentUser.id,
          targetUserId: targetUserId
        })
      });
      const conv = await res.json();
      
      // Update conversations list if new
      if (!conversations.find(c => c.id === conv.id)) {
        setConversations([conv, ...conversations]);
      }
      setActiveConversation(conv);
    } catch (e) {
      console.error(e);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim() || !activeConversation || !currentUser) return;

    const content = inputValue;
    setInputValue('');

    try {
      // Save to database
      const res = await fetch(`/api/conversations/${activeConversation.id}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          senderId: currentUser.id,
          content: content
        })
      });
      
      const newMessage = await res.json();

      // Emit via socket
      if (socketRef.current) {
        socketRef.current.emit('send_message', newMessage);
      }

      // Optimistically add to local state
      setMessages(prev => [...prev, newMessage]);
      setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
      
    } catch (e) {
      console.error(e);
    }
  };

  const getOtherParticipant = (conv: any) => {
    return conv.participants.find((p: any) => p.user_id !== currentUser?.id)?.user;
  };

  const handleSearchEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchEmail.trim() || !currentUser) return;
    setIsSearching(true);
    try {
      const res = await fetch(`/api/messages/contacts?userId=${currentUser.id}&email=${searchEmail}`);
      const data = await res.json();
      if (res.ok) {
        await fetchUsers();
        await fetchConversations();
        setSearchEmail('');
        
        // Find existing or new conversation and select it
        const convRes = await fetch(`/api/conversations?userId=${currentUser.id}`);
        const allConvs = await convRes.json();
        const found = allConvs.find((c: any) => c.id === data.conversationId);
        if (found) setActiveConversation(found);
      } else {
        alert(data.error || 'Kullanıcı bulunamadı.');
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsSearching(false);
    }
  };

  const handleDeleteConversation = async () => {
    if (!activeConversation) return;
    if (!confirm('Bu sohbeti tamamen silmek istediğinize emin misiniz?')) return;
    try {
      const res = await fetch(`/api/conversations/${activeConversation.id}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        setActiveConversation(null);
        setMessages([]);
        fetchConversations();
      } else {
        alert('Sohbet silinirken bir hata oluştu.');
      }
    } catch (e) {
      console.error(e);
    }
  };

  if (!currentUser) return null;

  return (
    <div className={styles.container}>
      {/* Sidebar: Users & Conversations */}
      <div className={styles.sidebar}>
        <div className={styles.sidebarHeader}>
          <h2>Mesajlar</h2>
          <form onSubmit={handleSearchEmail} style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
            <input 
              type="email" 
              placeholder="Mail adresini girin..." 
              className="input input-sm"
              style={{ flex: 1 }}
              value={searchEmail}
              onChange={e => setSearchEmail(e.target.value)}
              required
            />
            <button type="submit" className="btn btn-primary btn-sm" disabled={isSearching}>
              Bul
            </button>
          </form>
        </div>
        <div className={styles.userList}>
          {users.map(user => (
            <div 
              key={user.id} 
              className={`${styles.userItem} ${activeConversation && getOtherParticipant(activeConversation)?.id === user.id ? styles.active : ''}`}
              onClick={() => handleStartChat(user.id)}
            >
              <div className={styles.userAvatar}>
                {user.name.charAt(0)}
              </div>
              <div className={styles.userInfo}>
                <span className={styles.userName}>{user.name}</span>
                <span className={styles.userStatus}>
                  {conversations.find(c => getOtherParticipant(c)?.id === user.id)?.messages?.[0]?.content || "Yeni mesaj gönder"}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Chat Area */}
      <div className={styles.chatArea}>
        {activeConversation ? (
          <>
            <div className={styles.chatHeader}>
              <Link href={`/users/${getOtherParticipant(activeConversation)?.id}`} style={{ display: 'flex', alignItems: 'center', textDecoration: 'none', color: 'inherit' }}>
                <div className={styles.userAvatar} style={{ background: '#10b981', width: '36px', height: '36px', fontSize: '1rem', cursor: 'pointer' }}>
                  {getOtherParticipant(activeConversation)?.name.charAt(0)}
                </div>
                <div className={styles.chatTitle} style={{ cursor: 'pointer', transition: 'color 0.2s' }} onMouseOver={e => e.currentTarget.style.color = '#6366f1'} onMouseOut={e => e.currentTarget.style.color = 'inherit'}>
                  {getOtherParticipant(activeConversation)?.name}
                </div>
              </Link>
              <div style={{ marginLeft: 'auto' }}>
                <button 
                  onClick={handleDeleteConversation}
                  style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '8px', display: 'flex', alignItems: 'center', borderRadius: '8px' }}
                  title="Sohbeti Sil"
                  onMouseOver={e => e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.1)'}
                  onMouseOut={e => e.currentTarget.style.backgroundColor = 'transparent'}
                >
                  <Trash2 size={18} />
                </button>
              </div>
            </div>
            
            <div className={styles.messageList}>
              {messages.map(msg => {
                const isSentByMe = msg.sender_id === currentUser.id;
                return (
                  <div key={msg.id} className={`${styles.messageWrapper} ${isSentByMe ? styles.sent : styles.received}`}>
                    <div className={styles.messageBubble}>
                      {msg.content}
                    </div>
                    <div className={styles.messageTime}>
                      {(() => {
                        const date = new Date(msg.sent_at);
                        const today = new Date();
                        const isToday = date.getDate() === today.getDate() && date.getMonth() === today.getMonth() && date.getFullYear() === today.getFullYear();
                        return isToday 
                          ? date.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
                          : date.toLocaleString('tr-TR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
                      })()}
                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>

            <form className={styles.inputArea} onSubmit={handleSendMessage}>
              <input 
                type="text" 
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder="Mesajınızı yazın..." 
                className={styles.messageInput}
              />
              <button type="submit" className={styles.sendBtn} disabled={!inputValue.trim()}>
                <Send size={20} />
              </button>
            </form>
          </>
        ) : (
          <div className={styles.emptyState}>
            <MessageSquareOff size={64} className={styles.emptyIcon} />
            <h3>Sohbet Seçin</h3>
            <p>Mesajlaşmaya başlamak için sol taraftan bir kişi seçin.</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function MessagesPage() {
  return (
    <Suspense fallback={null}>
      <MessagesContent />
    </Suspense>
  );
}
