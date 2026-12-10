'use client';

import * as React from 'react';
import {
  faBug,
  faCheckCircle,
  faCircleExclamation,
  faClock,
  faComment,
  faExclamationTriangle,
  faMagnifyingGlass,
  faPaperPlane,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@/components/icons/FontAwesomeIcon';
import { PageHeader } from '@/components/common/PageHeader';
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

const SEVERITY_BADGE = {
  CRITICAL: 'bg-rose-100 text-rose-800 border-rose-300',
  HIGH: 'bg-orange-50 text-orange-800 border-orange-200',
  MEDIUM: 'bg-amber-50 text-amber-800 border-amber-200',
  LOW: 'bg-slate-100 text-slate-600 border-slate-200',
};

const STATUS_BADGE = {
  OPEN: 'bg-rose-50 text-rose-700',
  IN_PROGRESS: 'bg-blue-50 text-blue-700',
  RESOLVED: 'bg-emerald-50 text-emerald-700',
  CLOSED: 'bg-slate-100 text-slate-500',
  REOPENED: 'bg-amber-50 text-amber-800',
};

export default function ProjectIssuesPage() {
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [issues, setIssues] = React.useState([]);
  const [projects, setProjects] = React.useState([]);
  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState('ALL');
  const [severityFilter, setSeverityFilter] = React.useState('ALL');
  const [projectFilter, setProjectFilter] = React.useState('ALL');

  // Detail drawer
  const [detailOpen, setDetailOpen] = React.useState(false);
  const [selectedIssue, setSelectedIssue] = React.useState(null);
  const [issueDetail, setIssueDetail] = React.useState(null);
  const [comment, setComment] = React.useState('');
  const [statusUpdate, setStatusUpdate] = React.useState('');

  const load = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [issueRes, projRes] = await Promise.all([
        hrmProjectsApi.listIssues({
          search: search.trim() || undefined,
          status: statusFilter !== 'ALL' ? statusFilter : undefined,
          severity: severityFilter !== 'ALL' ? severityFilter : undefined,
          projectId: projectFilter !== 'ALL' ? Number(projectFilter) : undefined,
        }),
        hrmProjectsApi.listProjects({ limit: 100 }),
      ]);
      setIssues(Array.isArray(issueRes) ? issueRes : issueRes?.items || []);
      setProjects(projRes?.items || []);
    } catch (err) {
      setError(hrmError(err));
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, severityFilter, projectFilter]);

  React.useEffect(() => {
    load();
  }, [load]);

  const openIssueDetail = async (issue) => {
    setSelectedIssue(issue);
    setStatusUpdate(issue.status || '');
    setComment('');
    setDetailOpen(true);
    try {
      const detail = await hrmProjectsApi.getIssue(issue.id);
      setIssueDetail(detail);
    } catch (err) {
      toast({ title: 'Failed to load issue', description: hrmError(err), variant: 'destructive' });
    }
  };

  const handleStatusUpdate = async () => {
    if (!selectedIssue || !statusUpdate || statusUpdate === selectedIssue.status) return;
    try {
      await hrmProjectsApi.updateIssue(selectedIssue.id, { status: statusUpdate });
      toast({ title: `Issue status updated to ${statusUpdate}` });
      await load();
      const detail = await hrmProjectsApi.getIssue(selectedIssue.id);
      setIssueDetail(detail);
      setSelectedIssue({ ...selectedIssue, status: statusUpdate });
    } catch (err) {
      toast({ title: 'Update failed', description: hrmError(err), variant: 'destructive' });
    }
  };

  const handleAddComment = async () => {
    if (!selectedIssue || !comment.trim()) return;
    try {
      await hrmProjectsApi.addIssueComment(selectedIssue.id, { content: comment.trim() });
      toast({ title: 'Comment added' });
      setComment('');
      const detail = await hrmProjectsApi.getIssue(selectedIssue.id);
      setIssueDetail(detail);
    } catch (err) {
      toast({ title: 'Comment failed', description: hrmError(err), variant: 'destructive' });
    }
  };

  const openCount = issues.filter((i) => i.status === 'OPEN' || i.status === 'REOPENED').length;
  const inProgressCount = issues.filter((i) => i.status === 'IN_PROGRESS').length;
  const resolvedCount = issues.filter((i) => i.status === 'RESOLVED').length;
  const criticalCount = issues.filter((i) => i.severity === 'CRITICAL' && i.status !== 'CLOSED' && i.status !== 'RESOLVED').length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Issues & Bugs"
        description="Track, manage, and resolve project issues and bugs with severity levels and status workflows."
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
            <div className="flex items-center gap-2">
              <FontAwesomeIcon icon={s.icon} className={`h-3.5 w-3.5 ${s.color}`} />
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{s.label}</span>
            </div>
            <div className={`mt-1 text-xl font-bold ${s.color}`}>{s.value}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="relative flex-1 min-w-[200px]">
          <FontAwesomeIcon icon={faMagnifyingGlass} className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search issue title, description..."
            className="h-9 pl-8 text-xs"
          />
        </div>
        <Select value={projectFilter} onValueChange={setProjectFilter}>
          <SelectTrigger className="h-9 w-48 text-xs"><SelectValue placeholder="All Projects" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Projects</SelectItem>
            {projects.map((p) => (
              <SelectItem key={p.id} value={String(p.id)}>{p.name} ({p.code})</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="h-9 w-36 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Status</SelectItem>
            <SelectItem value="OPEN">Open</SelectItem>
            <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
            <SelectItem value="RESOLVED">Resolved</SelectItem>
            <SelectItem value="CLOSED">Closed</SelectItem>
            <SelectItem value="REOPENED">Reopened</SelectItem>
          </SelectContent>
        </Select>
        <Select value={severityFilter} onValueChange={setSeverityFilter}>
          <SelectTrigger className="h-9 w-36 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Severity</SelectItem>
            <SelectItem value="CRITICAL">Critical</SelectItem>
            <SelectItem value="HIGH">High</SelectItem>
            <SelectItem value="MEDIUM">Medium</SelectItem>
            <SelectItem value="LOW">Low</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Issues Table */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50/80">
            <tr>
              <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Issue</th>
              <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Project</th>
              <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Severity</th>
              <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Status</th>
              <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Reporter</th>
              <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Assigned To</th>
              <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Created</th>
              <th className="px-4 py-3 text-right text-[10px] font-semibold uppercase tracking-wider text-slate-400">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={8} className="px-4 py-10 text-center text-slate-500">Loading issues...</td></tr>
            ) : issues.length === 0 ? (
              <tr><td colSpan={8} className="px-4 py-10 text-center text-slate-500">No issues found matching your filters.</td></tr>
            ) : (
              issues.map((issue) => (
                <tr key={issue.id} className="hover:bg-slate-50/70 transition-colors cursor-pointer" onClick={() => openIssueDetail(issue)}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <FontAwesomeIcon icon={faBug} className="h-3.5 w-3.5 text-slate-400" />
                      <div>
                        <div className="font-semibold text-slate-900">{issue.title}</div>
                        {issue.description && (
                          <div className="text-[11px] text-slate-500 truncate max-w-xs">{issue.description}</div>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                      {issue.project?.code || issue.projectCode || '—'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${SEVERITY_BADGE[issue.severity] || SEVERITY_BADGE.LOW}`}>
                      {issue.severity || 'LOW'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex rounded-md px-2 py-0.5 text-[10px] font-semibold ${STATUS_BADGE[issue.status] || STATUS_BADGE.OPEN}`}>
                      {issue.status?.replace('_', ' ') || 'OPEN'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {issue.reporter?.fullName || issue.reporterName || '—'}
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {issue.assignee?.fullName || issue.assigneeName || 'Unassigned'}
                  </td>
                  <td className="px-4 py-3 text-slate-500">{formatDate(issue.createdAt)}</td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 px-2 text-[11px]"
                      onClick={(e) => {
                        e.stopPropagation();
                        openIssueDetail(issue);
                      }}
                    >
                      View
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Issue Detail Drawer */}
      <FormDrawer
        open={detailOpen}
        onOpenChange={setDetailOpen}
        title={selectedIssue?.title || 'Issue Detail'}
        description={`${selectedIssue?.project?.name || ''} · ${selectedIssue?.severity || ''} severity`}
        onSubmit={(e) => { e.preventDefault(); handleStatusUpdate(); }}
        submitLabel="Update Status"
      >
        {issueDetail ? (
          <div className="space-y-5">
            {/* Info Grid */}
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Status</span>
                <div className={`mt-0.5 inline-flex rounded-md px-2 py-0.5 text-[10px] font-semibold ${STATUS_BADGE[issueDetail.status] || ''}`}>
                  {issueDetail.status?.replace('_', ' ')}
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
                <div className="mt-0.5 font-medium text-slate-900">{issueDetail.reporter?.fullName || '—'}</div>
              </div>
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Assigned To</span>
                <div className="mt-0.5 font-medium text-slate-900">{issueDetail.assignee?.fullName || 'Unassigned'}</div>
              </div>
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Created</span>
                <div className="mt-0.5 text-slate-700">{formatDate(issueDetail.createdAt)}</div>
              </div>
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Updated</span>
                <div className="mt-0.5 text-slate-700">{formatDate(issueDetail.updatedAt)}</div>
              </div>
            </div>

            {/* Description */}
            {issueDetail.description && (
              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">Description</div>
                <div className="text-xs text-slate-700 whitespace-pre-wrap">{issueDetail.description}</div>
              </div>
            )}

            {/* Status Update */}
            <DrawerFormField label="Change Status">
              <Select value={statusUpdate} onValueChange={setStatusUpdate}>
                <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED', 'REOPENED'].map((s) => (
                    <SelectItem key={s} value={s}>{s.replace('_', ' ')}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </DrawerFormField>

            {/* Comments */}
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
                      <div className="text-slate-700 whitespace-pre-wrap">{c.content}</div>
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
    </div>
  );
}
