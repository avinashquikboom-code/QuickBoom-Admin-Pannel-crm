'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bug,
  CheckSquare,
  Paperclip,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import {
  Badge,
  Card,
  EmptyState,
  LoadingState,
  Page,
  PageHeader,
  Segmented,
  StatusBadge,
  btn,
  fmtDate,
  inputCls,
  pretty,
  priorityTone,
} from '@/components/developer/ui';
import { AttachmentManager } from '@/components/developer/AttachmentManager';
import { DevDataTable } from '@/components/developer/DevDataTable';
import { devApiGet, devApiPatch, devApiPost, extractList } from '@/lib/api/developer-client';

const PAGE_SIZE = 12;

export default function UnifiedWorkManagementPage() {
  const [tasks, setTasks] = useState([]);
  const [issues, setIssues] = useState([]);
  const [projects, setProjects] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('ALL'); // ALL | TASK | ISSUE
  const [search, setSearch] = useState('');
  const [projectFilter, setProjectFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [createType, setCreateType] = useState('TASK'); // TASK | ISSUE
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    title: '',
    description: '',
    projectId: '',
    assigneeId: '',
    priority: 'MEDIUM',
    dueDate: '',
    issueType: 'BUG',
    stepsToReproduce: '',
    expectedResult: '',
    actualResult: '',
    attachments: [],
  });

  const [selectedItem, setSelectedItem] = useState(null); // { kind: 'TASK' | 'ISSUE', data }

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [tRes, iRes, pRes, mRes] = await Promise.all([
        devApiGet('/dev-app/tasks').catch(() => ({ items: [] })),
        devApiGet('/dev-app/issues').catch(() => ({ items: [] })),
        devApiGet('/dev-app/projects').catch(() => ({ items: [] })),
        devApiGet('/dev-app/team-members').catch(() => ({ items: [] })),
      ]);
      setTasks(extractList(tRes, ['items', 'tasks', 'data']));
      setIssues(extractList(iRes, ['items', 'issues', 'data']));
      setProjects(extractList(pRes, ['items', 'projects', 'data']));
      setMembers(extractList(mRes, ['items', 'members', 'data']));
    } catch (err) {
      toast.error(err?.message || 'Unable to load Work Management');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const unifiedItems = useMemo(() => {
    const taskRows = tasks.map((t) => ({
      uid: `TASK-${t.id}`,
      id: t.id,
      kind: 'TASK',
      title: t.title,
      projectId: t.projectId || t.project?.id,
      projectName: t.project?.name || 'General',
      priority: t.priority || 'MEDIUM',
      status: t.status || 'PENDING',
      date: t.dueDate || t.createdAt,
      attachments: Array.isArray(t.attachments) ? t.attachments : [],
      raw: t,
    }));
    const issueRows = issues.map((i) => ({
      uid: `ISSUE-${i.id}`,
      id: i.id,
      kind: 'ISSUE',
      title: i.title || i.summary,
      projectId: i.projectId || i.project?.id,
      projectName: i.project?.name || 'Project',
      priority: i.severity || i.priority || 'MEDIUM',
      status: i.status || 'OPEN',
      date: i.createdAt,
      attachments: Array.isArray(i.attachmentsJson) ? i.attachmentsJson : [],
      raw: i,
    }));

    return [...taskRows, ...issueRows]
      .filter((item) => {
        if (tab !== 'ALL' && item.kind !== tab) return false;
        if (projectFilter && String(item.projectId) !== String(projectFilter)) return false;
        if (priorityFilter && String(item.priority).toUpperCase() !== priorityFilter) return false;
        if (statusFilter && String(item.status).toUpperCase() !== statusFilter) return false;
        if (search.trim()) {
          const q = search.trim().toLowerCase();
          return (
            String(item.title || '').toLowerCase().includes(q) ||
            String(item.projectName || '').toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => new Date(b.raw?.updatedAt || b.raw?.createdAt || 0).getTime() - new Date(a.raw?.updatedAt || a.raw?.createdAt || 0).getTime());
  }, [tasks, issues, tab, projectFilter, priorityFilter, statusFilter, search]);

  const totalPages = Math.max(1, Math.ceil(unifiedItems.length / PAGE_SIZE));
  const pagedItems = unifiedItems.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => {
    setPage(1);
  }, [tab, projectFilter, priorityFilter, statusFilter, search]);

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.projectId) {
      toast.error('Title and Project are required.');
      return;
    }
    setSubmitting(true);
    try {
      if (createType === 'TASK') {
        await devApiPost('/dev-app/tasks', {
          title: form.title.trim(),
          description: form.description.trim() || undefined,
          projectId: Number(form.projectId),
          assignedToId: form.assigneeId ? Number(form.assigneeId) : undefined,
          priority: form.priority,
          dueDate: form.dueDate || undefined,
          attachments: form.attachments,
        });
        toast.success('Task created');
      } else {
        await devApiPost('/dev-app/issues', {
          title: form.title.trim(),
          description: form.description.trim() || undefined,
          projectId: Number(form.projectId),
          issueType: form.issueType,
          severity: form.priority,
          priority: form.priority,
          stepsToReproduce: form.stepsToReproduce.trim() || undefined,
          expectedResult: form.expectedResult.trim() || undefined,
          actualResult: form.actualResult.trim() || undefined,
          attachmentsJson: form.attachments,
        });
        toast.success('Issue reported');
      }
      setCreateOpen(false);
      setForm({
        title: '',
        description: '',
        projectId: '',
        assigneeId: '',
        priority: 'MEDIUM',
        dueDate: '',
        issueType: 'BUG',
        stepsToReproduce: '',
        expectedResult: '',
        actualResult: '',
        attachments: [],
      });
      await loadAll();
    } catch (err) {
      toast.error(err?.message || 'Unable to submit');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAttachToExisting = async (newItems) => {
    if (!selectedItem) return;
    const { kind, raw } = selectedItem;
    const endpoint =
      kind === 'TASK'
        ? `/dev-app/tasks/${raw.id}/attachments`
        : `/dev-app/issues/${raw.id}/attachments`;
    const res = await devApiPost(endpoint, { attachments: newItems });
    const updatedAtts = res?.attachments || [...(kind === 'TASK' ? raw.attachments || [] : raw.attachmentsJson || []), ...newItems];
    setSelectedItem((prev) =>
      prev
        ? {
            ...prev,
            raw: {
              ...prev.raw,
              ...(kind === 'TASK' ? { attachments: updatedAtts } : { attachmentsJson: updatedAtts }),
            },
          }
        : null,
    );
    await loadAll();
  };

  const handleStatusUpdate = async (newStatus) => {
    if (!selectedItem) return;
    const { kind, raw } = selectedItem;
    try {
      if (kind === 'TASK') {
        await devApiPatch(`/dev-app/tasks/${raw.id}/status`, { status: newStatus });
      } else {
        await devApiPatch(`/dev-app/issues/${raw.id}`, { status: newStatus });
      }
      toast.success('Status updated');
      setSelectedItem((prev) => (prev ? { ...prev, raw: { ...prev.raw, status: newStatus } } : null));
      await loadAll();
    } catch (err) {
      toast.error(err?.message || 'Failed to update status');
    }
  };

  if (loading) return <LoadingState label="Loading Work Management…" />;

  return (
    <Page>
      <PageHeader
        eyebrow="Developer Workspace"
        title="Work Management"
        subtitle="Unified view of your assigned tasks and reported issues & bugs."
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setCreateType('TASK');
                setCreateOpen(true);
              }}
              className={btn.primary}
            >
              <Plus className="h-4 w-4" /> Create Task
            </button>
            <button
              type="button"
              onClick={() => {
                setCreateType('ISSUE');
                setCreateOpen(true);
              }}
              className={btn.dark}
            >
              <Bug className="h-4 w-4" /> Report Issue
            </button>
          </div>
        }
      />

      {/* Unified Filter Bar */}
      <Card className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Segmented
            value={tab}
            onChange={setTab}
            options={[
              { value: 'ALL', label: `All (${tasks.length + issues.length})` },
              { value: 'TASK', label: `Tasks (${tasks.length})` },
              { value: 'ISSUE', label: `Issues & Bugs (${issues.length})` },
            ]}
          />
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks & issues…"
              className={`${inputCls} pl-8`}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <select value={projectFilter} onChange={(e) => setProjectFilter(e.target.value)} className={inputCls}>
            <option value="">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className={inputCls}>
            <option value="">All Priorities / Severities</option>
            {['LOW', 'MEDIUM', 'HIGH', 'CRITICAL', 'URGENT'].map((p) => (
              <option key={p} value={p}>{pretty(p)}</option>
            ))}
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={inputCls}>
            <option value="">All Statuses</option>
            {['PENDING', 'OPEN', 'IN_PROGRESS', 'UNDER_REVIEW', 'BLOCKED', 'COMPLETED', 'RESOLVED', 'CLOSED'].map((s) => (
              <option key={s} value={s}>{pretty(s)}</option>
            ))}
          </select>
        </div>
      </Card>

      {/* Unified List */}
      <Card>
        {filteredItems.length === 0 ? (
          <EmptyState icon={CheckSquare} title="No matching work items" text="Try adjusting filters or create a new task/issue." />
        ) : (
          <>
            <ul className="divide-y divide-slate-100 md:hidden">
              {pagedItems.map((item) => (
                <li key={item.uid}>
                  <button
                    type="button"
                    onClick={() => setSelectedItem({ kind: item.kind, raw: item.raw })}
                    className="flex w-full flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-left transition hover:bg-slate-50/80"
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <span
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                          item.kind === 'TASK' ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'
                        }`}
                      >
                        {item.kind === 'TASK' ? <CheckSquare className="h-4 w-4" /> : <Bug className="h-4 w-4" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone={item.kind === 'TASK' ? 'emerald' : 'amber'}>{item.kind === 'TASK' ? 'Task' : 'Issue'}</Badge>
                          <span className="truncate text-sm font-semibold text-slate-900">{item.title}</span>
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          {item.projectName} · {item.kind === 'TASK' ? 'Due' : 'Reported'} {fmtDate(item.date)}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {item.attachments.length > 0 && (
                        <Badge tone="slate">
                          <Paperclip className="mr-1 h-3 w-3" /> {item.attachments.length}
                        </Badge>
                      )}
                      <Badge tone={priorityTone(item.priority)}>{pretty(item.priority)}</Badge>
                      <StatusBadge status={item.status} />
                    </div>
                  </button>
                </li>
              ))}
            </ul>

            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-xs text-slate-600 md:hidden">
                <span>Page {page} of {totalPages}</span>
                <div className="flex gap-2">
                  <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className={btn.ghost}>Prev</button>
                  <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className={btn.ghost}>Next</button>
                </div>
              </div>
            )}

            <div className="hidden md:block">
              <DevDataTable
                data={filteredItems}
                pageSize={15}
                onRowClick={(item) => setSelectedItem({ kind: item.kind, raw: item.raw })}
                columns={[
                  {
                    accessorKey: 'kind',
                    header: 'Type',
                    cell: ({ row }) => (
                      <Badge tone={row.original.kind === 'TASK' ? 'emerald' : 'amber'}>
                        {row.original.kind === 'TASK' ? 'Task' : 'Issue'}
                      </Badge>
                    ),
                  },
                  {
                    accessorKey: 'title',
                    header: 'Title',
                    cell: ({ row }) => (
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="truncate font-semibold text-slate-900">{row.original.title}</span>
                        {row.original.attachments.length > 0 && (
                          <Badge tone="slate">
                            <Paperclip className="mr-1 h-3 w-3" /> {row.original.attachments.length}
                          </Badge>
                        )}
                      </div>
                    ),
                  },
                  {
                    accessorKey: 'projectName',
                    header: 'Project',
                    cell: ({ row }) => <span className="text-slate-600">{row.original.projectName}</span>,
                  },
                  {
                    accessorKey: 'date',
                    header: 'Date',
                    cell: ({ row }) => <span className="text-slate-600">{fmtDate(row.original.date)}</span>,
                  },
                  {
                    accessorKey: 'priority',
                    header: 'Priority',
                    cell: ({ row }) => (
                      <Badge tone={priorityTone(row.original.priority)}>{pretty(row.original.priority)}</Badge>
                    ),
                  },
                  {
                    accessorKey: 'status',
                    header: 'Status',
                    cell: ({ row }) => <StatusBadge status={row.original.status} />,
                  },
                ]}
              />
            </div>
          </>
        )}
      </Card>

      {/* Create Task / Report Issue Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div className="flex items-center gap-3">
                <h3 className="text-base font-bold text-slate-900">
                  {createType === 'TASK' ? 'Create Task' : 'Report Issue & Bug'}
                </h3>
                <Segmented
                  value={createType}
                  onChange={setCreateType}
                  options={[
                    { value: 'TASK', label: 'Task' },
                    { value: 'ISSUE', label: 'Issue' },
                  ]}
                />
              </div>
              <button type="button" onClick={() => setCreateOpen(false)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="flex-1 space-y-4 overflow-y-auto p-6 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Title *</label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder={createType === 'TASK' ? 'Enter task title…' : 'Enter issue summary…'}
                  className={inputCls}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Project *</label>
                  <select required value={form.projectId} onChange={(e) => setForm({ ...form, projectId: e.target.value })} className={inputCls}>
                    <option value="">Select project…</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    {createType === 'TASK' ? 'Priority' : 'Severity / Priority'}
                  </label>
                  <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className={inputCls}>
                    {['LOW', 'MEDIUM', 'HIGH', 'CRITICAL', 'URGENT'].map((p) => (
                      <option key={p} value={p}>{pretty(p)}</option>
                    ))}
                  </select>
                </div>
              </div>

              {createType === 'TASK' ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Assignee</label>
                    <select value={form.assigneeId} onChange={(e) => setForm({ ...form, assigneeId: e.target.value })} className={inputCls}>
                      <option value="">Assign to self / unassigned</option>
                      {members.map((m) => (
                        <option key={m.id} value={m.id}>{[m.firstName, m.lastName].filter(Boolean).join(' ') || m.email}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Due Date</label>
                    <input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} className={inputCls} />
                  </div>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">Issue Type</label>
                      <select value={form.issueType} onChange={(e) => setForm({ ...form, issueType: e.target.value })} className={inputCls}>
                        {['BUG', 'UI_ISSUE', 'PERFORMANCE', 'SECURITY', 'ENHANCEMENT'].map((t) => (
                          <option key={t} value={t}>{pretty(t)}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Steps to Reproduce</label>
                    <textarea rows={2} value={form.stepsToReproduce} onChange={(e) => setForm({ ...form, stepsToReproduce: e.target.value })} className={`${inputCls} h-auto py-2`} />
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">Expected Result</label>
                      <textarea rows={2} value={form.expectedResult} onChange={(e) => setForm({ ...form, expectedResult: e.target.value })} className={`${inputCls} h-auto py-2`} />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">Actual Result</label>
                      <textarea rows={2} value={form.actualResult} onChange={(e) => setForm({ ...form, actualResult: e.target.value })} className={`${inputCls} h-auto py-2`} />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="mb-1 block font-semibold text-slate-700">Description</label>
                <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={`${inputCls} h-auto py-2`} />
              </div>

              <AttachmentManager
                attachments={form.attachments}
                onChange={(atts) => setForm((prev) => ({ ...prev, attachments: atts }))}
              />

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button type="button" onClick={() => setCreateOpen(false)} className={btn.ghost}>Cancel</button>
                <button type="submit" disabled={submitting} className={btn.primary}>
                  {submitting ? 'Submitting…' : createType === 'TASK' ? 'Create Task' : 'Report Issue'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div className="flex min-w-0 items-center gap-2">
                <Badge tone={selectedItem.kind === 'TASK' ? 'emerald' : 'amber'}>
                  {selectedItem.kind === 'TASK' ? 'Task' : 'Issue'} #{selectedItem.raw.id}
                </Badge>
                <h3 className="truncate text-base font-bold text-slate-900">{selectedItem.raw.title || selectedItem.raw.summary}</h3>
              </div>
              <button type="button" onClick={() => setSelectedItem(null)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto p-6 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={selectedItem.raw.status} />
                <Badge tone={priorityTone(selectedItem.raw.severity || selectedItem.raw.priority)}>
                  {pretty(selectedItem.raw.severity || selectedItem.raw.priority || 'MEDIUM')}
                </Badge>
                <select
                  value={selectedItem.raw.status || ''}
                  onChange={(e) => handleStatusUpdate(e.target.value)}
                  className="h-7 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium"
                >
                  {(selectedItem.kind === 'TASK'
                    ? ['PENDING', 'IN_PROGRESS', 'BLOCKED', 'COMPLETED']
                    : ['OPEN', 'IN_PROGRESS', 'UNDER_REVIEW', 'RESOLVED', 'CLOSED']
                  ).map((st) => (
                    <option key={st} value={st}>{pretty(st)}</option>
                  ))}
                </select>
              </div>
              {selectedItem.raw.relatedTask && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-emerald-900">
                  <span className="font-semibold">Linked Task #{selectedItem.raw.relatedTask.id}:</span>{' '}
                  {selectedItem.raw.relatedTask.title}{' '}
                  <span className="text-emerald-700">({selectedItem.raw.relatedTask.status})</span>
                </div>
              )}
              {selectedItem.raw.reportedByName && (
                <p className="text-slate-500">
                  Reported by <span className="font-semibold text-slate-700">{selectedItem.raw.reportedByName}</span>
                </p>
              )}
              {selectedItem.raw.description && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-slate-700 whitespace-pre-wrap">
                  {selectedItem.raw.description}
                </div>
              )}
              {selectedItem.raw.reproductionSteps && (
                <div className="rounded-lg border border-slate-200 bg-white p-3 text-slate-700 whitespace-pre-wrap">
                  <div className="mb-1 text-[11px] font-semibold uppercase text-slate-400">Steps to Reproduce</div>
                  {selectedItem.raw.reproductionSteps}
                </div>
              )}
              {(selectedItem.raw.expectedResult || selectedItem.raw.actualResult) && (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {selectedItem.raw.expectedResult && (
                    <div className="rounded-lg border border-slate-200 bg-white p-3 text-slate-700">
                      <div className="mb-1 text-[11px] font-semibold uppercase text-slate-400">Expected Result</div>
                      {selectedItem.raw.expectedResult}
                    </div>
                  )}
                  {selectedItem.raw.actualResult && (
                    <div className="rounded-lg border border-slate-200 bg-white p-3 text-slate-700">
                      <div className="mb-1 text-[11px] font-semibold uppercase text-slate-400">Actual Result</div>
                      {selectedItem.raw.actualResult}
                    </div>
                  )}
                </div>
              )}
              <AttachmentManager
                attachments={
                  selectedItem.kind === 'TASK'
                    ? selectedItem.raw.attachments || []
                    : selectedItem.raw.attachmentsJson || []
                }
                onAttachImmediate={handleAttachToExisting}
              />
            </div>
          </div>
        </div>
      )}
    </Page>
  );
}
