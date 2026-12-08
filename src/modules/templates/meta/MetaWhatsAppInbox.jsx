'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Search,
  Send,
  Paperclip,
  FileText,
  Check,
  CheckCheck,
  Clock,
  AlertCircle,
  RefreshCw,
  ArrowLeft,
  PanelRightOpen,
  PanelRightClose,
  Plus,
  UserCheck,
  X,
  Image as ImageIcon,
  File as FileIcon,
  Lock,
  MessageSquare,
  Phone,
  Tag,
  StickyNote,
  CheckCircle2,
  ExternalLink,
  Users,
  Upload,
  Pencil,
  Trash2,
  Volume2,
  VolumeX,
  Bell,
  BellOff,
} from 'lucide-react';
import api from '../../../../lib/api';
import {
  getAuthToken,
  loadSoundPreference,
  saveSoundPreference,
  loadDesktopNotifyPreference,
  saveDesktopNotifyPreference,
  unlockAudioContext,
  playIncomingWhatsAppSound,
  markMessageSoundPlayed,
} from './whatsapp-notification-sound';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { toast } from '@/hooks/use-toast';
import {
  listInboxConversations,
  getInboxConversation,
  startInboxConversation,
  markInboxRead,
  sendInboxMessage,
  retryInboxMessage,
  assignInboxConversation,
  updateInboxStatus,
  addInboxTag,
  removeInboxTag,
  addInboxNote,
  getInboxConnection,
  listApprovedInboxTemplates,
  uploadInboxMedia,
  listInboxEmployees,
  deleteInboxContact,
  deleteInboxConversation,
} from './whatsapp-inbox-api';
import WhatsAppContactDirectory, {
  WhatsAppContactModal,
  WhatsAppCsvImportModal,
  WhatsAppDeleteContactDialog,
} from './WhatsAppContactDirectory';
import { WhatsAppMediaMessage } from './WhatsAppMediaMessage';

const FILTERS = [
  { key: 'ALL', label: 'All' },
  { key: 'OPEN', label: 'Open' },
  { key: 'UNASSIGNED', label: 'Unassigned' },
  { key: 'ASSIGNED_TO_ME', label: 'Assigned to Me' },
  { key: 'CLOSED', label: 'Closed' },
];

function formatTime(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatDateSeparator(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const target = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((today - target) / 86400000);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return d.toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' });
}

function sortConversationsByLatest(list) {
  if (!Array.isArray(list)) return [];
  return [...list].sort((a, b) => {
    const aMsg = a?.lastMessageAt ? new Date(a.lastMessageAt).getTime() : 0;
    const bMsg = b?.lastMessageAt ? new Date(b.lastMessageAt).getTime() : 0;
    if (aMsg !== bMsg) return bMsg - aMsg;
    const aUpd = a?.updatedAt ? new Date(a.updatedAt).getTime() : 0;
    const bUpd = b?.updatedAt ? new Date(b.updatedAt).getTime() : 0;
    return bUpd - aUpd;
  });
}

function formatRemainingWindow(remainingMs) {
  if (!remainingMs || remainingMs <= 0) return '00h 00m';
  const totalMinutes = Math.floor(remainingMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m`;
}

const avatarStatusCache = new Map();

function getContactInitials(name) {
  const clean = String(name || '').trim();
  if (!clean) return 'W';
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return clean[0].toUpperCase();
}

function ContactAvatar({
  src,
  name,
  sizeClass = 'size-9',
  textClass = 'text-xs',
  onClick,
  title,
}) {
  const normalizedSrc = typeof src === 'string' ? src.trim() : '';
  const cachedStatus = normalizedSrc ? avatarStatusCache.get(normalizedSrc) : 'error';
  const [status, setStatus] = React.useState(
    !normalizedSrc ? 'empty' : cachedStatus || 'loading',
  );

  React.useEffect(() => {
    if (!normalizedSrc) {
      setStatus('empty');
      return;
    }
    const known = avatarStatusCache.get(normalizedSrc);
    if (known) {
      setStatus(known);
      return;
    }
    setStatus('loading');
  }, [normalizedSrc]);

  const showImage = Boolean(normalizedSrc) && status !== 'error' && status !== 'empty';
  const initials = getContactInitials(name);

  const inner = (
    <div
      className={`relative shrink-0 ${sizeClass} rounded-full overflow-hidden flex items-center justify-center font-bold ${textClass} ${
        showImage
          ? 'bg-emerald-50 border border-slate-200'
          : 'bg-emerald-100 text-[#16A34A]'
      }`}
    >
      {status === 'loading' && showImage && (
        <span className="absolute inset-0 bg-emerald-100/70 animate-pulse" aria-hidden="true" />
      )}
      {showImage ? (
        <img
          src={normalizedSrc}
          alt={name || 'Contact avatar'}
          className={`size-full object-cover transition-opacity duration-150 ${
            status === 'loaded' ? 'opacity-100' : 'opacity-0'
          }`}
          onLoad={() => {
            avatarStatusCache.set(normalizedSrc, 'loaded');
            setStatus('loaded');
          }}
          onError={() => {
            avatarStatusCache.set(normalizedSrc, 'error');
            setStatus('error');
          }}
        />
      ) : (
        <span>{initials}</span>
      )}
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        title={title || 'View profile picture'}
        className="shrink-0 rounded-full focus:outline-none focus:ring-2 focus:ring-[#16A34A]/40 hover:opacity-90 transition-opacity"
      >
        {inner}
      </button>
    );
  }
  return inner;
}

function DeliveryStatusIcon({ status }) {
  const s = String(status || '').toUpperCase();
  if (s === 'SENDING') return <Clock className="size-3.5 text-emerald-200" title="Sending" />;
  if (s === 'SENT') return <Check className="size-3.5 text-emerald-100" title="Sent" />;
  if (s === 'DELIVERED') return <CheckCheck className="size-3.5 text-emerald-100" title="Delivered" />;
  if (s === 'READ') return <CheckCheck className="size-3.5 text-sky-200" title="Read" />;
  if (s === 'FAILED') return <AlertCircle className="size-3.5 text-rose-200" title="Failed" />;
  return null;
}

export function MetaWhatsAppInbox() {
  const [conversations, setConversations] = React.useState([]);
  const [counts, setCounts] = React.useState({});
  const [filter, setFilter] = React.useState('ALL');
  const [selectedPhoneNumberId, setSelectedPhoneNumberId] = React.useState('');
  const [search, setSearch] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');
  const [page, setPage] = React.useState(1);
  const [meta, setMeta] = React.useState({ total: 0, totalPages: 1 });
  const [loadingList, setLoadingList] = React.useState(true);

  const [selectedId, setSelectedId] = React.useState(null);
  const [activeConv, setActiveConv] = React.useState(null);
  const [loadingDetail, setLoadingDetail] = React.useState(false);
  const [detailError, setDetailError] = React.useState('');
  const [showDetails, setShowDetails] = React.useState(false);
  const [avatarPreviewOpen, setAvatarPreviewOpen] = React.useState(false);

  const [composerText, setComposerText] = React.useState('');
  const [attachment, setAttachment] = React.useState(null);
  const [uploadingMedia, setUploadingMedia] = React.useState(false);
  const [sending, setSending] = React.useState(false);

  const [approvedTemplates, setApprovedTemplates] = React.useState([]);
  const [selectedTemplateId, setSelectedTemplateId] = React.useState('');
  const [templateVars, setTemplateVars] = React.useState({});
  const [headerVars, setHeaderVars] = React.useState({});
  const [headerMediaUrl, setHeaderMediaUrl] = React.useState('');
  const [buttonVars, setButtonVars] = React.useState({});
  const [nowMs, setNowMs] = React.useState(() => Date.now());

  const [employees, setEmployees] = React.useState([]);
  const [connection, setConnection] = React.useState(null);
  const [tagInput, setTagInput] = React.useState('');
  const [noteInput, setNoteInput] = React.useState('');
  const [savingNote, setSavingNote] = React.useState(false);

  const [newChatOpen, setNewChatOpen] = React.useState(false);
  const [newChatPhone, setNewChatPhone] = React.useState('');
  const [newChatName, setNewChatName] = React.useState('');

  const [viewMode, setViewMode] = React.useState('CHATS');
  const [addContactOpen, setAddContactOpen] = React.useState(false);
  const [csvImportOpen, setCsvImportOpen] = React.useState(false);
  const [contactsRefreshKey, setContactsRefreshKey] = React.useState(0);
  const [chatEditContact, setChatEditContact] = React.useState(null);
  const [chatDeleteContact, setChatDeleteContact] = React.useState(null);
  const [chatDeletingBusy, setChatDeletingBusy] = React.useState(false);
  const [convToDelete, setConvToDelete] = React.useState(null);
  const [deletingConvBusy, setDeletingConvBusy] = React.useState(false);

  const [soundEnabled, setSoundEnabled] = React.useState(() => loadSoundPreference());
  const [desktopNotifyEnabled, setDesktopNotifyEnabled] = React.useState(() => loadDesktopNotifyPreference());

  const fileInputRef = React.useRef(null);
  const messagesEndRef = React.useRef(null);
  const initialListLoadedRef = React.useRef(false);
  const soundEnabledRef = React.useRef(soundEnabled);
  const desktopNotifyRef = React.useRef(desktopNotifyEnabled);
  const selectedIdRef = React.useRef(selectedId);

  React.useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  React.useEffect(() => {
    desktopNotifyRef.current = desktopNotifyEnabled;
  }, [desktopNotifyEnabled]);

  React.useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  React.useEffect(() => {
    const unlock = () => unlockAudioContext();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  React.useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const loadList = React.useCallback(async (silent = false) => {
    if (!silent) setLoadingList(true);
    try {
      const res = await listInboxConversations({
        filter,
        phoneNumberId: selectedPhoneNumberId || undefined,
        search: debouncedSearch.trim() || undefined,
        page,
        limit: 25,
      });
      const sorted = sortConversationsByLatest(res.items || []);
      if (!initialListLoadedRef.current) {
        // Seed dedupe cache on first load so existing messages never trigger sound
        for (const c of sorted) {
          if (c.lastMessageAt) {
            markMessageSoundPlayed(`${c.id}:${c.lastMessageId || c.lastMessageAt}`);
          }
        }
        initialListLoadedRef.current = true;
      } else {
        for (const c of sorted) {
          if (c.lastMessageDirection === 'INBOUND' && c.lastMessageAt) {
            const key = `${c.id}:${c.lastMessageId || c.lastMessageAt}`;
            const played = playIncomingWhatsAppSound({
              enabled: soundEnabledRef.current,
              dedupeKey: key,
            });
            if (played && desktopNotifyRef.current && typeof document !== 'undefined' && document.hidden && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
              try {
                new Notification(c.profileName || `+${c.phone}`, {
                  body: c.lastMessagePreview || 'New WhatsApp message',
                });
              } catch {}
            }
          }
        }
      }
      setConversations(sorted);
      setMeta(res.meta || { total: 0, totalPages: 1 });
      setCounts(res.meta?.counts || {});
    } catch (err) {
      if (!silent) toast.error(err?.response?.data?.message || 'Failed to load conversations');
    } finally {
      if (!silent) setLoadingList(false);
    }
  }, [filter, selectedPhoneNumberId, debouncedSearch, page]);

  const loadDetail = React.useCallback(async (id, silent = false) => {
    if (!id) return;
    if (!silent) {
      setLoadingDetail(true);
      setDetailError('');
    }
    try {
      const detail = await getInboxConversation(id);
      if (!detail || !detail.id) {
        throw new Error('Conversation data was empty');
      }
      setActiveConv(detail);
      setDetailError('');
      if (!silent && detail.unreadCount > 0) {
        markInboxRead(id).catch(() => {});
        setConversations((prev) =>
          prev.map((c) => (c.id === id ? { ...c, unreadCount: 0 } : c)),
        );
      }
    } catch (err) {
      const msg = err?.response?.data?.message || err?.message || 'Failed to load messages';
      if (!silent) {
        setDetailError(msg);
        toast.error(msg);
      }
    } finally {
      if (!silent) setLoadingDetail(false);
    }
  }, []);

  React.useEffect(() => {
    loadList();
  }, [loadList]);

  React.useEffect(() => {
    Promise.allSettled([
      listApprovedInboxTemplates(),
      listInboxEmployees(),
      getInboxConnection(),
    ]).then(([tplRes, empRes, connRes]) => {
      if (tplRes.status === 'fulfilled') setApprovedTemplates(tplRes.value || []);
      if (empRes.status === 'fulfilled') setEmployees(empRes.value || []);
      if (connRes.status === 'fulfilled') setConnection(connRes.value || null);
    });
  }, []);

  React.useEffect(() => {
    if (selectedId) {
      loadDetail(selectedId);
    } else {
      setActiveConv(null);
      setDetailError('');
    }
  }, [selectedId, loadDetail]);

  React.useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeConv?.messages?.length]);

  React.useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  React.useEffect(() => {
    const phoneId = activeConv?.phoneNumberId || selectedPhoneNumberId || undefined;
    listApprovedInboxTemplates(phoneId ? { phoneNumberId: phoneId } : {})
      .then((res) => setApprovedTemplates(res))
      .catch(() => {});
  }, [activeConv?.phoneNumberId, selectedPhoneNumberId]);

  React.useEffect(() => {
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      loadList(true);
      if (selectedId) loadDetail(selectedId, true);
    }, 5000);
    return () => clearInterval(interval);
  }, [loadList, loadDetail, selectedId]);

  // Real-time SSE stream for instant chat reordering & notification sound
  React.useEffect(() => {
    const token = getAuthToken();
    const baseUrl = String(api?.defaults?.baseURL || '/api/v1').replace(/\/$/, '');
    if (!token || typeof window === 'undefined' || typeof AbortController === 'undefined') return;

    const controller = new AbortController();
    let closed = false;

    const handleSsePayload = (payload) => {
      if (!payload || !payload.type) return;
      if (payload.type === 'INCOMING_MESSAGE') {
        const convId = payload.conversationId;
        if (selectedPhoneNumberId && payload.phoneNumberId && payload.phoneNumberId !== selectedPhoneNumberId) {
          return;
        }
        const key = `${convId}:${payload.messageId || payload.lastMessageAt}`;
        const isCurrentOpen = Number(selectedIdRef.current) === Number(convId) && document.visibilityState === 'visible';
        const played = playIncomingWhatsAppSound({
          enabled: soundEnabledRef.current,
          dedupeKey: key,
        });
        if (played && desktopNotifyRef.current && document.hidden && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          try {
            new Notification(payload.profileName || `+${payload.phone}`, {
              body: payload.lastMessagePreview || 'New WhatsApp message',
            });
          } catch {}
        }

        setConversations((prev) => {
          const idx = prev.findIndex((c) => Number(c.id) === Number(convId));
          if (idx === -1) {
            loadList(true);
            return prev;
          }
          const updated = {
            ...prev[idx],
            lastMessageAt: payload.lastMessageAt || new Date().toISOString(),
            lastMessagePreview: payload.lastMessagePreview || prev[idx].lastMessagePreview,
            lastMessageDirection: 'INBOUND',
            lastMessageId: payload.messageId || prev[idx].lastMessageId,
            unreadCount: isCurrentOpen ? 0 : (payload.unreadCount ?? (prev[idx].unreadCount || 0) + 1),
            status: 'OPEN',
            isWindowOpen: true,
          };
          const next = [updated, ...prev.filter((_, i) => i !== idx)];
          return sortConversationsByLatest(next);
        });

        if (Number(selectedIdRef.current) === Number(convId)) {
          if (isCurrentOpen) {
            markInboxRead(convId).catch(() => {});
          }
          if (payload.message) {
            setActiveConv((prev) => {
              if (!prev || Number(prev.id) !== Number(convId)) return prev;
              const exists = (prev.messages || []).some((m) => Number(m.id) === Number(payload.message.id));
              if (exists) return prev;
              return {
                ...prev,
                isWindowOpen: true,
                lastCustomerMessageAt: payload.lastMessageAt || prev.lastCustomerMessageAt,
                messages: [...(prev.messages || []), payload.message],
              };
            });
          } else {
            loadDetail(convId, true);
          }
        }
      } else if (payload.type === 'MESSAGE_STATUS') {
        const { conversationId, messageId, status } = payload;
        if (Number(selectedIdRef.current) === Number(conversationId)) {
          setActiveConv((prev) => {
            if (!prev) return prev;
            return {
              ...prev,
              messages: (prev.messages || []).map((m) =>
                Number(m.id) === Number(messageId) ? { ...m, status } : m,
              ),
            };
          });
        }
      }
    };

    (async () => {
      try {
        const res = await fetch(`${baseUrl}/whatsapp/inbox/events`, {
          headers: { Authorization: `Bearer ${token}`, Accept: 'text/event-stream' },
          signal: controller.signal,
        });
        if (!res.ok || !res.body) return;
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        while (!closed) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const chunks = buffer.split('\n\n');
          buffer = chunks.pop() || '';
          for (const chunk of chunks) {
            const dataLine = chunk.split('\n').find((l) => l.startsWith('data:'));
            if (dataLine) {
              try {
                const parsed = JSON.parse(dataLine.slice(5).trim());
                handleSsePayload(parsed);
              } catch {}
            }
          }
        }
      } catch {
        // SSE fallback handled by polling interval
      }
    })();

    return () => {
      closed = true;
      controller.abort();
    };
  }, [selectedPhoneNumberId, loadList, loadDetail]);

  const toggleSound = () => {
    unlockAudioContext();
    const next = !soundEnabled;
    setSoundEnabled(next);
    saveSoundPreference(next);
    if (next) {
      playIncomingWhatsAppSound({ enabled: true });
      toast.success('Notification sound enabled');
    } else {
      toast.success('Notification sound muted');
    }
  };

  const toggleDesktopNotify = async () => {
    if (!desktopNotifyEnabled && typeof Notification !== 'undefined' && Notification.permission === 'default') {
      try {
        const perm = await Notification.requestPermission();
        if (perm !== 'granted') {
          toast.error('Browser notification permission was not granted');
          return;
        }
      } catch {}
    }
    const next = !desktopNotifyEnabled;
    setDesktopNotifyEnabled(next);
    saveDesktopNotifyPreference(next);
  };

  const liveWindow = React.useMemo(() => {
    if (!activeConv) return { isOpen: false, state: 'NEVER_CONTACTED', remainingMs: 0 };
    if (!activeConv.lastCustomerMessageAt && !activeConv.windowExpiresAt) {
      return { isOpen: false, state: 'NEVER_CONTACTED', remainingMs: 0 };
    }
    const expiresMs = activeConv.windowExpiresAt
      ? new Date(activeConv.windowExpiresAt).getTime()
      : new Date(activeConv.lastCustomerMessageAt).getTime() + 24 * 60 * 60 * 1000;
    if (!Number.isFinite(expiresMs)) {
      return { isOpen: false, state: 'NEVER_CONTACTED', remainingMs: 0 };
    }
    const remainingMs = Math.max(0, expiresMs - nowMs);
    return {
      isOpen: remainingMs > 0,
      state: remainingMs > 0 ? 'OPEN' : 'CLOSED',
      remainingMs,
    };
  }, [activeConv, nowMs]);

  const selectedTemplate = React.useMemo(
    () => approvedTemplates.find((t) => String(t.id) === String(selectedTemplateId)) || null,
    [approvedTemplates, selectedTemplateId],
  );

  const headerVarIndexes = React.useMemo(() => {
    if (!selectedTemplate || selectedTemplate.headerType !== 'TEXT' || !selectedTemplate.headerContent) {
      return [];
    }
    const matches = [...String(selectedTemplate.headerContent).matchAll(/\{\{(\d+)\}\}/g)].map((m) => Number(m[1]));
    const maxIdx = Math.max(0, ...matches);
    return Array.from({ length: maxIdx }, (_, i) => i + 1);
  }, [selectedTemplate]);

  const templateVarIndexes = React.useMemo(() => {
    if (!selectedTemplate) return [];
    const text = String(selectedTemplate.body || '');
    const matches = [...text.matchAll(/\{\{(\d+)\}\}/g)].map((m) => Number(m[1]));
    const maxIdx = Math.max(
      0,
      ...matches,
      Array.isArray(selectedTemplate.variables) ? selectedTemplate.variables.length : 0,
    );
    return Array.from({ length: maxIdx }, (_, i) => i + 1);
  }, [selectedTemplate]);

  const templateButtons = React.useMemo(() => {
    if (!selectedTemplate || !Array.isArray(selectedTemplate.buttons)) return [];
    return selectedTemplate.buttons;
  }, [selectedTemplate]);

  const dynamicButtonIndexes = React.useMemo(() => {
    return templateButtons
      .map((btn, idx) => ({ btn, idx }))
      .filter(({ btn }) => String(btn?.type || '').toUpperCase() === 'URL' && /\{\{\d+\}\}/.test(String(btn?.url || '')));
  }, [templateButtons]);

  const requiresHeaderMedia = Boolean(
    selectedTemplate && ['IMAGE', 'DOCUMENT', 'VIDEO'].includes(String(selectedTemplate.headerType || '').toUpperCase()),
  );

  const isOptInBlocked = Boolean(activeConv && !liveWindow.isOpen && activeConv.whatsappOptIn === false);

  const resolveCrmDefaultsForTemplate = React.useCallback((tpl, conv) => {
    if (!tpl || !conv) return {};
    const lead = conv.linkedLead || {};
    const cust = conv.linkedCustomer || {};
    const contact = conv.linkedContact || {};
    const contactName =
      [lead.firstName, lead.lastName].filter(Boolean).join(' ').trim() ||
      cust.name ||
      contact.name ||
      conv.name ||
      '';
    const businessName = lead.companyName || cust.name || contact.companyName || '';
    const phone = conv.phone ? `+${conv.phone}` : (lead.phone || cust.phone || '');
    const email = lead.email || cust.email || contact.email || '';

    const text = String(tpl.body || '');
    const matches = [...text.matchAll(/\{\{(\d+)\}\}/g)].map((m) => Number(m[1]));
    const maxIdx = Math.max(0, ...matches, Array.isArray(tpl.variables) ? tpl.variables.length : 0);
    const out = {};
    for (let idx = 1; idx <= maxIdx; idx++) {
      const varHint = String(tpl.variables?.[idx - 1] || '').toLowerCase();
      if (varHint.includes('business') || varHint.includes('company')) {
        if (businessName) out[idx] = businessName;
      } else if (varHint.includes('phone') || varHint.includes('mobile')) {
        if (phone) out[idx] = phone;
      } else if (varHint.includes('email')) {
        if (email) out[idx] = email;
      } else if (varHint.includes('name') || varHint.includes('customer') || varHint.includes('lead') || idx === 1) {
        if (contactName) out[idx] = contactName;
      }
    }
    return out;
  }, []);

  const canSendTemplate = React.useMemo(() => {
    if (!selectedTemplate || isOptInBlocked) return false;
    if (String(selectedTemplate.status || '').toUpperCase() !== 'APPROVED') return false;
    if (requiresHeaderMedia && !headerMediaUrl.trim()) return false;
    for (const idx of headerVarIndexes) {
      const val = String(headerVars[idx] || '').trim();
      if (!val || /\{\{\d+\}\}/.test(val)) return false;
    }
    for (const idx of templateVarIndexes) {
      const val = String(templateVars[idx] || '').trim();
      if (!val || /\{\{\d+\}\}/.test(val)) return false;
    }
    for (const { idx } of dynamicButtonIndexes) {
      const val = String(buttonVars[idx] || '').trim();
      if (!val || /\{\{\d+\}\}/.test(val)) return false;
    }
    return true;
  }, [
    selectedTemplate,
    isOptInBlocked,
    requiresHeaderMedia,
    headerMediaUrl,
    headerVarIndexes,
    headerVars,
    templateVarIndexes,
    templateVars,
    dynamicButtonIndexes,
    buttonVars,
  ]);

  const renderTemplatePreview = (tpl, varsMap) => {
    if (!tpl) return '';
    const parts = [];
    if (tpl.headerType === 'TEXT' && tpl.headerContent) {
      let hdr = String(tpl.headerContent);
      for (const idx of headerVarIndexes) {
        hdr = hdr.replaceAll(`{{${idx}}}`, String(headerVars[idx] || '').trim() || `{{${idx}}}`);
      }
      parts.push(hdr);
    } else if (['IMAGE', 'DOCUMENT', 'VIDEO'].includes(String(tpl.headerType || '').toUpperCase())) {
      parts.push(`[${tpl.headerType} Header${headerMediaUrl ? `: ${headerMediaUrl}` : ''}]`);
    }

    let body = String(tpl.body || '');
    for (const idx of templateVarIndexes) {
      const val = String(varsMap[idx] || '').trim();
      body = body.replaceAll(`{{${idx}}}`, val || `{{${idx}}}`);
    }
    parts.push(body);

    if (tpl.footer) {
      parts.push(`— ${tpl.footer}`);
    }
    return parts.filter(Boolean).join('\n\n');
  };

  const handleSend = async (e) => {
    e?.preventDefault();
    if (!activeConv || sending) return;

    if (!liveWindow.isOpen) {
      if (!canSendTemplate) {
        toast.error(
          isOptInBlocked
            ? 'WhatsApp opt-in is not recorded for this contact.'
            : 'Please select an approved template and fill all required parameters',
        );
        return;
      }
      setSending(true);
      try {
        const sent = await sendInboxMessage(activeConv.id, {
          type: 'template',
          templateId: selectedTemplate.id,
          templateName: selectedTemplate.templateName,
          templateLanguage: selectedTemplate.language,
          headerParameters: headerVarIndexes.map((idx) => String(headerVars[idx] || '').trim()),
          headerMediaUrl: requiresHeaderMedia ? headerMediaUrl.trim() : undefined,
          templateParameters: templateVarIndexes.map((idx) => String(templateVars[idx] || '').trim()),
          buttonParameters: dynamicButtonIndexes.map(({ idx }) => ({
            index: idx,
            subType: 'url',
            value: String(buttonVars[idx] || '').trim(),
          })),
        });
        if (sent?.status === 'FAILED') {
          toast.error(sent.errorMessage || 'Meta WhatsApp API rejected the template');
        } else {
          setTemplateVars({});
          setHeaderVars({});
          setHeaderMediaUrl('');
          setButtonVars({});
          toast.success(`Template "${selectedTemplate.name}" sent`);
        }
        await Promise.all([loadDetail(activeConv.id, true), loadList(true)]);
      } catch (err) {
        toast.error(err?.response?.data?.message || 'Could not send template');
      } finally {
        setSending(false);
      }
      return;
    }

    if (!composerText.trim() && !attachment) return;
    setSending(true);
    try {
      const sent = await sendInboxMessage(activeConv.id, {
        type: attachment ? attachment.type : 'text',
        text: attachment?.type === 'audio' ? undefined : (composerText.trim() || undefined),
        mediaUrl: attachment?.url,
        mediaMimeType: attachment?.mimeType,
        fileName: attachment?.fileName,
      });
      if (sent?.status === 'FAILED') {
        toast.error(sent.errorMessage || 'Meta WhatsApp API rejected the message');
      } else {
        setComposerText('');
        setAttachment(null);
      }
      await Promise.all([loadDetail(activeConv.id, true), loadList(true)]);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not send message');
    } finally {
      setSending(false);
    }
  };

  const handleRetry = async (messageId) => {
    try {
      await retryInboxMessage(messageId);
      toast.success('Message retried');
      await Promise.all([loadDetail(activeConv.id, true), loadList(true)]);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Retry failed');
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) {
      toast.error('File exceeds WhatsApp 25 MB limit');
      return;
    }
    setUploadingMedia(true);
    try {
      const uploaded = await uploadInboxMedia(file);
      setAttachment(uploaded);
      toast.success(`Attached ${uploaded.fileName}`);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Attachment upload failed');
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleAssign = async (employeeId) => {
    if (!activeConv) return;
    try {
      await assignInboxConversation(activeConv.id, employeeId || null);
      toast.success(employeeId ? 'Conversation assigned' : 'Conversation unassigned');
      await Promise.all([loadDetail(activeConv.id, true), loadList(true)]);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Assignment failed');
    }
  };

  const handleToggleStatus = async () => {
    if (!activeConv) return;
    const nextStatus = activeConv.status === 'CLOSED' ? 'OPEN' : 'CLOSED';
    try {
      await updateInboxStatus(activeConv.id, nextStatus);
      toast.success(nextStatus === 'CLOSED' ? 'Conversation resolved' : 'Conversation reopened');
      await Promise.all([loadDetail(activeConv.id, true), loadList(true)]);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Status update failed');
    }
  };

  const handleAddTag = async (e) => {
    e?.preventDefault();
    if (!activeConv || !tagInput.trim()) return;
    try {
      await addInboxTag(activeConv.id, tagInput.trim());
      setTagInput('');
      await loadDetail(activeConv.id, true);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not add tag');
    }
  };

  const handleRemoveTag = async (tag) => {
    if (!activeConv) return;
    try {
      await removeInboxTag(activeConv.id, tag);
      await loadDetail(activeConv.id, true);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not remove tag');
    }
  };

  const handleAddNote = async (e) => {
    e?.preventDefault();
    if (!activeConv || !noteInput.trim() || savingNote) return;
    setSavingNote(true);
    try {
      await addInboxNote(activeConv.id, noteInput.trim());
      setNoteInput('');
      toast.success('Note saved');
      await loadDetail(activeConv.id, true);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not save note');
    } finally {
      setSavingNote(false);
    }
  };

  const handleStartChat = async (e) => {
    e.preventDefault();
    if (!newChatPhone.trim()) return;
    try {
      const created = await startInboxConversation({
        phone: newChatPhone.trim(),
        profileName: newChatName.trim() || undefined,
      });
      setNewChatOpen(false);
      setNewChatPhone('');
      setNewChatName('');
      await loadList(true);
      setSelectedId(created.id);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not start conversation');
    }
  };

  const handleStartChatFromDirectory = async (item) => {
    try {
      const created = await startInboxConversation({
        phone: item.phone || undefined,
        contactId: item.contactId || undefined,
        leadId: item.leadId || undefined,
        customerId: item.customerId || undefined,
        profileName: item.name || undefined,
        phoneNumberId: selectedPhoneNumberId || undefined,
      });
      setViewMode('CHATS');
      await loadList(true);
      setSelectedId(created.id);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not start WhatsApp chat');
    }
  };

  const displayName = (conv) =>
    conv?.profileName ||
    conv?.linkedCustomer?.companyName ||
    conv?.linkedCustomer?.name ||
    conv?.linkedLead?.companyName ||
    conv?.linkedLead?.title ||
    (conv?.phone ? `+${conv.phone}` : 'WhatsApp Contact');

  const buildChatContactPayload = (conv) => {
    if (!conv) return null;
    const ct = conv.linkedContact;
    const contactName = ct
      ? `${ct.firstName || ''} ${ct.lastName || ''}`.trim() || ct.companyName || displayName(conv)
      : displayName(conv);
    return {
      contactId: conv.linkedContactId || ct?.id || null,
      name: contactName,
      phone: conv.phone ? `+${conv.phone}` : '',
      countryCode: ct?.countryCode || '+91',
      email: ct?.email || conv.linkedCustomer?.email || conv.linkedLead?.email || '',
      companyName: ct?.companyName || conv.linkedCustomer?.companyName || conv.linkedLead?.companyName || '',
      whatsappOptIn: conv.whatsappOptIn !== undefined && conv.whatsappOptIn !== null ? Boolean(conv.whatsappOptIn) : Boolean(ct?.whatsappOptIn),
      tags: Array.isArray(conv.tags) ? conv.tags : [],
      notes: ct?.notes || '',
      assignedEmployeeId: conv.assignedEmployeeId || null,
      assignedToId: ct?.assignedToId || null,
      leadId: conv.linkedLeadId || null,
      customerId: conv.linkedCustomerId || null,
    };
  };

  const handleConfirmChatDelete = async () => {
    if (!chatDeleteContact?.contactId || chatDeletingBusy) return;
    setChatDeletingBusy(true);
    try {
      await deleteInboxContact(chatDeleteContact.contactId);
      toast.success('Contact deleted');
      setChatDeleteContact(null);
      setContactsRefreshKey((k) => k + 1);
      setSelectedId(null);
      setActiveConv(null);
      await loadList(true);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not delete contact');
    } finally {
      setChatDeletingBusy(false);
    }
  };

  const handleConfirmDeleteConversation = async () => {
    if (!convToDelete?.id || deletingConvBusy) return;
    setDeletingConvBusy(true);
    const targetId = convToDelete.id;
    try {
      await deleteInboxConversation(targetId);
      toast.success('Conversation deleted');
      setConvToDelete(null);
      setConversations((prev) => prev.filter((c) => c.id !== targetId));
      if (Number(selectedId) === Number(targetId)) {
        setSelectedId(null);
        setActiveConv(null);
      }
      await loadList(true);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not delete conversation');
    } finally {
      setDeletingConvBusy(false);
    }
  };

  const messages = Array.isArray(activeConv?.messages) ? activeConv.messages : [];

  return (
    <div className="space-y-3">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <MessageSquare className="size-4 text-[#16A34A]" />
            WhatsApp Inbox
          </h1>
          {connection && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
              <span className="font-semibold text-slate-800">
                {connection.businessName || 'WhatsApp Business'}
              </span>
              {connection.displayPhoneNumber && <span>• {connection.displayPhoneNumber}</span>}
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                  connection.connected
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-rose-50 text-rose-700'
                }`}
              >
                <span
                  className={`size-1.5 rounded-full ${
                    connection.connected ? 'bg-emerald-500' : 'bg-rose-500'
                  }`}
                />
                {connection.connected ? 'Connected' : 'Not Connected'}
              </span>
              {Array.isArray(connection.accounts) && connection.accounts.length > 1 && (
                <select
                  value={selectedPhoneNumberId}
                  onChange={(e) => {
                    setSelectedPhoneNumberId(e.target.value);
                    setPage(1);
                  }}
                  className="h-7 rounded-lg border border-slate-200 bg-slate-50 px-2 text-[11px] text-slate-700"
                >
                  <option value="">All Numbers</option>
                  {connection.accounts.map((acc) => (
                    <option key={acc.phoneNumberId} value={acc.phoneNumberId}>
                      {acc.displayPhoneNumber || acc.phoneNumberId}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('CHATS')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                viewMode === 'CHATS'
                  ? 'bg-[#16A34A] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <MessageSquare className="size-3.5" />
              Chats
            </button>
            <button
              type="button"
              onClick={() => setViewMode('CONTACTS')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                viewMode === 'CONTACTS'
                  ? 'bg-[#16A34A] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users className="size-3.5" />
              Contacts
            </button>
          </div>
          <Link
            href="/admin/sections/meta-templates"
            className="text-xs font-semibold text-slate-600 hover:text-slate-900 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50"
          >
            Templates
          </Link>
          <button
            type="button"
            onClick={toggleSound}
            title={soundEnabled ? 'Mute Notification Sound' : 'Enable Notification Sound'}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
              soundEnabled
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                : 'border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100'
            }`}
          >
            {soundEnabled ? <Volume2 className="size-3.5" /> : <VolumeX className="size-3.5" />}
            <span className="hidden sm:inline">{soundEnabled ? 'Sound On' : 'Muted'}</span>
          </button>
          <button
            type="button"
            onClick={toggleDesktopNotify}
            title={desktopNotifyEnabled ? 'Disable Desktop Notifications' : 'Enable Desktop Notifications'}
            className={`inline-flex items-center justify-center rounded-lg border p-1.5 transition-colors ${
              desktopNotifyEnabled
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
            }`}
          >
            {desktopNotifyEnabled ? <Bell className="size-3.5" /> : <BellOff className="size-3.5" />}
          </button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setCsvImportOpen(true)}
          >
            <Upload className="size-3.5 mr-1.5" />
            Import CSV
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setAddContactOpen(true)}
          >
            <Plus className="size-3.5 mr-1.5" />
            Add Contact
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              loadList();
              if (selectedId) loadDetail(selectedId);
            }}
          >
            <RefreshCw className="size-3.5 mr-1.5" />
            Refresh
          </Button>
          <Button
            type="button"
            size="sm"
            className="bg-[#16A34A] hover:bg-[#15803D] text-white"
            onClick={() => setNewChatOpen(true)}
          >
            <Plus className="size-3.5 mr-1.5" />
            New Chat
          </Button>
        </div>
      </div>

      {viewMode === 'CONTACTS' ? (
        <WhatsAppContactDirectory
          employees={employees}
          refreshKey={contactsRefreshKey}
          onStartChat={handleStartChatFromDirectory}
          onOpenAddContact={() => setAddContactOpen(true)}
          onOpenImportCsv={() => setCsvImportOpen(true)}
        />
      ) : (
      /* Three-Panel Inbox */
      <div className="grid grid-cols-1 lg:grid-cols-12 rounded-xl border border-slate-200 bg-white overflow-hidden min-h-[620px] lg:h-[calc(100vh-210px)]">
        {/* LEFT PANEL: Chats */}
        <div
          className={`lg:col-span-4 xl:col-span-3 border-r border-slate-200 flex flex-col min-h-0 ${
            selectedId ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="p-3 border-b border-slate-100 space-y-2">
            <div className="relative">
              <Search className="size-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search name or mobile..."
                className="pl-9 h-9 text-xs border-slate-200"
              />
            </div>

            <div className="flex items-center gap-1 overflow-x-auto pb-0.5 no-scrollbar">
              {FILTERS.map((f) => {
                const countKey =
                  f.key === 'ASSIGNED_TO_ME' ? 'assignedToMe' : f.key.toLowerCase();
                const cnt = counts?.[countKey];
                const active = filter === f.key;
                return (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => {
                      setFilter(f.key);
                      setPage(1);
                    }}
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      active
                        ? 'bg-[#16A34A] text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                    }`}
                  >
                    {f.label}
                    {typeof cnt === 'number' ? ` (${cnt})` : ''}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {loadingList ? (
              <div className="p-6 text-center text-xs text-slate-500">Loading chats...</div>
            ) : conversations.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">No conversations found</div>
            ) : (
              conversations.map((conv) => {
                const isSelected = conv.id === selectedId;
                const name = displayName(conv);
                return (
                  <div
                    key={conv.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedId(conv.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') setSelectedId(conv.id);
                    }}
                    className={`group w-full text-left px-3 py-2.5 flex items-start gap-2.5 transition-colors cursor-pointer hover:bg-slate-50 ${
                      isSelected ? 'bg-emerald-50 border-l-4 border-l-[#16A34A]' : ''
                    }`}
                  >
                    <ContactAvatar
                      src={conv.profilePictureUrl}
                      name={name}
                      sizeClass="size-9"
                      textClass="text-xs"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 truncate">{name}</span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[10px] text-slate-400">
                            {formatTime(conv.lastMessageAt)}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setConvToDelete(conv);
                            }}
                            title="Delete chat"
                            className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 opacity-80 group-hover:opacity-100 transition-colors"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">+{conv.phone}</div>
                      <div className="flex items-center justify-between gap-2 mt-0.5">
                        <span className="text-[11px] text-slate-600 truncate">
                          {conv.lastMessagePreview || 'No messages'}
                        </span>
                        {conv.unreadCount > 0 && (
                          <span className="rounded-full bg-[#16A34A] text-white text-[10px] font-bold px-1.5 py-0.5 min-w-[18px] text-center shrink-0">
                            {conv.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {meta.totalPages > 1 && (
            <div className="p-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Prev
              </Button>
              <span>
                {page} / {meta.totalPages}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={page >= meta.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </div>

        {/* CENTER PANEL: Chat */}
        <div
          className={`${
            showDetails ? 'lg:col-span-5 xl:col-span-6' : 'lg:col-span-8 xl:col-span-9'
          } flex flex-col min-h-0 bg-[#F8FAFC] ${selectedId ? 'flex' : 'hidden lg:flex'}`}
        >
          {!selectedId ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-500 space-y-2">
              <MessageSquare className="size-8 text-slate-300" />
              <p className="text-sm font-semibold text-slate-700">Select a conversation</p>
              <p className="text-xs text-slate-400">Choose a chat on the left to view messages and reply.</p>
            </div>
          ) : loadingDetail && !activeConv ? (
            <div className="flex-1 flex items-center justify-center text-xs text-slate-500">
              Loading conversation...
            </div>
          ) : detailError && !activeConv ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-2">
              <AlertCircle className="size-8 text-rose-500" />
              <p className="text-sm font-semibold text-slate-800">Unable to load conversation</p>
              <p className="text-xs text-slate-500">{detailError}</p>
              <Button type="button" size="sm" variant="outline" onClick={() => loadDetail(selectedId)}>
                Retry
              </Button>
            </div>
          ) : activeConv ? (
            <>
              {/* Chat Header */}
              <div className="px-4 py-2.5 bg-white border-b border-slate-200 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(null);
                      setActiveConv(null);
                    }}
                    className="lg:hidden p-1.5 rounded-lg hover:bg-slate-100 text-slate-600"
                    aria-label="Back to chats"
                  >
                    <ArrowLeft className="size-4" />
                  </button>
                  <ContactAvatar
                    src={activeConv.profilePictureUrl}
                    name={displayName(activeConv)}
                    sizeClass="size-9"
                    textClass="text-xs"
                    onClick={() => setAvatarPreviewOpen(true)}
                    title="View contact profile"
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900 truncate">
                      {displayName(activeConv)}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                      <span>+{activeConv.phone}</span>
                      {liveWindow.isOpen ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                          Customer service window open · {formatRemainingWindow(liveWindow.remainingMs)} remaining
                        </span>
                      ) : liveWindow.state === 'NEVER_CONTACTED' ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                          Never contacted — template required
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                          24h window closed — template required
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setChatEditContact(buildChatContactPayload(activeConv))}
                    className="text-xs h-8"
                    title="Edit Contact"
                  >
                    <Pencil className="size-3.5 mr-1 text-slate-600" />
                    Edit
                  </Button>
                  <a
                    href={`tel:+${activeConv.phone}`}
                    className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white size-8 text-slate-600 hover:bg-slate-50"
                    title="Call"
                  >
                    <Phone className="size-3.5 text-[#16A34A]" />
                  </a>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleToggleStatus}
                    className="text-xs h-8"
                  >
                    <CheckCircle2 className="size-3.5 mr-1 text-[#16A34A]" />
                    {activeConv.status === 'CLOSED' ? 'Reopen' : 'Resolve'}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowDetails((v) => !v)}
                    className="h-8 px-2 text-slate-600"
                    title="Contact details"
                  >
                    {showDetails ? (
                      <PanelRightClose className="size-4" />
                    ) : (
                      <PanelRightOpen className="size-4" />
                    )}
                  </Button>
                </div>
              </div>

              {/* Message History */}
              <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
                {messages.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-400">
                    No messages yet in this conversation.
                  </div>
                ) : (
                  messages.map((msg, idx, arr) => {
                    const prev = idx > 0 ? arr[idx - 1] : null;
                    const curDateLabel = formatDateSeparator(msg.createdAt);
                    const prevDateLabel = prev ? formatDateSeparator(prev.createdAt) : null;
                    const showDateSep = curDateLabel && curDateLabel !== prevDateLabel;
                    const isOut = msg.direction === 'OUTBOUND';

                    return (
                      <React.Fragment key={msg.id}>
                        {showDateSep && (
                          <div className="flex justify-center my-2">
                            <span className="rounded-full bg-slate-200/70 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600">
                              {curDateLabel}
                            </span>
                          </div>
                        )}
                        <div className={`flex ${isOut ? 'justify-end' : 'justify-start'}`}>
                          <div
                            className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-xs sm:text-sm space-y-1 ${
                              isOut
                                ? 'bg-[#16A34A] text-white rounded-br-sm'
                                : 'bg-white text-slate-800 border border-slate-200 rounded-bl-sm'
                            }`}
                          >
                            {msg.templateName && (
                              <div
                                className={`text-[10px] font-semibold uppercase ${
                                  isOut ? 'text-emerald-100' : 'text-emerald-700'
                                }`}
                              >
                                Template: {msg.templateName}
                              </div>
                            )}

                            <WhatsAppMediaMessage
                              msg={msg}
                              isOut={isOut}
                              onAskResend={() => {
                                setComposerText(
                                  'Hi, could you please resend that attachment? It expired before we could download it.',
                                );
                                toast.success('Prepared resend request in composer');
                              }}
                            />

                            {msg.body &&
                              !(
                                ['image', 'document', 'video', 'audio', 'voice', 'sticker'].includes(
                                  String(msg.type || '').toLowerCase(),
                                ) && /^\[(IMAGE|DOCUMENT|VIDEO|AUDIO|VOICE|STICKER)\]/i.test(msg.body.trim())
                              ) && <p className="whitespace-pre-wrap break-words">{msg.body}</p>}

                            {msg.status === 'FAILED' && (
                              <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-rose-100 bg-rose-600/30 rounded px-2 py-1">
                                <span className="truncate">{msg.errorMessage || 'Failed to send'}</span>
                                <button
                                  type="button"
                                  onClick={() => handleRetry(msg.id)}
                                  className="font-bold underline shrink-0"
                                >
                                  Retry
                                </button>
                              </div>
                            )}

                            <div
                              className={`flex items-center justify-end gap-1 text-[10px] ${
                                isOut ? 'text-emerald-100' : 'text-slate-400'
                              }`}
                            >
                              <span>{formatTime(msg.sentAt || msg.createdAt)}</span>
                              {isOut && <DeliveryStatusIcon status={msg.status} />}
                            </div>
                          </div>
                        </div>
                      </React.Fragment>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Message Composer */}
              <div className="p-3 bg-white border-t border-slate-200 space-y-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  accept="image/jpeg,image/png,image/webp,application/pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,audio/mpeg,audio/aac,audio/ogg,audio/amr,audio/mp4,video/mp4,.3gp,.mov"
                  onChange={handleFileUpload}
                />

                {attachment && liveWindow.isOpen && (
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs text-emerald-800">
                    <div className="flex items-center gap-2 min-w-0">
                      {attachment.type === 'image' ? (
                        <ImageIcon className="size-4 shrink-0" />
                      ) : (
                        <FileIcon className="size-4 shrink-0" />
                      )}
                      <span className="truncate font-medium">{attachment.fileName}</span>
                    </div>
                    <button type="button" onClick={() => setAttachment(null)}>
                      <X className="size-4" />
                    </button>
                  </div>
                )}

                {!liveWindow.isOpen ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs font-medium text-amber-800">
                      <div className="flex items-center gap-1.5">
                        <Lock className="size-3.5 shrink-0" />
                        <span>
                          {liveWindow.state === 'NEVER_CONTACTED'
                            ? 'Customer has never messaged on WhatsApp. Only approved WhatsApp templates can be sent.'
                            : '24-hour customer service window is closed. Only approved WhatsApp templates can be sent.'}
                        </span>
                      </div>
                    </div>

                    {isOptInBlocked && (
                      <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <AlertCircle className="size-4 shrink-0 text-rose-600" />
                          <span>
                            WhatsApp opt-in is not recorded for this contact. Enable WhatsApp opt-in before sending business-initiated templates.
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setChatEditContact(buildChatContactPayload(activeConv))}
                          className="rounded-md border border-rose-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-rose-800 hover:bg-rose-100"
                        >
                          Edit Contact
                        </button>
                      </div>
                    )}

                    {approvedTemplates.length === 0 ? (
                      <div className="rounded-lg border border-amber-300 bg-white px-3 py-2.5 text-xs text-slate-700 flex flex-wrap items-center justify-between gap-2">
                        <span>
                          No approved WhatsApp templates available. An approved template must be configured in Meta WhatsApp Manager and synced before initiating conversations.
                        </span>
                        <a
                          href="/admin/sections/meta-templates"
                          className="rounded-md bg-[#16A34A] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#15803D]"
                        >
                          Manage Templates
                        </a>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={selectedTemplateId}
                          onChange={(e) => {
                            const nextId = e.target.value;
                            setSelectedTemplateId(nextId);
                            const nextTpl = approvedTemplates.find((t) => String(t.id) === String(nextId));
                            setTemplateVars(resolveCrmDefaultsForTemplate(nextTpl, activeConv));
                            setHeaderVars({});
                            setHeaderMediaUrl('');
                            setButtonVars({});
                          }}
                          className="h-9 flex-1 min-w-[200px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800"
                        >
                          <option value="">Select approved WhatsApp template...</option>
                          {approvedTemplates.map((tpl) => (
                            <option key={tpl.id} value={tpl.id}>
                              {tpl.name} ({tpl.category} • {tpl.language})
                            </option>
                          ))}
                        </select>
                        <Button
                          type="button"
                          size="sm"
                          disabled={sending || !canSendTemplate}
                          onClick={handleSend}
                          className="h-9 px-4 bg-[#16A34A] hover:bg-[#15803D] text-white text-xs"
                        >
                          <FileText className="size-3.5 mr-1.5" />
                          {sending ? 'Sending...' : 'Send Template'}
                        </Button>
                      </div>
                    )}

                    {selectedTemplate && (
                      <div className="space-y-2 pt-1">
                        {requiresHeaderMedia && (
                          <div>
                            <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                              {selectedTemplate.headerType} Header URL or Upload *
                            </label>
                            <div className="flex items-center gap-2">
                              <Input
                                value={headerMediaUrl}
                                onChange={(e) => setHeaderMediaUrl(e.target.value)}
                                placeholder={`https://... (${selectedTemplate.headerType.toLowerCase()} URL)`}
                                className="h-8 flex-1 text-xs bg-white border-slate-200"
                              />
                              <label className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50">
                                <Paperclip className="size-3" />
                                Upload
                                <input
                                  type="file"
                                  className="hidden"
                                  accept={
                                    selectedTemplate.headerType === 'IMAGE'
                                      ? 'image/*'
                                      : selectedTemplate.headerType === 'VIDEO'
                                        ? 'video/*'
                                        : '.pdf,.doc,.docx'
                                  }
                                  onChange={async (e) => {
                                    const file = e.target.files?.[0];
                                    e.target.value = '';
                                    if (!file) return;
                                    try {
                                      const uploaded = await uploadInboxMedia(file);
                                      if (uploaded?.url) {
                                        setHeaderMediaUrl(uploaded.url);
                                        toast.success(`Uploaded ${uploaded.fileName || 'header file'}`);
                                      }
                                    } catch (err) {
                                      toast.error(err?.response?.data?.message || 'Header upload failed');
                                    }
                                  }}
                                />
                              </label>
                            </div>
                          </div>
                        )}

                        {headerVarIndexes.length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {headerVarIndexes.map((idx) => (
                              <Input
                                key={`hdr-${idx}`}
                                value={headerVars[idx] || ''}
                                onChange={(e) =>
                                  setHeaderVars((prev) => ({ ...prev, [idx]: e.target.value }))
                                }
                                placeholder={`Header variable {{${idx}}} *`}
                                className="h-8 text-xs bg-white border-slate-200"
                              />
                            ))}
                          </div>
                        )}

                        {templateVarIndexes.length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {templateVarIndexes.map((idx) => {
                              const varLabel = selectedTemplate.variables?.[idx - 1];
                              return (
                                <Input
                                  key={idx}
                                  value={templateVars[idx] || ''}
                                  onChange={(e) =>
                                    setTemplateVars((prev) => ({ ...prev, [idx]: e.target.value }))
                                  }
                                  placeholder={
                                    varLabel
                                      ? `{{${idx}}} ${varLabel} *`
                                      : `Body variable {{${idx}}} *`
                                  }
                                  className="h-8 text-xs bg-white border-slate-200"
                                />
                              );
                            })}
                          </div>
                        )}

                        {dynamicButtonIndexes.length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {dynamicButtonIndexes.map(({ btn, idx }) => (
                              <Input
                                key={`btn-${idx}`}
                                value={buttonVars[idx] || ''}
                                onChange={(e) =>
                                  setButtonVars((prev) => ({ ...prev, [idx]: e.target.value }))
                                }
                                placeholder={`Button "${btn.text || 'URL'}" param *`}
                                className="h-8 text-xs bg-white border-slate-200"
                              />
                            ))}
                          </div>
                        )}

                        <div className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-700 whitespace-pre-wrap space-y-1.5">
                          <div>{renderTemplatePreview(selectedTemplate, templateVars)}</div>
                          {templateButtons.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-100">
                              {templateButtons.map((btn, idx) => (
                                <span
                                  key={idx}
                                  className="inline-flex items-center rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700"
                                >
                                  {btn.text || btn.type}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <form onSubmit={handleSend} className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={uploadingMedia || sending}
                      onClick={() => fileInputRef.current?.click()}
                      className="h-10 px-3 shrink-0"
                      title="Attach image, document, audio, or video"
                    >
                      <Paperclip className="size-4" />
                    </Button>
                    <Input
                      value={composerText}
                      onChange={(e) => setComposerText(e.target.value)}
                      placeholder="Type a message..."
                      className="h-10 flex-1 text-sm border-slate-200"
                      disabled={sending}
                    />
                    <Button
                      type="submit"
                      disabled={sending || uploadingMedia || (!composerText.trim() && !attachment)}
                      className="h-10 px-4 bg-[#16A34A] hover:bg-[#15803D] text-white shrink-0"
                    >
                      <Send className="size-4 mr-1.5" />
                      {sending ? 'Sending...' : 'Send'}
                    </Button>
                  </form>
                )}
              </div>
            </>
          ) : null}
        </div>

        {/* RIGHT PANEL: Collapsible Contact Details */}
        {showDetails && activeConv && (
          <div className="lg:col-span-3 border-l border-slate-200 bg-white p-4 overflow-y-auto space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Contact Details
              </h3>
              <button
                type="button"
                onClick={() => setShowDetails(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="space-y-1 text-xs border-b border-slate-100 pb-3">
              <div className="font-bold text-sm text-slate-900">{displayName(activeConv)}</div>
              <div className="text-slate-600">+{activeConv.phone}</div>
              {(activeConv.linkedCustomer?.email || activeConv.linkedLead?.email) && (
                <div className="text-slate-600 truncate">
                  {activeConv.linkedCustomer?.email || activeConv.linkedLead?.email}
                </div>
              )}
              {(activeConv.linkedLead || activeConv.linkedCustomer) && (
                <Link
                  href={activeConv.linkedLead ? '/admin/crm/leads' : '/admin/crm/customers'}
                  className="inline-flex items-center gap-1 pt-1 text-[11px] font-semibold text-[#16A34A] hover:underline"
                >
                  View CRM Record <ExternalLink className="size-3" />
                </Link>
              )}
              <div className="flex items-center gap-2 pt-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs flex-1"
                  onClick={() => setChatEditContact(buildChatContactPayload(activeConv))}
                >
                  <Pencil className="size-3 mr-1" />
                  Edit Contact
                </Button>
                {(activeConv.linkedContactId || activeConv.linkedContact?.id) && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs text-rose-600 border-rose-200 hover:bg-rose-50"
                    onClick={() => setChatDeleteContact(buildChatContactPayload(activeConv))}
                  >
                    <Trash2 className="size-3 mr-1" />
                    Delete
                  </Button>
                )}
              </div>
            </div>

            {/* Assigned Employee */}
            <div className="space-y-1.5 border-b border-slate-100 pb-3">
              <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <UserCheck className="size-3.5 text-[#16A34A]" />
                Assign Employee
              </label>
              <select
                value={activeConv.assignedEmployeeId || ''}
                onChange={(e) => handleAssign(e.target.value)}
                className="w-full h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700"
              >
                <option value="">Unassigned</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {`${emp.firstName || ''} ${emp.lastName || ''}`.trim() || emp.email}
                  </option>
                ))}
              </select>
            </div>

            {/* Tags */}
            <div className="space-y-2 border-b border-slate-100 pb-3">
              <div className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <Tag className="size-3.5 text-[#16A34A]" />
                Tags
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(activeConv.tags || []).map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800"
                  >
                    {tag}
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(tag)}
                      className="hover:text-rose-600"
                    >
                      <X className="size-3" />
                    </button>
                  </span>
                ))}
              </div>
              <form onSubmit={handleAddTag} className="flex items-center gap-1.5">
                <Input
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  placeholder="Add tag..."
                  className="h-8 text-xs flex-1"
                />
                <Button type="submit" size="sm" variant="outline" className="h-8 px-2.5 text-xs">
                  Add
                </Button>
              </form>
            </div>

            {/* Notes */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <StickyNote className="size-3.5 text-amber-600" />
                Notes
              </div>
              <form onSubmit={handleAddNote} className="space-y-1.5">
                <Input
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="Add internal note..."
                  className="h-8 text-xs"
                />
                <Button
                  type="submit"
                  size="sm"
                  disabled={savingNote || !noteInput.trim()}
                  className="w-full h-8 bg-[#16A34A] hover:bg-[#15803D] text-white text-xs"
                >
                  {savingNote ? 'Saving...' : 'Save Note'}
                </Button>
              </form>
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {(activeConv.notes || []).map((n) => (
                  <div
                    key={n.id}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-2 text-xs space-y-0.5"
                  >
                    <p className="text-slate-800 whitespace-pre-wrap">{n.content}</p>
                    <div className="text-[10px] text-slate-400">
                      {n.authorName || 'Agent'} • {formatTime(n.createdAt)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
      )}

      {/* New Chat Modal */}
      {newChatOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleStartChat}
            className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-md p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Start WhatsApp Chat</h3>
              <button type="button" onClick={() => setNewChatOpen(false)}>
                <X className="size-4 text-slate-500" />
              </button>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">WhatsApp Number *</label>
              <Input
                value={newChatPhone}
                onChange={(e) => setNewChatPhone(e.target.value)}
                placeholder="e.g. 919876543210"
                required
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Contact Name (optional)</label>
              <Input
                value={newChatName}
                onChange={(e) => setNewChatName(e.target.value)}
                placeholder="Customer or lead name"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setNewChatOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="bg-[#16A34A] hover:bg-[#15803D] text-white">
                Open Chat
              </Button>
            </div>
          </form>
        </div>
      )}

      <WhatsAppContactModal
        open={addContactOpen}
        employees={employees}
        onClose={() => setAddContactOpen(false)}
        onSaved={() => setContactsRefreshKey((k) => k + 1)}
      />

      <WhatsAppContactModal
        open={Boolean(chatEditContact)}
        initialContact={chatEditContact}
        employees={employees}
        onClose={() => setChatEditContact(null)}
        onSaved={async () => {
          setContactsRefreshKey((k) => k + 1);
          if (activeConv?.id) {
            await Promise.all([loadDetail(activeConv.id, true), loadList(true)]);
          }
        }}
      />

      <WhatsAppDeleteContactDialog
        open={Boolean(chatDeleteContact)}
        contact={chatDeleteContact}
        deleting={chatDeletingBusy}
        onCancel={() => !chatDeletingBusy && setChatDeleteContact(null)}
        onConfirm={handleConfirmChatDelete}
      />

      {convToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="rounded-full bg-rose-50 p-2 text-rose-600 shrink-0">
                <Trash2 className="size-4" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-sm font-bold text-slate-900">Delete Conversation?</h3>
                <p className="text-xs text-slate-600">
                  Are you sure you want to delete this chat with{' '}
                  <span className="font-semibold text-slate-800">{displayName(convToDelete)}</span> (+{convToDelete.phone})?
                  CRM Leads and Customers will remain intact.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={deletingConvBusy}
                onClick={() => setConvToDelete(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={deletingConvBusy}
                onClick={handleConfirmDeleteConversation}
                className="bg-rose-600 hover:bg-rose-700 text-white"
              >
                {deletingConvBusy ? 'Deleting...' : 'Delete Chat'}
              </Button>
            </div>
          </div>
        </div>
      )}

      <WhatsAppCsvImportModal
        open={csvImportOpen}
        onClose={() => setCsvImportOpen(false)}
        onImported={() => setContactsRefreshKey((k) => k + 1)}
      />

      {avatarPreviewOpen && activeConv && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setAvatarPreviewOpen(false)}
        >
          <div
            className="w-full max-w-xs rounded-2xl border border-slate-200 bg-white shadow-xl p-5 flex flex-col items-center text-center space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <ContactAvatar
              src={activeConv.profilePictureUrl}
              name={displayName(activeConv)}
              sizeClass="size-24"
              textClass="text-2xl"
            />
            <div className="space-y-0.5 min-w-0 w-full">
              <h3 className="text-base font-bold text-slate-900 truncate">
                {displayName(activeConv)}
              </h3>
              <p className="text-xs text-slate-500">+{activeConv.phone}</p>
            </div>
            {!activeConv.profilePictureUrl && (
              <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                WhatsApp Cloud API does not provide external contacts&apos; WhatsApp profile photos; displaying initials fallback.
              </p>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setAvatarPreviewOpen(false)}
              className="w-full"
            >
              Close
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
