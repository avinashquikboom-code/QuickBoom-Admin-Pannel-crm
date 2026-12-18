'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import {
  ArrowLeft,
  CheckCheck,
  FileText,
  FolderKanban,
  Info,
  Loader2,
  MessageSquare,
  Paperclip,
  Search,
  Send,
  Users,
  X,
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { Avatar, Badge, EmptyState, LoadingState } from '@/components/developer/ui';
import {
  devApiGet,
  devApiPost,
  devApiUpload,
  extractList,
  getDevAuthContext,
} from '@/lib/api/developer-client';
import { cn } from '@/lib/utils';

function formatMsgTime(val) {
  if (!val) return '';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function memberName(m) {
  if (!m) return 'Developer';
  return [m.firstName, m.lastName].filter(Boolean).join(' ') || m.name || m.email || 'Developer';
}

export default function DeveloperChatPage() {
  const [me, setMe] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [members, setMembers] = useState([]);
  const [projects, setProjects] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [selectedConv, setSelectedConv] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingInit, setLoadingInit] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [msgError, setMsgError] = useState('');
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [draft, setDraft] = useState('');
  const [pendingAttachments, setPendingAttachments] = useState([]);
  const [search, setSearch] = useState('');
  const [showInfo, setShowInfo] = useState(false);
  const [onlineIds, setOnlineIds] = useState(() => new Set());
  const [typingByConv, setTypingByConv] = useState({});

  const socketRef = useRef(null);
  const selectedIdRef = useRef(null);
  const messagesContainerRef = useRef(null);
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const typingTimerRef = useRef(null);

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  const scrollToBottom = useCallback((instant = false) => {
    requestAnimationFrame(() => {
      const container = messagesContainerRef.current;
      if (!container) return;
      container.scrollTo({
        top: container.scrollHeight,
        behavior: instant ? 'auto' : 'smooth',
      });
    });
  }, []);

  const loadSidebar = useCallback(async () => {
    const [meRes, convRes, memRes, projRes] = await Promise.all([
      devApiGet('/dev-app/me').catch(() => null),
      devApiGet('/dev-app/chat/conversations').catch(() => ({ items: [] })),
      devApiGet('/dev-app/chat/team-members').catch(() => ({ items: [] })),
      devApiGet('/dev-app/chat/projects').catch(() => ({ items: [] })),
    ]);
    if (meRes) setMe(meRes);
    const convList = extractList(convRes, ['items', 'conversations', 'data']);
    const memList = extractList(memRes, ['items', 'members', 'data']);
    const projList = extractList(projRes, ['items', 'projects', 'data']);
    setConversations(convList);
    setMembers(memList);
    setProjects(projList);

    const initialOnline = new Set();
    for (const m of memList) {
      if (m.isOnline) initialOnline.add(Number(m.id));
    }
    setOnlineIds(initialOnline);
  }, []);

  useEffect(() => {
    loadSidebar()
      .catch((err) => toast.error(err?.message || 'Failed to load team chat'))
      .finally(() => setLoadingInit(false));
  }, [loadSidebar]);

  // Connect WebSocket once per authenticated session
  useEffect(() => {
    let mounted = true;
    let socket = null;

    getDevAuthContext()
      .then(({ wsBase, token }) => {
        if (!mounted || !token) return;
        socket = io(`${wsBase}/ws/dev-chat`, {
          path: '/ws/dev-chat',
          auth: { token },
          transports: ['websocket', 'polling'],
          reconnection: true,
        });
        socketRef.current = socket;

        socket.on('connect', () => {
          if (selectedIdRef.current) {
            socket.emit('conversation:join', { conversationId: selectedIdRef.current });
          }
        });

        socket.on('user:online', ({ employeeId }) => {
          if (!employeeId) return;
          setOnlineIds((prev) => {
            const next = new Set(prev);
            next.add(Number(employeeId));
            return next;
          });
        });

        socket.on('user:offline', ({ employeeId }) => {
          if (!employeeId) return;
          setOnlineIds((prev) => {
            const next = new Set(prev);
            next.delete(Number(employeeId));
            return next;
          });
        });

        socket.on('typing:start', ({ conversationId, employeeId, name }) => {
          if (!conversationId) return;
          setTypingByConv((prev) => ({
            ...prev,
            [conversationId]: { employeeId, name: name || 'Someone' },
          }));
        });

        socket.on('typing:stop', ({ conversationId }) => {
          if (!conversationId) return;
          setTypingByConv((prev) => {
            const next = { ...prev };
            delete next[conversationId];
            return next;
          });
        });

        socket.on('message:new', (msg) => {
          if (!msg?.conversationId) return;
          const convId = Number(msg.conversationId);
          setConversations((prev) => {
            const idx = prev.findIndex((c) => Number(c.id) === convId);
            if (idx === -1) return prev;
            const copy = [...prev];
            const isCurrent = Number(selectedIdRef.current) === convId;
            copy[idx] = {
              ...copy[idx],
              lastMessage: msg,
              unreadCount: isCurrent ? 0 : Number(copy[idx].unreadCount || 0) + 1,
            };
            const [item] = copy.splice(idx, 1);
            return [item, ...copy];
          });

          if (Number(selectedIdRef.current) === convId) {
            setMessages((prev) => {
              const exists = prev.some(
                (m) =>
                  (msg.id && Number(m.id) === Number(msg.id)) ||
                  (msg.clientMessageId && m.clientMessageId === msg.clientMessageId),
              );
              return exists ? prev : [...prev, msg];
            });
            scrollToBottom();
            devApiPost(`/dev-app/chat/conversations/${convId}/read`, {}).catch(() => {});
          }
        });

        socket.on('conversation:updated', () => {
          devApiGet('/dev-app/chat/conversations')
            .then((res) => setConversations(extractList(res, ['items', 'conversations', 'data'])))
            .catch(() => {});
        });
      })
      .catch(() => {});

    return () => {
      mounted = false;
      if (socket) {
        socket.removeAllListeners();
        socket.disconnect();
      }
      socketRef.current = null;
    };
  }, [scrollToBottom]);

  const openConversation = useCallback(
    async (convOrId) => {
      const id = typeof convOrId === 'object' ? Number(convOrId.id) : Number(convOrId);
      if (!id) return;
      setSelectedId(id);
      setMsgError('');
      setLoadingMsgs(true);
      setPendingAttachments([]);

      if (typeof convOrId === 'object') {
        setSelectedConv(convOrId);
      }
      socketRef.current?.emit('conversation:join', { conversationId: id });

      try {
        const [detailRes, msgsRes] = await Promise.all([
          devApiGet(`/dev-app/chat/conversations/${id}`).catch(() => null),
          devApiGet(`/dev-app/chat/conversations/${id}/messages?limit=50`),
        ]);
        if (detailRes) setSelectedConv(detailRes);
        const list = extractList(msgsRes, ['items', 'messages', 'data']);
        // Backend returns newest-first or oldest-first; ensure chronological ascending
        const sorted = list.slice().sort((a, b) => new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime());
        setMessages(sorted);
        scrollToBottom();
        await devApiPost(`/dev-app/chat/conversations/${id}/read`, {}).catch(() => {});
        setConversations((prev) =>
          prev.map((c) => (Number(c.id) === id ? { ...c, unreadCount: 0 } : c)),
        );
      } catch (err) {
        setMsgError(err?.message || 'Unable to load conversation messages.');
      } finally {
        setLoadingMsgs(false);
      }
    },
    [scrollToBottom],
  );

  const handleOpenDirect = async (member) => {
    try {
      const conv = await devApiPost('/dev-app/chat/conversations/direct', {
        targetEmployeeId: Number(member.id),
      });
      const convId = conv?.id || conv?.conversation?.id;
      if (convId) {
        await loadSidebar();
        await openConversation(conv?.conversation || conv);
      }
    } catch (err) {
      toast.error(err?.message || 'Unable to open direct conversation');
    }
  };

  const handleOpenProjectGroup = async (project) => {
    try {
      const conv = await devApiPost(`/dev-app/chat/conversations/project/${project.id}`, {});
      const target = conv?.conversation || conv;
      if (target?.id) {
        await loadSidebar();
        await openConversation(target);
      }
    } catch (err) {
      toast.error(err?.message || 'Unable to open project group chat');
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !selectedId) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const uploaded = await devApiUpload(`/dev-app/chat/conversations/${selectedId}/attachments`, fd);
      setPendingAttachments((prev) => [
        ...prev,
        {
          fileName: uploaded.fileName || file.name,
          originalFileName: uploaded.originalFileName || file.name,
          storedFileName: uploaded.storedFileName || uploaded.fileName || file.name,
          fileType: uploaded.fileType || file.type || 'application/octet-stream',
          fileExtension: uploaded.fileExtension || null,
          fileSize: Number(uploaded.fileSize || file.size || 0),
          storageKey: uploaded.storageKey || uploaded.key || uploaded.url,
          attachmentType: uploaded.attachmentType || 'DOCUMENT',
        },
      ]);
      toast.success(`Attached ${file.name}`);
    } catch (err) {
      toast.error(err?.message || 'Failed to upload attachment');
    } finally {
      setUploading(false);
    }
  };

  const handleSend = async (e) => {
    e?.preventDefault?.();
    if (!selectedId || sending) return;
    const content = draft.trim();
    if (!content && pendingAttachments.length === 0) return;

    const clientMessageId = `web-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setSending(true);
    try {
      const sent = await devApiPost(`/dev-app/chat/conversations/${selectedId}/messages`, {
        clientMessageId,
        content: content || (pendingAttachments.length > 0 ? 'Sent an attachment' : ''),
        messageType: pendingAttachments.length > 0 && !content ? 'FILE' : 'TEXT',
        ...(pendingAttachments.length > 0 ? { attachments: pendingAttachments } : {}),
      });
      setDraft('');
      setPendingAttachments([]);
      socketRef.current?.emit('typing:stop', { conversationId: selectedId });
      if (sent?.id) {
        setMessages((prev) => {
          const exists = prev.some(
            (m) => Number(m.id) === Number(sent.id) || (sent.clientMessageId && m.clientMessageId === sent.clientMessageId),
          );
          return exists ? prev : [...prev, sent];
        });
        scrollToBottom();
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to send message');
    } finally {
      setSending(false);
    }
  };

  const handleDraftChange = (val) => {
    setDraft(val);
    if (!selectedId || !socketRef.current) return;
    socketRef.current.emit('typing:start', { conversationId: selectedId });
    clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      socketRef.current?.emit('typing:stop', { conversationId: selectedId });
    }, 1500);
  };

  const filteredConversations = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((c) => {
      const title = String(c.title || c.otherParticipant?.name || c.project?.name || '').toLowerCase();
      const preview = String(c.lastMessage?.content || '').toLowerCase();
      return title.includes(q) || preview.includes(q);
    });
  }, [conversations, search]);

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter((m) => {
      if (me?.id && Number(m.id) === Number(me.id)) return false;
      if (!q) return true;
      return memberName(m).toLowerCase().includes(q);
    });
  }, [members, me, search]);

  if (loadingInit) return <LoadingState label="Loading Team Chat…" />;

  const activeTitle =
    selectedConv?.title ||
    selectedConv?.project?.name ||
    selectedConv?.otherParticipant?.name ||
    (selectedId ? `Conversation #${selectedId}` : '');
  const activeTyping = selectedId ? typingByConv[selectedId] : null;
  const activeMembers = selectedConv?.members || selectedConv?.participants || [];

  return (
    <div className="relative mx-auto flex h-full min-h-0 w-full max-w-7xl flex-1 overflow-hidden bg-white sm:rounded-xl sm:border sm:border-slate-200 sm:shadow-xs">
      {/* Left Sidebar: Conversations, Project Groups, Team Members */}
      <aside
        className={cn(
          'flex min-h-0 w-full flex-col border-r border-slate-200 bg-white md:w-72 lg:w-80 md:shrink-0',
          selectedId ? 'hidden md:flex' : 'flex',
        )}
      >
        <div className="border-b border-slate-200 p-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Team Chat</h2>
            <Badge tone="emerald">{conversations.length}</Badge>
          </div>
          <div className="relative mt-2.5">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search chats or teammates…"
              className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs text-slate-800 outline-none focus:border-emerald-500 focus:bg-white"
            />
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain divide-y divide-slate-100">
          {/* Active Conversations */}
          <div>
            <div className="px-3.5 py-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Conversations
            </div>
            {filteredConversations.length === 0 ? (
              <p className="px-3.5 pb-3 text-xs text-slate-400">No conversations match your search.</p>
            ) : (
              filteredConversations.map((c) => {
                const title = c.title || c.project?.name || c.otherParticipant?.name || `Chat #${c.id}`;
                const isSelected = Number(selectedId) === Number(c.id);
                const otherEmpId = c.otherParticipant?.id || c.otherParticipant?.employeeId;
                const isOnline = otherEmpId ? onlineIds.has(Number(otherEmpId)) : false;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => openConversation(c)}
                    className={cn(
                      'flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition',
                      isSelected ? 'bg-emerald-50/90' : 'hover:bg-slate-50',
                    )}
                  >
                    <div className="relative shrink-0">
                      <Avatar name={title} size="sm" />
                      {isOnline && (
                        <span className="absolute right-0 bottom-0 size-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className={cn('truncate text-xs font-semibold', isSelected ? 'text-emerald-900' : 'text-slate-900')}>
                          {title}
                        </span>
                        <span className="shrink-0 text-[10px] text-slate-400">
                          {formatMsgTime(c.lastMessage?.createdAt || c.updatedAt)}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <span className="truncate text-[11px] text-slate-500">
                          {c.lastMessage?.content || (c.type === 'PROJECT' ? 'Project group' : 'Direct message')}
                        </span>
                        {c.unreadCount > 0 && (
                          <span className="flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-emerald-600 px-1 text-[10px] font-bold text-white">
                            {c.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Project Groups */}
          {projects.length > 0 && (
            <div>
              <div className="px-3.5 py-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Project Groups
              </div>
              {projects.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleOpenProjectGroup(p)}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left transition hover:bg-slate-50"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                    <FolderKanban className="h-3.5 w-3.5" />
                  </span>
                  <span className="truncate text-xs font-medium text-slate-800">{p.name}</span>
                </button>
              ))}
            </div>
          )}

          {/* Development Team Direct Message */}
          <div>
            <div className="px-3.5 py-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Development Team ({filteredMembers.length})
            </div>
            {filteredMembers.map((m) => {
              const isOnline = onlineIds.has(Number(m.id));
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleOpenDirect(m)}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left transition hover:bg-slate-50"
                >
                  <div className="relative shrink-0">
                    <Avatar name={memberName(m)} size="sm" />
                    {isOnline && (
                      <span className="absolute right-0 bottom-0 size-2 rounded-full bg-emerald-500 ring-2 ring-white" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-slate-800">{memberName(m)}</p>
                    <p className="truncate text-[10px] text-slate-500">{m.designation?.name || m.designation || 'Developer'}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </aside>

      {/* Center: Chat Window */}
      <section
        className={cn(
          'flex min-h-0 min-w-0 flex-1 flex-col bg-[#f8faf9]',
          selectedId ? 'flex' : 'hidden md:flex',
        )}
      >
        {!selectedId ? (
          <div className="flex flex-1 items-center justify-center p-6">
            <EmptyState
              icon={MessageSquare}
              title="Select a conversation"
              text="Choose a direct message, project group, or team member from the left to start chatting."
            />
          </div>
        ) : (
          <>
            {/* Chat Header */}
            <header className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-3 sm:px-4">
              <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedId(null);
                    setShowInfo(false);
                  }}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 md:hidden"
                  aria-label="Back to conversations"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <Avatar name={activeTitle} size="sm" />
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-bold text-slate-900">{activeTitle}</h3>
                  <p className="truncate text-[11px] text-slate-500">
                    {activeTyping
                      ? `${activeTyping.name} is typing…`
                      : selectedConv?.project?.name
                        ? `Project Group · ${activeMembers.length} members`
                        : selectedConv?.otherParticipant?.isOnline || onlineIds.has(Number(selectedConv?.otherParticipant?.id))
                          ? 'Online'
                          : 'Direct Message'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowInfo((v) => !v)}
                className={cn(
                  'rounded-lg border px-2.5 py-1.5 text-xs font-medium transition',
                  showInfo
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50',
                )}
              >
                <Info className="h-4 w-4" />
              </button>
            </header>

            {/* Messages Feed */}
            <div
              ref={messagesContainerRef}
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 space-y-3 sm:p-4 [-webkit-overflow-scrolling:touch]"
            >
              {loadingMsgs ? (
                <div className="flex h-full items-center justify-center text-xs text-slate-500 gap-2">
                  <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
                  Loading messages…
                </div>
              ) : msgError ? (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-center text-xs text-rose-700">
                  <p>{msgError}</p>
                  <button
                    type="button"
                    onClick={() => openConversation(selectedId)}
                    className="mt-2 font-semibold underline"
                  >
                    Retry
                  </button>
                </div>
              ) : messages.length === 0 ? (
                <EmptyState
                  icon={MessageSquare}
                  title="No messages yet"
                  text="Send the first message to start this conversation."
                />
              ) : (
                messages.map((m, idx) => {
                  const isMine =
                    me?.id && Number(m.senderEmployeeId ?? m.sender?.id ?? m.employeeId) === Number(me.id);
                  const senderLabel = m.sender ? memberName(m.sender) : m.senderName || 'Teammate';
                  const atts = Array.isArray(m.attachments) ? m.attachments : [];
                  return (
                    <div
                      key={m.id || m.clientMessageId || idx}
                      className={cn('flex flex-col', isMine ? 'items-end' : 'items-start')}
                    >
                      {!isMine && (
                        <span className="mb-0.5 px-1 text-[10px] font-semibold text-slate-500">
                          {senderLabel}
                        </span>
                      )}
                      <div
                        className={cn(
                          'max-w-[82%] rounded-2xl px-3.5 py-2 text-xs shadow-xs sm:max-w-[70%]',
                          isMine
                            ? 'rounded-br-sm bg-emerald-600 text-white'
                            : 'rounded-bl-sm border border-slate-200 bg-white text-slate-800',
                        )}
                      >
                        {m.content && <p className="whitespace-pre-wrap break-words leading-relaxed">{m.content}</p>}
                        {atts.length > 0 && (
                          <div className="mt-1.5 space-y-1">
                            {atts.map((a, ai) => (
                              <div
                                key={a.id || ai}
                                className={cn(
                                  'flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px]',
                                  isMine ? 'bg-emerald-700/60 text-white' : 'bg-slate-100 text-slate-700',
                                )}
                              >
                                <FileText className="h-3.5 w-3.5 shrink-0" />
                                <span className="truncate">{a.fileName || 'Attachment'}</span>
                              </div>
                            ))}
                          </div>
                        )}
                        <div
                          className={cn(
                            'mt-1 flex items-center justify-end gap-1 text-[10px]',
                            isMine ? 'text-emerald-100' : 'text-slate-400',
                          )}
                        >
                          <span>{formatMsgTime(m.createdAt)}</span>
                          {isMine && <CheckCheck className="h-3 w-3" />}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Composer */}
            <form
              onSubmit={handleSend}
              className="shrink-0 border-t border-slate-200 bg-white p-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] sm:p-3"
            >
              {pendingAttachments.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {pendingAttachments.map((a, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800"
                    >
                      <FileText className="h-3 w-3" />
                      {a.fileName}
                      <button
                        type="button"
                        onClick={() => setPendingAttachments((prev) => prev.filter((_, i) => i !== idx))}
                        className="ml-0.5 text-emerald-600 hover:text-emerald-900"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <div className="flex items-end gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  onChange={handleFileChange}
                />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  title="Attach file"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Paperclip className="h-4 w-4" />}
                </button>
                <textarea
                  rows={1}
                  value={draft}
                  onChange={(e) => handleDraftChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                  placeholder="Type a message… (Enter to send, Shift+Enter for new line)"
                  className="max-h-28 min-h-10 flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-emerald-500 focus:bg-white"
                />
                <button
                  type="submit"
                  disabled={sending || (!draft.trim() && pendingAttachments.length === 0)}
                  className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                >
                  {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  <span className="hidden sm:inline">Send</span>
                </button>
              </div>
            </form>
          </>
        )}
      </section>

      {/* Right: Collapsible Conversation Info (Overlay on <xl, Side Panel on xl+) */}
      {selectedId && showInfo && (
        <>
          <div
            className="fixed inset-0 z-30 bg-slate-900/25 xl:hidden"
            onClick={() => setShowInfo(false)}
          />
          <aside className="absolute inset-y-0 right-0 z-40 flex w-72 max-w-[85vw] shrink-0 flex-col border-l border-slate-200 bg-white shadow-xl xl:static xl:z-auto xl:shadow-none">
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 px-4">
              <span className="text-xs font-bold text-slate-900">Conversation Info</span>
              <button type="button" onClick={() => setShowInfo(false)} className="text-slate-400 hover:text-slate-700">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 space-y-4 text-xs">
              {selectedConv?.project && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="text-[10px] font-semibold uppercase text-slate-400">Project</div>
                  <div className="mt-1 font-semibold text-slate-900">{selectedConv.project.name}</div>
                </div>
              )}
              <div>
                <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase text-slate-500">
                  <Users className="h-3.5 w-3.5" />
                  Members ({activeMembers.length})
                </div>
                <ul className="space-y-2">
                  {activeMembers.map((m, i) => {
                    const emp = m.employee || m;
                    return (
                      <li key={emp.id || i} className="flex items-center gap-2">
                        <Avatar name={memberName(emp)} size="sm" />
                        <span className="truncate font-medium text-slate-800">{memberName(emp)}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          </aside>
        </>
      )}
    </div>
  );
}
