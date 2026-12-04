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
  Link2,
  X,
  Image as ImageIcon,
  File as FileIcon,
  Lock,
  Unlock,
  MessageSquare,
  Smile,
  Phone,
  Tag,
  StickyNote,
  Archive,
  CheckCircle2,
  MailOpen,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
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
  linkInboxCrm,
  getInboxConnection,
  markInboxUnread,
  autoAssignInboxConversation,
  addInboxTag,
  removeInboxTag,
  addInboxNote,
  listApprovedInboxTemplates,
  searchInboxCrm,
  uploadInboxMedia,
  listInboxEmployees,
} from './whatsapp-inbox-api';

const FILTERS = [
  { key: 'OPEN', label: 'Open' },
  { key: 'UNASSIGNED', label: 'Unassigned' },
  { key: 'ASSIGNED_TO_ME', label: 'Assigned to Me' },
  { key: 'ALL', label: 'All' },
  { key: 'UNREAD', label: 'Unread' },
  { key: 'RESOLVED', label: 'Resolved' },
  { key: 'ARCHIVED', label: 'Archived' },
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
  const [filterEmployeeId, setFilterEmployeeId] = React.useState('');
  const [selectedPhoneNumberId, setSelectedPhoneNumberId] = React.useState('');
  const [dateFrom, setDateFrom] = React.useState('');
  const [tagInput, setTagInput] = React.useState('');
  const [showAllTags, setShowAllTags] = React.useState(false);
  const [noteInput, setNoteInput] = React.useState('');
  const [savingNote, setSavingNote] = React.useState(false);
  const [search, setSearch] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');
  const [page, setPage] = React.useState(1);
  const [meta, setMeta] = React.useState({ total: 0, totalPages: 1 });
  const [loadingList, setLoadingList] = React.useState(true);

  const [selectedId, setSelectedId] = React.useState(null);
  const [activeConv, setActiveConv] = React.useState(null);
  const [loadingDetail, setLoadingDetail] = React.useState(false);
  const [showDetails, setShowDetails] = React.useState(true);

  const [composerText, setComposerText] = React.useState('');
  const [messageType, setMessageType] = React.useState('text'); // 'text' | 'template' | 'image' | 'document' | 'video' | 'audio'
  const [selectedTemplateId, setSelectedTemplateId] = React.useState('');
  const [templateVars, setTemplateVars] = React.useState({});
  const [attachment, setAttachment] = React.useState(null);
  const [uploadingMedia, setUploadingMedia] = React.useState(false);
  const [sending, setSending] = React.useState(false);

  const [templateModalOpen, setTemplateModalOpen] = React.useState(false);
  const [approvedTemplates, setApprovedTemplates] = React.useState([]);
  const [templateSearch, setTemplateSearch] = React.useState('');

  const [employees, setEmployees] = React.useState([]);
  const [connection, setConnection] = React.useState(null);
  const [emojiOpen, setEmojiOpen] = React.useState(false);
  const [newChatOpen, setNewChatOpen] = React.useState(false);
  const [newChatPhone, setNewChatPhone] = React.useState('');
  const [newChatName, setNewChatName] = React.useState('');

  const [linkModalOpen, setLinkModalOpen] = React.useState(false);
  const [crmQuery, setCrmQuery] = React.useState('');
  const [crmResults, setCrmResults] = React.useState({ leads: [], customers: [] });

  const fileInputRef = React.useRef(null);
  const messagesEndRef = React.useRef(null);

  React.useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const loadList = React.useCallback(async (silent = false) => {
    if (!silent) setLoadingList(true);
    try {
      const res = await listInboxConversations({
        filter,
        assignedEmployeeId: filterEmployeeId || undefined,
        phoneNumberId: selectedPhoneNumberId || undefined,
        dateFrom: dateFrom || undefined,
        search: debouncedSearch.trim() || undefined,
        page,
        limit: 25,
      });
      setConversations(res.items || []);
      setMeta(res.meta || { total: 0, totalPages: 1 });
      setCounts(res.meta?.counts || {});
    } catch (err) {
      if (!silent) toast.error(err?.response?.data?.message || 'Failed to load conversations');
    } finally {
      if (!silent) setLoadingList(false);
    }
  }, [filter, filterEmployeeId, selectedPhoneNumberId, dateFrom, debouncedSearch, page]);

  const loadDetail = React.useCallback(async (id, silent = false) => {
    if (!id) return;
    if (!silent) setLoadingDetail(true);
    try {
      const detail = await getInboxConversation(id);
      setActiveConv(detail);
      if (!silent && detail?.unreadCount > 0) {
        await markInboxRead(id);
        setConversations((prev) =>
          prev.map((c) => (c.id === id ? { ...c, unreadCount: 0 } : c)),
        );
      }
    } catch (err) {
      if (!silent) toast.error(err?.response?.data?.message || 'Failed to load messages');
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
    if (selectedId) loadDetail(selectedId);
  }, [selectedId, loadDetail]);

  React.useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeConv?.messages?.length]);

  // Efficient visibility-aware 5-second polling for real-time incoming messages & statuses
  React.useEffect(() => {
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      loadList(true);
      if (selectedId) loadDetail(selectedId, true);
    }, 5000);
    return () => clearInterval(interval);
  }, [loadList, loadDetail, selectedId]);

  React.useEffect(() => {
    if (!activeConv) return;
    if (!activeConv.isWindowOpen) {
      setMessageType('template');
      setAttachment(null);
    } else if (messageType === 'template' && activeConv.id !== selectedId) {
      setMessageType('text');
    }
  }, [activeConv?.id, activeConv?.isWindowOpen]);

  const MESSAGE_TYPE_OPTIONS = [
    { value: 'text', label: 'Text Message', requiresWindow: true },
    { value: 'template', label: 'WhatsApp Template', requiresWindow: false },
    { value: 'image', label: 'Image', requiresWindow: true },
    { value: 'document', label: 'Document', requiresWindow: true },
    { value: 'video', label: 'Video', requiresWindow: true },
    { value: 'audio', label: 'Audio', requiresWindow: true },
  ];

  const ACCEPT_BY_TYPE = {
    image: 'image/jpeg,image/png,image/webp',
    document: 'application/pdf,.doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    video: 'video/mp4',
    audio: 'audio/mpeg,audio/ogg,audio/mp4',
  };

  const selectedTemplate = React.useMemo(
    () => approvedTemplates.find((t) => String(t.id) === String(selectedTemplateId)) || null,
    [approvedTemplates, selectedTemplateId],
  );

  const templateVarIndexes = React.useMemo(() => {
    if (!selectedTemplate) return [];
    const text = `${selectedTemplate.headerType === 'TEXT' ? selectedTemplate.headerContent || '' : ''} ${selectedTemplate.body || ''}`;
    const matches = [...text.matchAll(/\{\{(\d+)\}\}/g)].map((m) => Number(m[1]));
    const maxIdx = Math.max(0, ...matches, Array.isArray(selectedTemplate.variables) ? selectedTemplate.variables.length : 0);
    return Array.from({ length: maxIdx }, (_, i) => i + 1);
  }, [selectedTemplate]);

  const renderTemplatePreview = (tpl, varsMap) => {
    if (!tpl) return '';
    let out = String(tpl.body || '');
    for (const idx of templateVarIndexes) {
      const val = String(varsMap[idx] || '').trim();
      out = out.replaceAll(`{{${idx}}}`, val || `{{${idx}}}`);
    }
    return out;
  };

  const handleSend = async (e) => {
    e?.preventDefault();
    if (!activeConv || sending) return;

    if (messageType === 'template') {
      if (!selectedTemplate) {
        toast.error('Please select an approved WhatsApp template');
        return;
      }
      await handleSendTemplate(
        selectedTemplate,
        templateVarIndexes.map((idx) => String(templateVars[idx] || '').trim()),
      );
      return;
    }

    if (!activeConv.isWindowOpen) {
      setMessageType('template');
      toast.error('24-hour customer service window is closed. Only approved WhatsApp templates can be sent.');
      return;
    }

    if (messageType === 'text' && !composerText.trim()) return;
    if (['image', 'document', 'video', 'audio'].includes(messageType) && !attachment) {
      toast.error(`Please upload a ${messageType} file first.`);
      return;
    }

    setSending(true);
    try {
      await sendInboxMessage(activeConv.id, {
        type: attachment ? attachment.type : 'text',
        text: messageType === 'audio' ? undefined : (composerText.trim() || undefined),
        mediaUrl: attachment?.url,
        mediaMimeType: attachment?.mimeType,
        fileName: attachment?.fileName,
      });
      setComposerText('');
      setAttachment(null);
      await Promise.all([loadDetail(activeConv.id, true), loadList(true)]);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not send message');
    } finally {
      setSending(false);
    }
  };

  const handleSendTemplate = async (tpl, paramsList = []) => {
    if (!activeConv || sending) return;
    setSending(true);
    try {
      await sendInboxMessage(activeConv.id, {
        type: 'template',
        templateId: tpl.id,
        templateName: tpl.templateName,
        templateLanguage: tpl.language,
        templateParameters: paramsList,
      });
      setTemplateModalOpen(false);
      setTemplateVars({});
      toast.success(`Template "${tpl.name}" sent`);
      await Promise.all([loadDetail(activeConv.id, true), loadList(true)]);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not send template');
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
    if (file.size > 16 * 1024 * 1024) {
      toast.error('File exceeds WhatsApp 16 MB limit');
      return;
    }
    setUploadingMedia(true);
    try {
      const uploaded = await uploadInboxMedia(file);
      setAttachment(uploaded);
      if (['image', 'document', 'video', 'audio'].includes(uploaded?.type)) {
        setMessageType(uploaded.type);
      }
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

  const handleUpdateStatus = async (nextStatus) => {
    if (!activeConv) return;
    try {
      await updateInboxStatus(activeConv.id, nextStatus);
      toast.success(`Conversation marked ${nextStatus.toLowerCase()}`);
      await Promise.all([loadDetail(activeConv.id, true), loadList(true)]);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Status update failed');
    }
  };

  const handleMarkUnread = async () => {
    if (!activeConv) return;
    try {
      await markInboxUnread(activeConv.id);
      toast.success('Marked as unread');
      await loadList(true);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not mark unread');
    }
  };

  const handleAutoAssign = async () => {
    if (!activeConv) return;
    try {
      await autoAssignInboxConversation(activeConv.id);
      toast.success('Conversation auto-assigned');
      await Promise.all([loadDetail(activeConv.id, true), loadList(true)]);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Auto-assign failed');
    }
  };

  const handleAddTag = async (e) => {
    e?.preventDefault();
    if (!activeConv || !tagInput.trim()) return;
    try {
      await addInboxTag(activeConv.id, tagInput.trim());
      setTagInput('');
      await Promise.all([loadDetail(activeConv.id, true), loadList(true)]);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not add tag');
    }
  };

  const handleRemoveTag = async (tag) => {
    if (!activeConv) return;
    try {
      await removeInboxTag(activeConv.id, tag);
      await Promise.all([loadDetail(activeConv.id, true), loadList(true)]);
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
      toast.success('Internal note saved');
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

  const handleSearchCrm = async (q) => {
    setCrmQuery(q);
    try {
      const res = await searchInboxCrm(q);
      setCrmResults(res);
    } catch {
      // ignore
    }
  };

  const handleLinkCrm = async ({ leadId, customerId }) => {
    if (!activeConv) return;
    try {
      await linkInboxCrm(activeConv.id, { leadId, customerId });
      setLinkModalOpen(false);
      toast.success('CRM record linked');
      await Promise.all([loadDetail(activeConv.id, true), loadList(true)]);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not link CRM record');
    }
  };

  const filteredTemplates = approvedTemplates.filter((t) => {
    if (!templateSearch.trim()) return true;
    const q = templateSearch.toLowerCase();
    return (
      String(t.name || '').toLowerCase().includes(q) ||
      String(t.templateName || '').toLowerCase().includes(q) ||
      String(t.body || '').toLowerCase().includes(q)
    );
  });

  const displayName = (conv) =>
    conv?.profileName ||
    conv?.linkedCustomer?.companyName ||
    conv?.linkedCustomer?.name ||
    conv?.linkedLead?.companyName ||
    conv?.linkedLead?.title ||
    conv?.phone ||
    'WhatsApp Contact';

  return (
    <div className="space-y-4">
      {/* Top Meta Templates / Inbox Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-2">
          <Link
            href="/admin/sections/meta-templates"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            WhatsApp Templates
          </Link>
          <Link
            href="/admin/sections/meta-inbox"
            className="inline-flex items-center gap-2 rounded-xl bg-[#16A34A] px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-sm"
          >
            <MessageSquare className="size-4" />
            Inbox
          </Link>
        </div>

        <div className="flex items-center gap-2">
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

      {/* Connected WhatsApp Business Number Bar */}
      {connection && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs shadow-2xs">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
              <Phone className="size-3.5 text-[#16A34A]" />
              {connection.businessName || 'WhatsApp Business'}
            </span>
            {connection.displayPhoneNumber && (
              <span className="text-slate-600 font-medium">
                Number: {connection.displayPhoneNumber}
              </span>
            )}
            {connection.wabaId && (
              <span className="text-slate-500">
                WABA ID: <span className="font-mono text-slate-700">{connection.wabaId}</span>
              </span>
            )}
            {Array.isArray(connection.accounts) && connection.accounts.length > 1 && (
              <select
                value={selectedPhoneNumberId}
                onChange={(e) => {
                  setSelectedPhoneNumberId(e.target.value);
                  setPage(1);
                }}
                className="h-7 rounded-lg border border-slate-200 bg-slate-50 px-2 text-[11px] font-medium text-slate-700"
              >
                <option value="">All Connected Numbers ({connection.accounts.length})</option>
                {connection.accounts.map((acc) => (
                  <option key={acc.phoneNumberId} value={acc.phoneNumberId}>
                    {acc.verifiedName || acc.wabaName || 'WABA'} • {acc.displayPhoneNumber || acc.phoneNumberId}
                  </option>
                ))}
              </select>
            )}
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
              connection.connected
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-rose-50 text-rose-700 border border-rose-200'
            }`}
          >
            <span
              className={`size-1.5 rounded-full ${
                connection.connected ? 'bg-emerald-500' : 'bg-rose-500'
              }`}
            />
            {connection.connected ? 'Connected' : 'Not Connected'}
          </span>
        </div>
      )}

      {/* Responsive 3-Pane WhatsApp Business Inbox */}
      <div className="grid grid-cols-1 lg:grid-cols-12 rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden min-h-[640px] lg:h-[calc(100vh-220px)]">
        {/* LEFT PANEL: Conversation List */}
        <div
          className={`lg:col-span-4 xl:col-span-3 border-r border-slate-200 flex flex-col min-h-0 ${
            selectedId ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="p-3 border-b border-slate-100 space-y-2.5 bg-slate-50/50">
            <div className="relative">
              <Search className="size-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search name, phone, message..."
                className="pl-9 h-9 text-xs bg-white border-slate-200"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
              {FILTERS.map((f) => {
                const countKey =
                  f.key === 'ASSIGNED_TO_ME'
                    ? 'assignedToMe'
                    : f.key.toLowerCase();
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
                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {f.label}
                    {typeof cnt === 'number' ? ` (${cnt})` : ''}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-1.5">
              <select
                value={filterEmployeeId}
                onChange={(e) => {
                  setFilterEmployeeId(e.target.value);
                  setPage(1);
                }}
                className="h-7 flex-1 rounded-lg border border-slate-200 bg-white px-2 text-[11px] text-slate-700"
              >
                <option value="">All Employees</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {`${emp.firstName || ''} ${emp.lastName || ''}`.trim() || emp.email}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  setPage(1);
                }}
                className="h-7 rounded-lg border border-slate-200 bg-white px-2 text-[11px] text-slate-700"
                title="Filter conversations from date"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {loadingList ? (
              <div className="p-6 text-center text-xs text-slate-500">Loading conversations...</div>
            ) : conversations.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <MessageSquare className="size-8 text-slate-300 mx-auto" />
                <p className="text-xs font-medium text-slate-600">No conversations found</p>
                <p className="text-[11px] text-slate-400">
                  Incoming WhatsApp messages or new chats will appear here.
                </p>
              </div>
            ) : (
              conversations.map((conv) => {
                const isSelected = conv.id === selectedId;
                const name = displayName(conv);
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => setSelectedId(conv.id)}
                    className={`w-full text-left p-3 flex items-start gap-3 transition-colors hover:bg-emerald-50/40 ${
                      isSelected ? 'bg-emerald-50/80 border-l-4 border-l-[#16A34A]' : ''
                    }`}
                  >
                    <div className="relative shrink-0 size-10 rounded-full bg-emerald-100 text-[#16A34A] font-bold text-sm flex items-center justify-center">
                      {String(name[0] || 'W').toUpperCase()}
                      {conv.isWindowOpen && (
                        <span
                          className="absolute -bottom-0.5 -right-0.5 size-3 rounded-full bg-[#16A34A] ring-2 ring-white"
                          title="24h service window open"
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 truncate">{name}</span>
                        <span className="text-[10px] text-slate-400 shrink-0">
                          {formatTime(conv.lastMessageAt)}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">{conv.phone}</div>
                      <div className="flex items-center justify-between gap-2 mt-1">
                        <span className="text-[11px] text-slate-600 truncate flex items-center gap-1">
                          {conv.lastMessageDirection === 'OUTBOUND' && (
                            <DeliveryStatusIcon status={conv.lastMessageStatus} />
                          )}
                          <span className="truncate">{conv.lastMessagePreview || 'No messages yet'}</span>
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          {conv.unreadCount > 0 && (
                            <span className="rounded-full bg-[#16A34A] text-white text-[10px] font-bold px-1.5 py-0.5 min-w-[18px] text-center">
                              {conv.unreadCount}
                            </span>
                          )}
                          <span
                            className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${
                              conv.status === 'RESOLVED'
                                ? 'bg-sky-50 text-sky-700'
                                : conv.status === 'ARCHIVED' || conv.status === 'CLOSED'
                                ? 'bg-slate-100 text-slate-500'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {conv.status}
                          </span>
                        </div>
                      </div>
                      {(conv.assignedEmployee || (Array.isArray(conv.tags) && conv.tags.length > 0)) && (
                        <div className="flex flex-wrap items-center gap-1 mt-1.5">
                          {conv.assignedEmployee && (
                            <span className="rounded bg-slate-100 text-slate-600 px-1.5 py-0.5 text-[9px] font-medium">
                              {`${conv.assignedEmployee.firstName || ''} ${conv.assignedEmployee.lastName || ''}`.trim() ||
                                conv.assignedEmployee.email}
                            </span>
                          )}
                          {(conv.tags || []).slice(0, 2).map((tg) => (
                            <span
                              key={tg}
                              className="rounded bg-emerald-50 text-emerald-700 px-1.5 py-0.5 text-[9px] font-medium"
                            >
                              #{tg}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </button>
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
                Page {page} / {meta.totalPages}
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

        {/* MIDDLE PANEL: Chat Window */}
        <div
          className={`${
            showDetails ? 'lg:col-span-5 xl:col-span-6' : 'lg:col-span-8 xl:col-span-9'
          } flex flex-col min-h-0 bg-[#F8FAFC] ${selectedId ? 'flex' : 'hidden lg:flex'}`}
        >
          {!activeConv ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-500 space-y-2">
              <div className="size-14 rounded-full bg-emerald-50 text-[#16A34A] flex items-center justify-center">
                <MessageSquare className="size-7" />
              </div>
              <p className="text-sm font-semibold text-slate-800">Select a WhatsApp conversation</p>
              <p className="text-xs text-slate-500 max-w-sm">
                View real-time customer messages, send approved WhatsApp templates, or reply within the 24-hour service window.
              </p>
            </div>
          ) : (
            <>
              {/* Chat Header */}
              <div className="px-4 py-3 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(null);
                      setActiveConv(null);
                    }}
                    className="lg:hidden p-1.5 rounded-lg hover:bg-slate-100 text-slate-600"
                    aria-label="Back to conversations"
                  >
                    <ArrowLeft className="size-4" />
                  </button>
                  <div className="size-9 rounded-full bg-emerald-100 text-[#16A34A] font-bold text-xs flex items-center justify-center shrink-0">
                    {String(displayName(activeConv)[0] || 'W').toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900 truncate">
                      {displayName(activeConv)}
                    </div>
                    <div className="text-[11px] text-slate-500 flex items-center gap-2">
                      <span>+{activeConv.phone}</span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          activeConv.isWindowOpen
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {activeConv.isWindowOpen ? (
                          <>
                            <Unlock className="size-2.5" /> 24h Window Open
                          </>
                        ) : (
                          <>
                            <Lock className="size-2.5" /> Template Required
                          </>
                        )}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <a
                    href={`tel:+${activeConv.phone}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 h-8 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    title="Call customer"
                  >
                    <Phone className="size-3.5 text-[#16A34A]" />
                    <span className="hidden sm:inline">Call</span>
                  </a>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleMarkUnread}
                    className="text-xs h-8 px-2.5"
                    title="Mark as unread"
                  >
                    <MailOpen className="size-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      handleUpdateStatus(activeConv.status === 'RESOLVED' ? 'OPEN' : 'RESOLVED')
                    }
                    className="text-xs h-8"
                  >
                    <CheckCircle2 className="size-3.5 mr-1 text-[#16A34A]" />
                    {activeConv.status === 'RESOLVED' ? 'Reopen' : 'Resolve'}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      handleUpdateStatus(activeConv.status === 'ARCHIVED' ? 'OPEN' : 'ARCHIVED')
                    }
                    className="text-xs h-8 px-2.5"
                    title={activeConv.status === 'ARCHIVED' ? 'Unarchive' : 'Archive conversation'}
                  >
                    <Archive className="size-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowDetails((v) => !v)}
                    className="h-8 px-2 text-slate-600"
                    title="Toggle customer details"
                  >
                    {showDetails ? (
                      <PanelRightClose className="size-4" />
                    ) : (
                      <PanelRightOpen className="size-4" />
                    )}
                  </Button>
                </div>
              </div>

              {/* Chat History */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {loadingDetail && (
                  <div className="text-center text-xs text-slate-400">Loading messages...</div>
                )}
                {(activeConv.messages || []).map((msg, idx, arr) => {
                  const prev = idx > 0 ? arr[idx - 1] : null;
                  const curDateLabel = formatDateSeparator(msg.createdAt);
                  const prevDateLabel = prev ? formatDateSeparator(prev.createdAt) : null;
                  const showDateSep = curDateLabel && curDateLabel !== prevDateLabel;
                  const isOut = msg.direction === 'OUTBOUND';

                  return (
                    <React.Fragment key={msg.id}>
                      {showDateSep && (
                        <div className="flex justify-center my-2">
                          <span className="rounded-full bg-slate-200/70 px-3 py-0.5 text-[10px] font-semibold text-slate-600">
                            {curDateLabel}
                          </span>
                        </div>
                      )}
                      <div className={`flex ${isOut ? 'justify-end' : 'justify-start'}`}>
                        <div
                          className={`max-w-[78%] rounded-2xl px-3.5 py-2.5 shadow-2xs text-xs sm:text-sm space-y-1.5 ${
                            isOut
                              ? 'bg-[#16A34A] text-white rounded-br-sm'
                              : 'bg-white text-slate-800 border border-slate-200 rounded-bl-sm'
                          }`}
                        >
                          {msg.templateName && (
                            <div
                              className={`text-[10px] font-semibold uppercase tracking-wide ${
                                isOut ? 'text-emerald-100' : 'text-emerald-700'
                              }`}
                            >
                              Template: {msg.templateName}
                            </div>
                          )}

                          {msg.mediaUrl && msg.type === 'image' && (
                            <a href={msg.mediaUrl} target="_blank" rel="noreferrer" className="block">
                              <img
                                src={msg.mediaUrl}
                                alt={msg.fileName || 'Attachment'}
                                className="max-h-56 rounded-lg object-cover border border-black/10"
                              />
                            </a>
                          )}

                          {msg.mediaUrl && msg.type !== 'image' && (
                            <a
                              href={msg.mediaUrl}
                              target="_blank"
                              rel="noreferrer"
                              className={`flex items-center gap-2 rounded-lg p-2 text-xs font-medium ${
                                isOut ? 'bg-emerald-700/40 text-white' : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              <FileIcon className="size-4 shrink-0" />
                              <span className="truncate">{msg.fileName || `${msg.type} attachment`}</span>
                            </a>
                          )}

                          {msg.body && <p className="whitespace-pre-wrap break-words">{msg.body}</p>}

                          {msg.status === 'FAILED' && (
                            <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-rose-100 bg-rose-600/30 rounded px-2 py-1">
                              <span className="truncate">
                                {msg.errorMessage || 'Delivery failed'}
                              </span>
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
                            {msg.sentByName && isOut && (
                              <span className="mr-1 opacity-80">{msg.sentByName}</span>
                            )}
                            <span>{formatTime(msg.sentAt || msg.createdAt)}</span>
                            {isOut && <DeliveryStatusIcon status={msg.status} />}
                          </div>
                        </div>
                      </div>
                    </React.Fragment>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              {/* Message Composer */}
              <div className="p-3 bg-white border-t border-slate-200 space-y-2.5">
                {/* Message Type Selector Row */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <label htmlFor="inbox-message-type" className="text-[11px] font-semibold text-slate-600">
                      Message Type
                    </label>
                    <select
                      id="inbox-message-type"
                      value={messageType}
                      onChange={(e) => {
                        const nextType = e.target.value;
                        setMessageType(nextType);
                        if (nextType === 'text' || nextType === 'template') {
                          setAttachment(null);
                        } else if (attachment && attachment.type !== nextType) {
                          setAttachment(null);
                        }
                      }}
                      className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20"
                    >
                      {MESSAGE_TYPE_OPTIONS.map((opt) => {
                        const disabled = opt.requiresWindow && !activeConv.isWindowOpen;
                        return (
                          <option key={opt.value} value={opt.value} disabled={disabled}>
                            {opt.label}{disabled ? ' (24h Window Closed)' : ''}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  {!activeConv.isWindowOpen && (
                    <span className="text-[11px] font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1">
                      24-hour customer service window is closed. Only approved WhatsApp templates can be sent.
                    </span>
                  )}
                </div>

                {/* Hidden File Input */}
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  accept={
                    ACCEPT_BY_TYPE[messageType] ||
                    'image/jpeg,image/png,image/webp,application/pdf,.doc,.docx,audio/mpeg,audio/ogg,audio/mp4,video/mp4'
                  }
                  onChange={handleFileUpload}
                />

                {/* Attachment Preview Chip */}
                {attachment && messageType !== 'template' && (
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs text-emerald-800">
                    <div className="flex items-center gap-2 min-w-0">
                      {attachment.type === 'image' ? (
                        <ImageIcon className="size-4 shrink-0" />
                      ) : (
                        <FileIcon className="size-4 shrink-0" />
                      )}
                      <span className="truncate font-medium">
                        {attachment.fileName} ({attachment.type})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAttachment(null)}
                      className="text-emerald-700 hover:text-emerald-900"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                )}

                {/* Dynamic Composer by Selected Message Type */}
                {messageType === 'template' ? (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={selectedTemplateId}
                        onChange={(e) => {
                          setSelectedTemplateId(e.target.value);
                          setTemplateVars({});
                        }}
                        className="h-9 flex-1 min-w-[200px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800"
                      >
                        <option value="">Select an approved WhatsApp template...</option>
                        {approvedTemplates.map((tpl) => (
                          <option key={tpl.id} value={tpl.id}>
                            {tpl.name} ({tpl.category} • {tpl.language})
                          </option>
                        ))}
                      </select>
                      {selectedTemplate && (
                        <div className="flex items-center gap-1.5">
                          <span className="rounded-full bg-emerald-100 text-emerald-800 px-2.5 py-0.5 text-[10px] font-bold">
                            {selectedTemplate.category}
                          </span>
                          <span className="rounded-full bg-slate-200 text-slate-700 px-2.5 py-0.5 text-[10px] font-semibold">
                            {selectedTemplate.language}
                          </span>
                        </div>
                      )}
                    </div>

                    {selectedTemplate && (
                      <>
                        {templateVarIndexes.length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {templateVarIndexes.map((idx) => (
                              <Input
                                key={idx}
                                value={templateVars[idx] || ''}
                                onChange={(e) =>
                                  setTemplateVars((prev) => ({ ...prev, [idx]: e.target.value }))
                                }
                                placeholder={`Variable {{${idx}}}`}
                                className="h-8 text-xs bg-white border-slate-200"
                              />
                            ))}
                          </div>
                        )}

                        <div className="rounded-lg border border-emerald-200 bg-white p-2.5 text-xs space-y-1">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                            Template Preview
                          </div>
                          {selectedTemplate.headerType && selectedTemplate.headerType !== 'NONE' && (
                            <div className="text-[11px] font-semibold text-slate-700">
                              [{selectedTemplate.headerType}] {selectedTemplate.headerContent || ''}
                            </div>
                          )}
                          <p className="text-slate-800 whitespace-pre-wrap">
                            {renderTemplatePreview(selectedTemplate, templateVars)}
                          </p>
                          {selectedTemplate.footer && (
                            <div className="text-[11px] text-slate-500 pt-0.5">{selectedTemplate.footer}</div>
                          )}
                          {Array.isArray(selectedTemplate.buttons) && selectedTemplate.buttons.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {selectedTemplate.buttons.map((b, bi) => (
                                <span
                                  key={bi}
                                  className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800"
                                >
                                  {b.text || b.title || b.type}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </>
                    )}

                    <div className="flex justify-end">
                      <Button
                        type="button"
                        disabled={sending || !selectedTemplate}
                        onClick={handleSend}
                        className="h-9 px-4 bg-[#16A34A] hover:bg-[#15803D] text-white text-xs"
                      >
                        <Send className="size-3.5 mr-1.5" />
                        {sending ? 'Sending...' : 'Send Template'}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSend} className="flex items-center gap-2">
                    {['image', 'document', 'video', 'audio'].includes(messageType) ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={uploadingMedia || sending}
                        onClick={() => fileInputRef.current?.click()}
                        className="h-10 px-3 shrink-0"
                      >
                        <Paperclip className="size-4 mr-1.5" />
                        {uploadingMedia
                          ? 'Uploading...'
                          : attachment
                          ? `Replace ${messageType}`
                          : `Upload ${messageType.charAt(0).toUpperCase() + messageType.slice(1)}`}
                      </Button>
                    ) : (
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
                    )}

                    {messageType !== 'audio' ? (
                      <div className="relative flex-1 flex items-center gap-1.5">
                        {emojiOpen && (
                          <div className="absolute bottom-12 left-0 z-20 flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-2 shadow-lg w-60">
                            {['😀', '🙏', '👍', '🎉', '✅', '📞', '📄', '💼', '🚀', '❤️', '👋', '✨'].map((em) => (
                              <button
                                key={em}
                                type="button"
                                onClick={() => {
                                  setComposerText((prev) => `${prev}${em}`);
                                  setEmojiOpen(false);
                                }}
                                className="size-8 rounded-lg hover:bg-slate-100 text-base flex items-center justify-center"
                              >
                                {em}
                              </button>
                            ))}
                          </div>
                        )}
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={sending}
                          onClick={() => setEmojiOpen((v) => !v)}
                          className="h-10 px-2.5 shrink-0"
                          title="Insert emoji"
                        >
                          <Smile className="size-4 text-slate-600" />
                        </Button>
                        <Input
                          value={composerText}
                          onChange={(e) => setComposerText(e.target.value)}
                          placeholder={
                            messageType === 'text'
                              ? 'Type a WhatsApp reply...'
                              : `Add optional ${messageType} caption...`
                          }
                          className="h-10 flex-1 text-sm border-slate-200"
                          disabled={sending}
                        />
                      </div>
                    ) : (
                      <div className="flex-1 text-xs text-slate-500 px-2">
                        {attachment
                          ? 'Audio ready to send'
                          : 'Upload an MP3, OGG, or MP4 audio file (max 16 MB)'}
                      </div>
                    )}

                    <Button
                      type="submit"
                      disabled={
                        sending ||
                        uploadingMedia ||
                        (messageType === 'text' ? !composerText.trim() && !attachment : !attachment)
                      }
                      className="h-10 px-4 bg-[#16A34A] hover:bg-[#15803D] text-white shrink-0"
                    >
                      <Send className="size-4 mr-1.5" />
                      {sending ? 'Sending...' : 'Send'}
                    </Button>
                  </form>
                )}
              </div>
            </>
          )}
        </div>

        {/* RIGHT PANEL: Collapsible Customer & CRM Details */}
        {showDetails && activeConv && (
          <div className="lg:col-span-3 border-l border-slate-200 bg-white p-4 overflow-y-auto space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Customer Details
              </h3>
              <button
                type="button"
                onClick={() => setShowDetails(false)}
                className="lg:hidden text-slate-400 hover:text-slate-600"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 p-3 space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="font-bold text-sm text-slate-900 truncate">{displayName(activeConv)}</div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    activeConv.optInStatus !== false
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-rose-50 text-rose-700'
                  }`}
                >
                  {activeConv.optInStatus !== false ? 'Opted In' : 'Opted Out'}
                </span>
              </div>
              <div className="text-slate-600">WhatsApp: +{activeConv.phone}</div>
              {activeConv.waUserId && (
                <div className="text-slate-500 font-mono text-[11px]">WA ID: {activeConv.waUserId}</div>
              )}
              {(activeConv.linkedCustomer?.email || activeConv.linkedLead?.email) && (
                <div className="text-slate-600 truncate">
                  Email: {activeConv.linkedCustomer?.email || activeConv.linkedLead?.email}
                </div>
              )}
            </div>

            {/* Assignment */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <UserCheck className="size-3.5 text-[#16A34A]" />
                  Assigned Employee
                </label>
                <button
                  type="button"
                  onClick={handleAutoAssign}
                  className="text-[11px] font-semibold text-[#16A34A] hover:underline inline-flex items-center gap-1"
                >
                  <Sparkles className="size-3" />
                  Auto-Assign
                </button>
              </div>
              <select
                value={activeConv.assignedEmployeeId || ''}
                onChange={(e) => handleAssign(e.target.value)}
                className="w-full h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700"
              >
                <option value="">Unassigned</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {`${emp.firstName || ''} ${emp.lastName || ''}`.trim() || emp.email}
                  </option>
                ))}
              </select>
            </div>

            {/* Linked CRM Lead / Customer */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <Link2 className="size-3.5 text-[#16A34A]" />
                  CRM Record
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setLinkModalOpen(true);
                    handleSearchCrm('');
                  }}
                  className="text-[11px] font-semibold text-[#16A34A] hover:underline"
                >
                  {activeConv.linkedLead || activeConv.linkedCustomer ? 'Change' : 'Link CRM'}
                </button>
              </div>

              {activeConv.linkedLead ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 text-xs space-y-1.5">
                  <div className="font-bold text-emerald-900">
                    Lead #{activeConv.linkedLead.id}:{' '}
                    {activeConv.linkedLead.companyName || activeConv.linkedLead.title}
                  </div>
                  <div className="text-emerald-700">Stage: {activeConv.linkedLead.status}</div>
                  <Link
                    href="/admin/crm/leads"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#16A34A] hover:underline"
                  >
                    View Details <ExternalLink className="size-3" />
                  </Link>
                </div>
              ) : activeConv.linkedCustomer ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 text-xs space-y-1.5">
                  <div className="font-bold text-emerald-900">
                    Customer: {activeConv.linkedCustomer.companyName || activeConv.linkedCustomer.name}
                  </div>
                  {activeConv.linkedCustomer.assignedTeam?.name && (
                    <div className="text-emerald-700">
                      Team: {activeConv.linkedCustomer.assignedTeam.name}
                    </div>
                  )}
                  <Link
                    href="/admin/crm/customers"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#16A34A] hover:underline"
                  >
                    View Details <ExternalLink className="size-3" />
                  </Link>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 p-3 text-[11px] text-slate-500">
                  No CRM lead or customer linked yet.
                </div>
              )}
            </div>

            {/* Contact Tags */}
            <div className="space-y-2 border-t border-slate-100 pt-3">
              <div className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <Tag className="size-3.5 text-[#16A34A]" />
                Tags
              </div>
              <div className="flex flex-wrap gap-1.5">
                {((showAllTags ? activeConv.tags : (activeConv.tags || []).slice(0, 5)) || []).map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800"
                  >
                    {tag}
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(tag)}
                      className="hover:text-rose-600"
                      title="Remove tag"
                    >
                      <X className="size-3" />
                    </button>
                  </span>
                ))}
                {(activeConv.tags || []).length > 5 && (
                  <button
                    type="button"
                    onClick={() => setShowAllTags((v) => !v)}
                    className="text-[11px] font-semibold text-[#16A34A] hover:underline"
                  >
                    {showAllTags ? 'Show less' : `+${activeConv.tags.length - 5} more`}
                  </button>
                )}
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

            {/* Internal Notes (Never sent to customer) */}
            <div className="space-y-2 border-t border-slate-100 pt-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <StickyNote className="size-3.5 text-amber-600" />
                  Internal Notes
                </span>
                <span className="text-[10px] text-slate-400">Private</span>
              </div>
              <form onSubmit={handleAddNote} className="space-y-1.5">
                <Input
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="Write an internal note..."
                  className="h-8 text-xs"
                />
                <Button
                  type="submit"
                  size="sm"
                  disabled={savingNote || !noteInput.trim()}
                  className="w-full h-8 bg-[#16A34A] hover:bg-[#15803D] text-white text-xs"
                >
                  {savingNote ? 'Saving...' : 'Save Internal Note'}
                </Button>
              </form>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {(activeConv.notes || []).length === 0 ? (
                  <p className="text-[11px] text-slate-400">No internal notes yet.</p>
                ) : (
                  (activeConv.notes || []).map((n) => (
                    <div
                      key={n.id}
                      className="rounded-lg border border-amber-200/70 bg-amber-50/50 p-2.5 text-xs space-y-1"
                    >
                      <p className="text-slate-800 whitespace-pre-wrap">{n.content}</p>
                      <div className="text-[10px] text-slate-500 flex items-center justify-between">
                        <span>{n.authorName || 'Agent'}</span>
                        <span>{formatDateSeparator(n.createdAt)} {formatTime(n.createdAt)}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Approved Templates Picker Modal */}
      {templateModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-lg max-h-[80vh] flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Send Approved WhatsApp Template</h3>
              <button type="button" onClick={() => setTemplateModalOpen(false)}>
                <X className="size-4 text-slate-500" />
              </button>
            </div>
            <div className="p-3 border-b border-slate-100">
              <Input
                value={templateSearch}
                onChange={(e) => setTemplateSearch(e.target.value)}
                placeholder="Search approved templates..."
                className="h-9 text-xs"
              />
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {filteredTemplates.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-6">
                  No approved WhatsApp templates found.
                </p>
              ) : (
                filteredTemplates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="rounded-xl border border-slate-200 p-3 space-y-1.5 hover:border-emerald-300"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900">{tpl.name}</span>
                      <span className="rounded-full bg-emerald-50 text-emerald-700 px-2 py-0.5 text-[10px] font-semibold">
                        {tpl.language} • {tpl.category}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 line-clamp-3">{tpl.body}</p>
                    <div className="flex justify-end pt-1">
                      <Button
                        type="button"
                        size="sm"
                        disabled={sending}
                        onClick={() => handleSendTemplate(tpl)}
                        className="h-7 px-3 bg-[#16A34A] hover:bg-[#15803D] text-white text-xs"
                      >
                        Send Template
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* New Chat Modal */}
      {newChatOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleStartChat}
            className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Start New WhatsApp Conversation</h3>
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

      {/* Link CRM Modal */}
      {linkModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-lg max-h-[80vh] flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Link Conversation to CRM</h3>
              <button type="button" onClick={() => setLinkModalOpen(false)}>
                <X className="size-4 text-slate-500" />
              </button>
            </div>
            <div className="p-3 border-b border-slate-100">
              <Input
                value={crmQuery}
                onChange={(e) => handleSearchCrm(e.target.value)}
                placeholder="Search leads or customers by name/phone..."
                className="h-9 text-xs"
              />
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-3 text-xs">
              <div>
                <div className="font-bold text-slate-500 uppercase text-[10px] mb-1.5">Leads</div>
                {(crmResults.leads || []).map((lead) => (
                  <button
                    key={`lead-${lead.id}`}
                    type="button"
                    onClick={() => handleLinkCrm({ leadId: lead.id })}
                    className="w-full text-left rounded-lg border border-slate-200 p-2.5 mb-1.5 hover:border-emerald-400 flex items-center justify-between"
                  >
                    <span className="font-semibold text-slate-800">
                      #{lead.id} {lead.companyName || lead.title}
                    </span>
                    <span className="text-slate-500">{lead.phone}</span>
                  </button>
                ))}
              </div>
              <div>
                <div className="font-bold text-slate-500 uppercase text-[10px] mb-1.5">Customers</div>
                {(crmResults.customers || []).map((cust) => (
                  <button
                    key={`cust-${cust.id}`}
                    type="button"
                    onClick={() => handleLinkCrm({ customerId: cust.id })}
                    className="w-full text-left rounded-lg border border-slate-200 p-2.5 mb-1.5 hover:border-emerald-400 flex items-center justify-between"
                  >
                    <span className="font-semibold text-slate-800">
                      {cust.companyName || cust.name}
                    </span>
                    <span className="text-slate-500">{cust.phone}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
