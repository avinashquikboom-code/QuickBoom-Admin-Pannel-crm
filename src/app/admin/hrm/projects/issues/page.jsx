'use client';

import * as React from 'react';
import {
  faBug,
  faCheckCircle,
  faCircleExclamation,
  faClock,
  faComment,
  faExclamationTriangle,
  faEye,
  faMagnifyingGlass,
  faPaperclip,
  faPaperPlane,
  faPenToSquare,
  faPlus,
  faTrash,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@/components/icons/FontAwesomeIcon';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { Textarea } from '@/components/common/Textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/common/Select';
import { FormDrawer, DrawerFormField } from '@/components/common/drawers/FormDrawer';
import { toast } from '@/hooks/use-toast';
import { hrmError } from '@/modules/hrm/hrm-api';
import { HrmNotice } from '@/modules/hrm/HrmNotice';
import { hrmProjectsApi } from '@/modules/hrm/projects-api';

function formatDate(v) {
  if (!v) return '—';
  const d = new Date(v);
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function empFullName(emp) {
  if (!emp) return '';
  return emp.fullName || [emp.firstName, emp.lastName].filter(Boolean).join(' ').trim() || emp.name || '';
}

function extractItems(raw, fallbackKeys = ['items', 'data', 'employees', 'projects', 'tasks']) {
  if (Array.isArray(raw)) return raw.filter(Boolean);
  if (raw && typeof raw === 'object') {
    for (const k of fallbackKeys) {
      if (Array.isArray(raw[k])) return raw[k].filter(Boolean);
    }
    if (raw.data && typeof raw.data === 'object') {
      for (const k of fallbackKeys) {
        if (Array.isArray(raw.data[k])) return raw.data[k].filter(Boolean);
      }
    }
  }
  return [];
}

class IssuesErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'Unexpected rendering error' };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-xs text-rose-800">
          <p className="font-semibold">Unable to render Issues &amp; Bugs</p>
          <p className="mt-1 text-rose-600">{this.state.message}</p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="mt-3 rounded-lg bg-rose-600 px-3 py-1.5 font-semibold text-white hover:bg-rose-700"
          >
            Retry
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

const SEVERITY_BADGE = {
  CRITICAL: 'bg-rose-100 text-rose-800 border-rose-300',
  HIGH: 'bg-orange-50 text-orange-800 border-orange-200',
  MEDIUM: 'bg-amber-50 text-amber-800 border-amber-200',
  LOW: 'bg-slate-100 text-slate-600 border-slate-200',
};

const STATUS_BADGE = {
  OPEN: 'bg-rose-50 text-rose-700',
  ASSIGNED: 'bg-indigo-50 text-indigo-700',
  IN_PROGRESS: 'bg-blue-50 text-blue-700',
  FIXED: 'bg-emerald-50 text-emerald-700',
  READY_FOR_TESTING: 'bg-amber-50 text-amber-700',
  RESOLVED: 'bg-emerald-50 text-emerald-700',
  CLOSED: 'bg-slate-100 text-slate-500',
  REOPENED: 'bg-amber-50 text-amber-800',
};

const EMPTY_FORM = {
  title: '',
  description: '',
  issueType: 'BUG',
  projectId: '',
  relatedTaskId: '',
  severity: 'MEDIUM',
  assignedToId: '',
  notes: '',
  attachments: [],
};

function SearchableDropdown({
  value,
  onChange,
  options,
  placeholder = 'Select…',
  searchPlaceholder = 'Search…',
  emptyText = 'No matches found',
  disabled = false,
  renderOption,
}) {
  const [open, setOpen] = React.useState(false);
  const [q, setQ] = React.useState('');
  const containerRef = React.useRef(null);

  React.useEffect(() => {
    const onDocClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const selected = options.find((o) => String(o.value) === String(value));
  const filtered = React.useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return options;
    return options.filter((o) =>
      `${o.label} ${o.sublabel || ''}`.toLowerCase().includes(term),
    );
  }, [options, q]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className="flex h-9 w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-3 text-left text-xs text-slate-900 transition hover:border-slate-300 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400"
      >
        <span className="truncate">{selected ? selected.label : placeholder}</span>
        <span className="ml-2 text-[10px] text-slate-400">▼</span>
      </button>
      {open && (
        <div className="absolute z-50 mt-1 w-full rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
          <div className="relative mb-1.5">
            <FontAwesomeIcon
              icon={faMagnifyingGlass}
              className="pointer-events-none absolute top-1/2 left-2.5 h-3 w-3 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={searchPlaceholder}
              className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 pr-2.5 pl-7 text-xs outline-none focus:border-emerald-500 focus:bg-white"
            />
          </div>
          <div className="max-h-52 overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="px-2 py-3 text-center text-xs text-slate-400">{emptyText}</div>
            ) : (
              filtered.map((opt) => (
                <button
                  key={String(opt.value)}
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                    setQ('');
                  }}
                  className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition hover:bg-emerald-50 ${
                    String(opt.value) === String(value) ? 'bg-emerald-50/80 font-semibold text-emerald-900' : 'text-slate-800'
                  }`}
                >
                  {renderOption ? renderOption(opt) : (
                    <div className="min-w-0 flex-1">
                      <div className="truncate">{opt.label}</div>
                      {opt.sublabel && <div className="truncate text-[10px] text-slate-500">{opt.sublabel}</div>}
                    </div>
                  )}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function ProjectIssuesPage() {
  return (
    <IssuesErrorBoundary>
      <ProjectIssuesPageContent />
    </IssuesErrorBoundary>
  );
}

function ProjectIssuesPageContent() {
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [issues, setIssues] = React.useState([]);
  const [projects, setProjects] = React.useState([]);
  const [developers, setDevelopers] = React.useState([]);

  // Server-side filters & pagination
  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState('ALL');
  const [severityFilter, setSeverityFilter] = React.useState('ALL');
  const [typeFilter, setTypeFilter] = React.useState('ALL');
  const [projectFilter, setProjectFilter] = React.useState('ALL');
  const [assigneeFilter, setAssigneeFilter] = React.useState('ALL');
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(25);
  const [pagination, setPagination] = React.useState({ page: 1, limit: 25, total: 0, totalPages: 1 });

  // Row selection & deletion
  const [selectedRows, setSelectedRows] = React.useState([]);
  const [selectionResetToken, setSelectionResetToken] = React.useState(0);
  const [deleteDialog, setDeleteDialog] = React.useState(null); // { mode: 'single' | 'bulk', issue?, count? }
  const [deleting, setDeleting] = React.useState(false);

  // Detail drawer
  const [detailOpen, setDetailOpen] = React.useState(false);
  const [selectedIssue, setSelectedIssue] = React.useState(null);
  const [issueDetail, setIssueDetail] = React.useState(null);
  const [comment, setComment] = React.useState('');
  const [statusUpdate, setStatusUpdate] = React.useState('');
  const [assigneeUpdate, setAssigneeUpdate] = React.useState('');
  const [attachmentUrls, setAttachmentUrls] = React.useState({});

  // Create / Edit Issue drawer
  const [formOpen, setFormOpen] = React.useState(false);
  const [formMode, setFormMode] = React.useState('create'); // 'create' | 'edit'
  const [editingIssueId, setEditingIssueId] = React.useState(null);
  const [savingForm, setSavingForm] = React.useState(false);
  const [uploadingAtt, setUploadingAtt] = React.useState(false);
  const [projectTasks, setProjectTasks] = React.useState([]);
  const [loadingTasks, setLoadingTasks] = React.useState(false);
  const [form, setForm] = React.useState(EMPTY_FORM);
  const [initialFormJson, setInitialFormJson] = React.useState(JSON.stringify(EMPTY_FORM));

  const load = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [issueRes, projRes, devRes] = await Promise.all([
        hrmProjectsApi.listIssues({
          search: search.trim() || undefined,
          status: statusFilter !== 'ALL' ? statusFilter : undefined,
          severity: severityFilter !== 'ALL' ? severityFilter : undefined,
          issueType: typeFilter !== 'ALL' ? typeFilter : undefined,
          projectId: projectFilter !== 'ALL' ? Number(projectFilter) : undefined,
          assignedToId: assigneeFilter !== 'ALL' ? Number(assigneeFilter) : undefined,
          page,
          limit: pageSize,
        }),
        hrmProjectsApi.listProjects({ limit: 100 }).catch(() => ({ items: [] })),
        hrmProjectsApi.getAvailableEmployees().catch(() => ({ items: [] })),
      ]);
      const items = extractItems(issueRes, ['items', 'data', 'issues']);
      setIssues(items);
      if (issueRes?.pagination) {
        setPagination(issueRes.pagination);
      } else {
        setPagination({ page: 1, limit: pageSize, total: items.length, totalPages: 1 });
      }
      setProjects(extractItems(projRes, ['items', 'data', 'projects']).filter((p) => p?.id != null));
      setDevelopers(extractItems(devRes, ['items', 'employees', 'data']).filter((d) => d?.id != null));
    } catch (err) {
      setError(hrmError(err));
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, severityFilter, typeFilter, projectFilter, assigneeFilter, page, pageSize]);

  React.useEffect(() => {
    load();
  }, [load]);

  React.useEffect(() => {
    setPage(1);
  }, [search, statusFilter, severityFilter, typeFilter, projectFilter, assigneeFilter, pageSize]);

  const handleSelectionChange = React.useCallback((rows) => {
    const next = Array.isArray(rows) ? rows : [];
    setSelectedRows((prev) => {
      if (prev.length === next.length && prev.every((r, i) => r?.id === next[i]?.id)) {
        return prev;
      }
      return next;
    });
  }, []);

  // Load tasks when project changes in Create/Edit drawer
  React.useEffect(() => {
    if (!form.projectId) {
      setProjectTasks([]);
      return;
    }
    setLoadingTasks(true);
    hrmProjectsApi
      .listTasks({ projectId: Number(form.projectId), limit: 100 })
      .then((res) => {
        const list = Array.isArray(res) ? res : res?.items || [];
        setProjectTasks(list);
      })
      .catch(() => setProjectTasks([]))
      .finally(() => setLoadingTasks(false));
  }, [form.projectId]);

  const resolveAttachmentUrls = async (atts) => {
    if (!Array.isArray(atts) || atts.length === 0) return;
    const next = {};
    await Promise.all(
      atts.map(async (a) => {
        const k = a?.key || a?.url || a?.storageKey;
        if (!k) return;
        if (k.startsWith('http://') || k.startsWith('https://')) {
          next[k] = k;
          return;
        }
        try {
          const res = await hrmProjectsApi.getSignedAttachmentUrl(k);
          const url = res?.url || res?.data?.url;
          if (url) next[k] = url;
        } catch {
          // ignore
        }
      }),
    );
    setAttachmentUrls((prev) => ({ ...prev, ...next }));
  };

  const openIssueDetail = async (issue) => {
    setSelectedIssue(issue);
    setStatusUpdate(issue.status || '');
    setAssigneeUpdate(issue.assignedToId ? String(issue.assignedToId) : '');
    setComment('');
    setDetailOpen(true);
    try {
      const detail = await hrmProjectsApi.getIssue(issue.id);
      setIssueDetail(detail);
      setStatusUpdate(detail.status || '');
      setAssigneeUpdate(detail.assignedToId ? String(detail.assignedToId) : '');
      resolveAttachmentUrls(detail.attachmentsJson);
    } catch (err) {
      toast({ title: 'Failed to load issue', description: hrmError(err), variant: 'destructive' });
    }
  };

  const openCreateDrawer = () => {
    setFormMode('create');
    setEditingIssueId(null);
    setForm(EMPTY_FORM);
    setInitialFormJson(JSON.stringify(EMPTY_FORM));
    setFormOpen(true);
  };

  const openEditDrawer = async (issue) => {
    setFormMode('edit');
    setEditingIssueId(issue.id);
    const seed = {
      title: issue.title || '',
      description: issue.description || '',
      issueType: issue.issueType || 'BUG',
      projectId: issue.projectId ? String(issue.projectId) : '',
      relatedTaskId: issue.relatedTaskId ? String(issue.relatedTaskId) : '',
      severity: issue.severity || 'MEDIUM',
      assignedToId: issue.assignedToId ? String(issue.assignedToId) : '',
      notes: issue.notes || '',
      attachments: Array.isArray(issue.attachmentsJson) ? issue.attachmentsJson : [],
    };
    setForm(seed);
    setInitialFormJson(JSON.stringify(seed));
    setFormOpen(true);

    try {
      const detail = await hrmProjectsApi.getIssue(issue.id);
      const hydrated = {
        title: detail.title || '',
        description: detail.description || '',
        issueType: detail.issueType || 'BUG',
        projectId: detail.projectId ? String(detail.projectId) : '',
        relatedTaskId: detail.relatedTaskId ? String(detail.relatedTaskId) : '',
        severity: detail.severity || 'MEDIUM',
        assignedToId: detail.assignedToId ? String(detail.assignedToId) : '',
        notes: detail.notes || '',
        attachments: Array.isArray(detail.attachmentsJson) ? detail.attachmentsJson : [],
      };
      setForm(hydrated);
      setInitialFormJson(JSON.stringify(hydrated));
    } catch {
      // keep row-level seed if detail fetch fails
    }
  };

  const handleFormOpenChange = (nextOpen) => {
    if (!nextOpen && JSON.stringify(form) !== initialFormJson) {
      const confirmed = window.confirm('You have unsaved changes. Discard them?');
      if (!confirmed) return;
    }
    setFormOpen(nextOpen);
  };

  const handleDetailSave = async () => {
    if (!selectedIssue) return;
    const payload = {};
    if (statusUpdate && statusUpdate !== issueDetail?.status) payload.status = statusUpdate;
    const nextAssignee = assigneeUpdate ? Number(assigneeUpdate) : null;
    if (nextAssignee !== (issueDetail?.assignedToId ?? null)) {
      payload.assignedToId = nextAssignee;
    }
    if (Object.keys(payload).length === 0) return;

    try {
      await hrmProjectsApi.updateIssue(selectedIssue.id, payload);
      toast({ title: 'Issue updated successfully' });
      await load();
      const detail = await hrmProjectsApi.getIssue(selectedIssue.id);
      setIssueDetail(detail);
      setSelectedIssue(detail);
    } catch (err) {
      toast({ title: 'Update failed', description: hrmError(err), variant: 'destructive' });
    }
  };

  const handleAddComment = async () => {
    if (!selectedIssue || !comment.trim()) return;
    try {
      await hrmProjectsApi.addIssueComment(selectedIssue.id, { comment: comment.trim() });
      toast({ title: 'Comment added' });
      setComment('');
      const detail = await hrmProjectsApi.getIssue(selectedIssue.id);
      setIssueDetail(detail);
    } catch (err) {
      toast({ title: 'Comment failed', description: hrmError(err), variant: 'destructive' });
    }
  };

  const handleAttachmentUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
    setUploadingAtt(true);
    try {
      const uploaded = [];
      for (const file of files) {
        const res = await hrmProjectsApi.uploadAttachment(file);
        const data = res?.data || res;
        uploaded.push({
          key: data.key || data.url,
          url: data.url || data.key,
          fileName: data.fileName || file.name,
          mimeType: data.mimeType || file.type,
          fileSize: data.fileSize || file.size,
        });
      }
      setForm((prev) => ({ ...prev, attachments: [...prev.attachments, ...uploaded] }));
      toast({ title: `${uploaded.length} file(s) attached` });
    } catch (err) {
      toast({ title: 'Attachment upload failed', description: hrmError(err), variant: 'destructive' });
    } finally {
      setUploadingAtt(false);
    }
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.description.trim() || !form.projectId) {
      toast({
        title: 'Required fields missing',
        description: 'Please enter Issue Title, Description, and select a Project.',
        variant: 'destructive',
      });
      return;
    }
    setSavingForm(true);
    try {
      const payload = {
        projectId: Number(form.projectId),
        relatedTaskId: form.relatedTaskId ? Number(form.relatedTaskId) : null,
        title: form.title.trim(),
        description: form.description.trim(),
        issueType: form.issueType,
        severity: form.severity,
        priority: form.severity,
        assignedToId: form.assignedToId ? Number(form.assignedToId) : null,
        notes: form.notes.trim() || null,
        attachmentsJson: form.attachments.length > 0 ? form.attachments : [],
      };

      if (formMode === 'edit' && editingIssueId) {
        await hrmProjectsApi.updateIssue(editingIssueId, payload);
        toast({ title: `Issue #${editingIssueId} updated successfully` });
        if (detailOpen && selectedIssue?.id === editingIssueId) {
          const refreshed = await hrmProjectsApi.getIssue(editingIssueId);
          setIssueDetail(refreshed);
          setSelectedIssue(refreshed);
        }
      } else {
        await hrmProjectsApi.createIssue(payload);
        toast({ title: 'Issue created and synchronized with Developer Portal & App' });
      }

      setInitialFormJson(JSON.stringify(form));
      setFormOpen(false);
      await load();
    } catch (err) {
      toast({
        title: formMode === 'edit' ? 'Failed to update issue' : 'Failed to create issue',
        description: hrmError(err),
        variant: 'destructive',
      });
    } finally {
      setSavingForm(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteDialog || deleting) return;
    setDeleting(true);
    try {
      if (deleteDialog.mode === 'single' && deleteDialog.issue) {
        const targetId = deleteDialog.issue.id;
        await hrmProjectsApi.deleteIssue(targetId);
        toast({ title: `Issue #${targetId} deleted` });
        if (detailOpen && selectedIssue?.id === targetId) {
          setDetailOpen(false);
          setSelectedIssue(null);
          setIssueDetail(null);
        }
        setSelectedRows((prev) => prev.filter((r) => r?.id !== targetId));
        setSelectionResetToken((t) => t + 1);
        if (issues.length <= 1 && page > 1) {
          setPage((p) => Math.max(1, p - 1));
        } else {
          await load();
        }
      } else if (deleteDialog.mode === 'bulk') {
        const ids = selectedRows.map((r) => Number(r?.id)).filter((id) => id > 0);
        const res = await hrmProjectsApi.bulkDeleteIssues(ids);
        const deletedCount = res?.deletedCount ?? ids.length;
        const failedCount = res?.failedCount ?? 0;
        if (failedCount > 0) {
          toast({
            title: `Deleted ${deletedCount} issue(s), ${failedCount} failed`,
            description: (res?.failed || []).map((f) => `#${f.id}: ${f.reason}`).join('; '),
            variant: 'destructive',
          });
        } else {
          toast({ title: `Deleted ${deletedCount} selected issue(s)` });
        }
        setSelectedRows([]);
        setSelectionResetToken((t) => t + 1);
        if (deletedCount >= issues.length && page > 1) {
          setPage((p) => Math.max(1, p - 1));
        } else {
          await load();
        }
      }
      setDeleteDialog(null);
    } catch (err) {
      toast({
        title: 'Delete failed',
        description: hrmError(err),
        variant: 'destructive',
      });
    } finally {
      setDeleting(false);
    }
  };

  const projectOptions = React.useMemo(
    () =>
      projects.map((p) => ({
        value: String(p.id),
        label: p.name,
        sublabel: p.code || '',
      })),
    [projects],
  );

  const taskOptions = React.useMemo(
    () => [
      { value: '', label: 'None (Project-level issue)', sublabel: '' },
      ...projectTasks.map((t) => ({
        value: String(t.id),
        label: `#${t.id} · ${t.title}`,
        sublabel: `${t.status || 'TODO'} · ${t.priority || 'MEDIUM'}`,
      })),
    ],
    [projectTasks],
  );

  const developerOptions = React.useMemo(
    () => [
      { value: '', label: 'Unassigned', sublabel: 'Assign later', name: 'Unassigned' },
      ...developers.map((d) => {
        const name = empFullName(d) || d.email || `Emp #${d.id}`;
        const desig = d.designation?.name || d.designation || 'Developer';
        const dept = d.department?.name || d.department || 'Development';
        return {
          value: String(d.id),
          label: name,
          sublabel: `${desig} · ${dept}`,
          avatar: d.profileImage || d.avatarUrl || null,
          name,
        };
      }),
    ],
    [developers],
  );

  const columns = React.useMemo(
    () => [
      {
        id: 'issue',
        accessorFn: (row) => `#${row.id} ${row.title}`,
        header: 'Issue ID / Title',
        cell: (issue) => {
          if (!issue) return null;
          return (
            <div
              className="flex cursor-pointer items-start gap-2 min-w-[200px]"
              onClick={() => openIssueDetail(issue)}
            >
              <FontAwesomeIcon icon={faBug} className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" />
              <div className="min-w-0">
                <div className="truncate font-semibold text-slate-900">
                  #{issue.id} · {issue.title}
                </div>
                <div className="text-[11px] text-slate-500">
                  {issue._count?.comments || 0} comments
                  {Array.isArray(issue.attachmentsJson) && issue.attachmentsJson.length > 0
                    ? ` · ${issue.attachmentsJson.length} files`
                    : ''}
                </div>
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: 'issueType',
        header: 'Issue Type',
        cell: (issue) => (
          <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700 whitespace-nowrap">
            {(issue?.issueType || 'BUG').replace(/_/g, ' ')}
          </span>
        ),
      },
      {
        id: 'project',
        accessorFn: (row) => row.project?.name || '',
        header: 'Project',
        cell: (issue) => (
          <span className="font-medium text-slate-700 whitespace-nowrap">
            {issue?.project?.name || '—'}
          </span>
        ),
      },
      {
        id: 'relatedTask',
        accessorFn: (row) => (row.relatedTask ? `#${row.relatedTask.id} ${row.relatedTask.title}` : ''),
        header: 'Related Task',
        cell: (issue) =>
          issue?.relatedTask ? (
            <span className="inline-flex max-w-[180px] truncate rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
              #{issue.relatedTask.id} · {issue.relatedTask.title}
            </span>
          ) : (
            <span className="text-slate-400">—</span>
          ),
      },
      {
        accessorKey: 'severity',
        header: 'Severity',
        cell: (issue) => (
          <span
            className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
              SEVERITY_BADGE[issue?.severity] || SEVERITY_BADGE.LOW
            }`}
          >
            {issue?.severity || 'LOW'}
          </span>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: (issue) => (
          <span
            className={`inline-flex rounded-md px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap ${
              STATUS_BADGE[issue?.status] || STATUS_BADGE.OPEN
            }`}
          >
            {issue?.status?.replace(/_/g, ' ') || 'OPEN'}
          </span>
        ),
      },
      {
        id: 'reporter',
        accessorFn: (row) => row.reportedByName || row.reporter?.fullName || '',
        header: 'Reporter',
        cell: (issue) => (
          <span className="text-slate-700 whitespace-nowrap">
            {issue?.reportedByName || issue?.reporter?.fullName || '—'}
          </span>
        ),
      },
      {
        id: 'assignedTo',
        accessorFn: (row) => empFullName(row.assignedTo) || empFullName(row.assignee) || 'Unassigned',
        header: 'Assigned Developer',
        cell: (issue) => (
          <span className="text-slate-700 whitespace-nowrap">
            {empFullName(issue?.assignedTo) || empFullName(issue?.assignee) || 'Unassigned'}
          </span>
        ),
      },
      {
        accessorKey: 'createdAt',
        header: 'Created Date',
        cell: (issue) => (
          <span className="text-slate-500 whitespace-nowrap">{formatDate(issue?.createdAt)}</span>
        ),
      },
      {
        id: 'actions',
        header: 'Actions',
        enableSorting: false,
        cell: (issue) => (
          <div className="flex items-center justify-end gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 px-2 text-[11px]"
              onClick={() => openIssueDetail(issue)}
            >
              <FontAwesomeIcon icon={faEye} className="mr-1 h-3 w-3" />
              View
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 border-emerald-200 px-2 text-[11px] text-emerald-700 hover:bg-emerald-50"
              onClick={() => openEditDrawer(issue)}
            >
              <FontAwesomeIcon icon={faPenToSquare} className="mr-1 h-3 w-3" />
              Edit
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 border-rose-200 px-2 text-[11px] text-rose-700 hover:bg-rose-50"
              onClick={() => setDeleteDialog({ mode: 'single', issue })}
            >
              <FontAwesomeIcon icon={faTrash} className="mr-1 h-3 w-3" />
              Delete
            </Button>
          </div>
        ),
      },
    ],
    [],
  );

  const openCount = issues.filter((i) => ['OPEN', 'ASSIGNED', 'REOPENED'].includes(i.status)).length;
  const inProgressCount = issues.filter((i) => i.status === 'IN_PROGRESS').length;
  const resolvedCount = issues.filter((i) => ['FIXED', 'RESOLVED', 'CLOSED'].includes(i.status)).length;
  const criticalCount = issues.filter((i) => i.severity === 'CRITICAL' && !['CLOSED', 'FIXED', 'RESOLVED'].includes(i.status)).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Issues & Bugs"
        description="Track, manage, and resolve project issues and bugs with severity levels and status workflows."
        actions={
          <Button
            type="button"
            onClick={openCreateDrawer}
            className="bg-emerald-600 text-white hover:bg-emerald-700"
          >
            <FontAwesomeIcon icon={faPlus} className="mr-2 h-3.5 w-3.5" />
            Create Issue / Bug
          </Button>
        }
      />

      <HrmNotice error={error} onRetry={load} />

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Open Issues', value: openCount, icon: faCircleExclamation, color: 'text-rose-600' },
          { label: 'In Progress', value: inProgressCount, icon: faClock, color: 'text-blue-600' },
          { label: 'Resolved', value: resolvedCount, icon: faCheckCircle, color: 'text-emerald-700' },
          { label: 'Critical Active', value: criticalCount, icon: faExclamationTriangle, color: 'text-rose-700' },
        ].map((s) => (
          <div key={s.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{s.label}</span>
              <FontAwesomeIcon icon={s.icon} className={`h-4 w-4 ${s.color}`} />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">{s.value}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <FontAwesomeIcon icon={faMagnifyingGlass} className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search issue ID, title, or description..."
            className="h-9 pl-9 text-xs"
          />
        </div>
        <Select value={projectFilter} onValueChange={setProjectFilter}>
          <SelectTrigger className="h-9 w-40 text-xs"><SelectValue placeholder="All Projects" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Projects</SelectItem>
            {projects.map((p) => (
              <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="h-9 w-36 text-xs"><SelectValue placeholder="All Types" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Types</SelectItem>
            <SelectItem value="BUG">Bug</SelectItem>
            <SelectItem value="TECHNICAL_ISSUE">Technical Issue</SelectItem>
            <SelectItem value="FEATURE_REQUEST">Feature Request</SelectItem>
          </SelectContent>
        </Select>
        <Select value={severityFilter} onValueChange={setSeverityFilter}>
          <SelectTrigger className="h-9 w-36 text-xs"><SelectValue placeholder="All Severities" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Severities</SelectItem>
            {['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].map((s) => (
              <SelectItem key={s} value={s}>{s}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="h-9 w-36 text-xs"><SelectValue placeholder="All Statuses" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Statuses</SelectItem>
            {['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'FIXED', 'READY_FOR_TESTING', 'REOPENED', 'CLOSED'].map((s) => (
              <SelectItem key={s} value={s}>{s.replace(/_/g, ' ')}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={assigneeFilter} onValueChange={setAssigneeFilter}>
          <SelectTrigger className="h-9 w-40 text-xs"><SelectValue placeholder="All Developers" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Developers</SelectItem>
            {developers.map((d) => (
              <SelectItem key={d.id} value={String(d.id)}>{empFullName(d) || d.email}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Selected Row Bar */}
      {selectedRows.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-xs">
          <span className="font-semibold text-emerald-900">
            {selectedRows.length} issue{selectedRows.length === 1 ? '' : 's'} selected
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              className="h-7 bg-rose-600 px-2.5 text-[11px] text-white hover:bg-rose-700"
              onClick={() =>
                setDeleteDialog({ mode: 'bulk', count: selectedRows.length })
              }
            >
              <FontAwesomeIcon icon={faTrash} className="mr-1.5 h-3 w-3" />
              Delete Selected
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 text-[11px]"
              onClick={() => {
                setSelectedRows([]);
                setSelectionResetToken((t) => t + 1);
              }}
            >
              Clear Selection
            </Button>
          </div>
        </div>
      )}

      {/* TanStack DataTable */}
      <DataTable
        columns={columns}
        data={issues}
        pageSize={pageSize}
        isLoading={loading}
        enableRowSelection
        hideToolbar
        onSelectionChange={handleSelectionChange}
        selectionResetToken={selectionResetToken}
        emptyState={
          <div className="py-10 text-center text-xs text-slate-500">
            No issues match your filters.
          </div>
        }
      />

      {/* Server-side Pagination & Page Size */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600">
        <div className="flex items-center gap-2">
          <span>Rows per page:</span>
          <Select value={String(pageSize)} onValueChange={(v) => setPageSize(Number(v))}>
            <SelectTrigger className="h-8 w-20 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              {[10, 25, 50, 100].map((n) => (
                <SelectItem key={n} value={String(n)}>{n}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <span className="text-slate-400">
            Total {pagination.total} issue{pagination.total === 1 ? '' : 's'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 text-xs"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Previous
          </Button>
          <span>
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 text-xs"
            disabled={page >= pagination.totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </Button>
        </div>
      </div>

      {/* Create / Edit Issue Right-Side Drawer */}
      <FormDrawer
        open={formOpen}
        onOpenChange={handleFormOpenChange}
        title={formMode === 'edit' ? `Edit Issue #${editingIssueId}` : 'Create Issue / Bug'}
        description={
          formMode === 'edit'
            ? 'Update issue details, project/task link, severity, or assigned developer.'
            : 'Report an issue or bug and assign it to an active Development Department developer.'
        }
        onSubmit={handleFormSubmit}
        submitLabel={
          savingForm
            ? formMode === 'edit'
              ? 'Saving…'
              : 'Creating…'
            : formMode === 'edit'
              ? 'Save Issue Changes'
              : 'Create & Assign Issue'
        }
        loading={savingForm}
      >
        <div className="space-y-4">
          <DrawerFormField label="Issue Title *">
            <Input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., Login button unresponsive on mobile"
              className="h-9 text-xs"
            />
          </DrawerFormField>

          <DrawerFormField label="Description *">
            <Textarea
              required
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Describe the issue, expected vs actual behavior..."
              className="text-xs"
            />
          </DrawerFormField>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <DrawerFormField label="Issue Type">
              <Select value={form.issueType} onValueChange={(v) => setForm({ ...form, issueType: v })}>
                <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="BUG">Bug</SelectItem>
                  <SelectItem value="TECHNICAL_ISSUE">Technical Issue</SelectItem>
                  <SelectItem value="FEATURE_REQUEST">Feature Request</SelectItem>
                </SelectContent>
              </Select>
            </DrawerFormField>

            <DrawerFormField label="Severity">
              <Select value={form.severity} onValueChange={(v) => setForm({ ...form, severity: v })}>
                <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="LOW">Low</SelectItem>
                  <SelectItem value="MEDIUM">Medium</SelectItem>
                  <SelectItem value="HIGH">High</SelectItem>
                  <SelectItem value="CRITICAL">Critical</SelectItem>
                </SelectContent>
              </Select>
            </DrawerFormField>
          </div>

          <DrawerFormField label="Project *">
            <SearchableDropdown
              value={form.projectId}
              onChange={(v) => setForm({ ...form, projectId: v, relatedTaskId: '' })}
              options={projectOptions}
              placeholder="Search and select project..."
              searchPlaceholder="Search project name or code..."
            />
          </DrawerFormField>

          <DrawerFormField label="Related Task (Optional)">
            <SearchableDropdown
              value={form.relatedTaskId}
              onChange={(v) => setForm({ ...form, relatedTaskId: v })}
              options={taskOptions}
              disabled={!form.projectId || loadingTasks}
              placeholder={
                !form.projectId
                  ? 'Select a project first...'
                  : loadingTasks
                    ? 'Loading project tasks...'
                    : 'Link to an existing task...'
              }
              searchPlaceholder="Search task title or #ID..."
            />
          </DrawerFormField>

          <DrawerFormField label="Assign Developer (Development Dept)">
            <SearchableDropdown
              value={form.assignedToId}
              onChange={(v) => setForm({ ...form, assignedToId: v })}
              options={developerOptions}
              placeholder="Search active developer..."
              searchPlaceholder="Search developer name..."
              renderOption={(opt) => (
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-[10px] font-bold text-emerald-800">
                    {opt.avatar ? (
                      <img src={opt.avatar} alt={opt.name} className="h-7 w-7 rounded-full object-cover" />
                    ) : (
                      (opt.name || 'U').slice(0, 2).toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{opt.label}</div>
                    {opt.sublabel && <div className="truncate text-[10px] text-slate-500">{opt.sublabel}</div>}
                  </div>
                </div>
              )}
            />
          </DrawerFormField>

          <DrawerFormField label="Attachments (Screenshots, Docs, Logs)">
            <div className="space-y-2">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100">
                <FontAwesomeIcon icon={faPaperclip} className="h-3.5 w-3.5 text-slate-500" />
                {uploadingAtt ? 'Uploading…' : 'Upload Attachment'}
                <input
                  type="file"
                  multiple
                  disabled={uploadingAtt}
                  onChange={handleAttachmentUpload}
                  className="hidden"
                />
              </label>
              {form.attachments.length > 0 && (
                <div className="space-y-1.5">
                  {form.attachments.map((att, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    >
                      <span className="truncate text-slate-700">{att.fileName}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            attachments: prev.attachments.filter((_, i) => i !== idx),
                          }))
                        }
                        className="ml-2 text-slate-400 hover:text-rose-600"
                      >
                        <FontAwesomeIcon icon={faXmark} className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </DrawerFormField>

          <DrawerFormField label="Additional Notes (Optional)">
            <Textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Any extra context or environment notes..."
              className="text-xs"
            />
          </DrawerFormField>
        </div>
      </FormDrawer>

      {/* Issue Detail Drawer */}
      <FormDrawer
        open={detailOpen}
        onOpenChange={setDetailOpen}
        title={selectedIssue?.title || 'Issue Detail'}
        description={`${selectedIssue?.project?.name || ''} · ${selectedIssue?.severity || ''} severity`}
        onSubmit={(e) => { e.preventDefault(); handleDetailSave(); }}
        submitLabel="Save Changes"
      >
        {issueDetail ? (
          <div className="space-y-5">
            <div className="flex justify-end">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 border-emerald-200 px-2.5 text-[11px] text-emerald-700 hover:bg-emerald-50"
                onClick={() => openEditDrawer(issueDetail)}
              >
                <FontAwesomeIcon icon={faPenToSquare} className="mr-1.5 h-3 w-3" />
                Edit Full Issue
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Status</span>
                <div className={`mt-0.5 inline-flex rounded-md px-2 py-0.5 text-[10px] font-semibold ${STATUS_BADGE[issueDetail.status] || ''}`}>
                  {issueDetail.status?.replace(/_/g, ' ')}
                </div>
              </div>
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Severity</span>
                <div className={`mt-0.5 inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${SEVERITY_BADGE[issueDetail.severity] || ''}`}>
                  {issueDetail.severity}
                </div>
              </div>
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Reporter</span>
                <div className="mt-0.5 font-medium text-slate-900">
                  {issueDetail.reportedByName || issueDetail.reporter?.fullName || '—'}
                </div>
              </div>
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Assigned To</span>
                <div className="mt-0.5 font-medium text-slate-900">
                  {empFullName(issueDetail.assignedTo) || empFullName(issueDetail.assignee) || 'Unassigned'}
                </div>
              </div>
              {issueDetail.relatedTask && (
                <div className="col-span-2">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Linked Task</span>
                  <div className="mt-0.5 font-medium text-emerald-700">
                    #{issueDetail.relatedTask.id} · {issueDetail.relatedTask.title} ({issueDetail.relatedTask.status})
                  </div>
                </div>
              )}
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Created</span>
                <div className="mt-0.5 text-slate-700">{formatDate(issueDetail.createdAt)}</div>
              </div>
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Updated</span>
                <div className="mt-0.5 text-slate-700">{formatDate(issueDetail.updatedAt)}</div>
              </div>
            </div>

            {issueDetail.description && (
              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">Description</div>
                <div className="text-xs text-slate-700 whitespace-pre-wrap">{issueDetail.description}</div>
              </div>
            )}

            {Array.isArray(issueDetail.attachmentsJson) && issueDetail.attachmentsJson.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Attachments ({issueDetail.attachmentsJson.length})
                </div>
                <div className="space-y-1.5">
                  {issueDetail.attachmentsJson.map((att, idx) => {
                    const k = att?.key || att?.url || att?.storageKey;
                    const signed = attachmentUrls[k];
                    return (
                      <div key={idx} className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-1.5 text-xs">
                        <span className="truncate text-slate-700">{att?.fileName || `Attachment ${idx + 1}`}</span>
                        {signed ? (
                          <a href={signed} target="_blank" rel="noreferrer" className="ml-2 font-semibold text-emerald-700 hover:underline">
                            Open
                          </a>
                        ) : (
                          <span className="ml-2 text-[10px] text-slate-400">Loading…</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <DrawerFormField label="Assign / Reassign Developer">
              <SearchableDropdown
                value={assigneeUpdate}
                onChange={setAssigneeUpdate}
                options={developerOptions}
                placeholder="Select developer..."
                searchPlaceholder="Search developer..."
              />
            </DrawerFormField>

            <DrawerFormField label="Change Status">
              <Select value={statusUpdate} onValueChange={setStatusUpdate}>
                <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'FIXED', 'READY_FOR_TESTING', 'REOPENED', 'CLOSED'].map((s) => (
                    <SelectItem key={s} value={s}>{s.replace(/_/g, ' ')}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </DrawerFormField>

            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="flex items-center gap-2 mb-3">
                <FontAwesomeIcon icon={faComment} className="h-3.5 w-3.5 text-slate-400" />
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Comments ({(issueDetail.comments || []).length})
                </span>
              </div>
              <div className="space-y-2.5 max-h-48 overflow-y-auto mb-3">
                {(issueDetail.comments || []).length === 0 ? (
                  <div className="text-xs text-slate-500 py-2 text-center">No comments yet.</div>
                ) : (
                  issueDetail.comments.map((c) => (
                    <div key={c.id} className="rounded-lg border border-slate-100 bg-slate-50/70 p-2.5 text-xs">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-semibold text-slate-900">{c.author?.fullName || c.authorName || 'Unknown'}</span>
                        <span className="text-[10px] text-slate-500">{formatDate(c.createdAt)}</span>
                      </div>
                      <div className="text-slate-700 whitespace-pre-wrap">{c.comment || c.content}</div>
                    </div>
                  ))
                )}
              </div>
              <div className="flex gap-2">
                <Textarea
                  rows={2}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Add a comment..."
                  className="text-xs flex-1"
                />
                <Button
                  type="button"
                  size="sm"
                  className="h-auto bg-slate-900 text-white hover:bg-slate-800 self-end px-3"
                  onClick={handleAddComment}
                  disabled={!comment.trim()}
                >
                  <FontAwesomeIcon icon={faPaperPlane} className="h-3 w-3" />
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <div className="py-8 text-center text-xs text-slate-500">Loading issue details...</div>
        )}
      </FormDrawer>

      {/* Delete Confirmation Dialog */}
      {deleteDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-100 text-rose-600">
                <FontAwesomeIcon icon={faTrash} className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-bold text-slate-900">
                  {deleteDialog.mode === 'bulk'
                    ? `Delete ${deleteDialog.count} Selected Issue${deleteDialog.count === 1 ? '' : 's'}`
                    : 'Delete Issue'}
                </h3>
                {deleteDialog.mode === 'single' && deleteDialog.issue && (
                  <p className="mt-1 text-xs font-semibold text-slate-700">
                    #{deleteDialog.issue.id} · {deleteDialog.issue.title}
                  </p>
                )}
                <p className="mt-2 text-xs text-slate-600">
                  {deleteDialog.mode === 'bulk'
                    ? `Are you sure you want to delete ${deleteDialog.count} selected issue(s)? This action cannot be undone.`
                    : 'Are you sure you want to delete this issue? This action cannot be undone.'}
                </p>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={deleting}
                onClick={() => setDeleteDialog(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="bg-rose-600 text-white hover:bg-rose-700"
              >
                {deleting ? 'Deleting…' : 'Delete'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
