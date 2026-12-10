'use client';

import * as React from 'react';
import {
  faCheckCircle,
  faClock,
  faExclamationTriangle,
  faPlus,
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
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export default function ProjectTimelinePage() {
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [projects, setProjects] = React.useState([]);
  const [selectedProjectId, setSelectedProjectId] = React.useState('');
  const [projectDetail, setProjectDetail] = React.useState(null);
  const [viewMode, setViewMode] = React.useState('timeline');

  const [msOpen, setMsOpen] = React.useState(false);
  const [msForm, setMsForm] = React.useState({
    title: '',
    description: '',
    dueDate: new Date().toISOString().slice(0, 10),
    weightPercent: '25',
  });

  const loadProjects = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await hrmProjectsApi.listProjects({ limit: 50 });
      const items = res?.items || [];
      setProjects(items);
      if (!selectedProjectId && items[0]?.id) {
        setSelectedProjectId(String(items[0].id));
      }
    } catch (err) {
      setError(hrmError(err));
    } finally {
      setLoading(false);
    }
  }, [selectedProjectId]);

  const loadDetail = React.useCallback(async (id) => {
    if (!id) return;
    try {
      const detail = await hrmProjectsApi.getProject(Number(id));
      setProjectDetail(detail);
    } catch (err) {
      setError(hrmError(err));
    }
  }, []);

  React.useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  React.useEffect(() => {
    if (selectedProjectId) loadDetail(selectedProjectId);
  }, [selectedProjectId, loadDetail]);

  const handleCreateMilestone = async (e) => {
    e.preventDefault();
    if (!selectedProjectId) return;
    try {
      await hrmProjectsApi.createMilestone(Number(selectedProjectId), {
        title: msForm.title.trim(),
        description: msForm.description.trim() || undefined,
        dueDate: msForm.dueDate,
        weightPercent: Number(msForm.weightPercent || 0),
      });
      toast({ title: 'Milestone added' });
      setMsOpen(false);
      await loadDetail(selectedProjectId);
    } catch (err) {
      toast({ title: 'Failed', description: hrmError(err), variant: 'destructive' });
    }
  };

  const toggleMilestoneComplete = async (m) => {
    try {
      const nextStatus = m.status === 'COMPLETED' ? 'IN_PROGRESS' : 'COMPLETED';
      await hrmProjectsApi.updateMilestone(m.id, { status: nextStatus });
      toast({ title: `Milestone marked ${nextStatus}` });
      await loadDetail(selectedProjectId);
    } catch (err) {
      toast({ title: 'Failed', description: hrmError(err), variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Timeline & Milestones"
        description="Track project start dates, deadlines, milestones, and auto-calculated completion percentages."
        actions={
          <Button
            size="sm"
            className="bg-slate-900 text-white hover:bg-slate-800"
            disabled={!selectedProjectId}
            onClick={() => setMsOpen(true)}
          >
            <FontAwesomeIcon icon={faPlus} className="mr-1.5 h-3.5 w-3.5" />
            Add Milestone
          </Button>
        }
      />

      <HrmNotice error={error} onRetry={loadProjects} />

      <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <Select value={selectedProjectId} onValueChange={setSelectedProjectId}>
          <SelectTrigger className="h-9 w-72 text-xs">
            <SelectValue placeholder={loading ? 'Loading projects...' : 'Select project'} />
          </SelectTrigger>
          <SelectContent>
            {projects.map((p) => (
              <SelectItem key={p.id} value={String(p.id)}>
                {p.name} ({p.code})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {projectDetail && (
          <div className="flex flex-wrap gap-6 text-xs text-slate-700">
            <div>Start: <strong>{formatDate(projectDetail.startDate)}</strong></div>
            <div>Deadline: <strong>{formatDate(projectDetail.expectedEndDate)}</strong></div>
            <div>Auto Progress: <strong className="text-slate-900">{projectDetail.progressPercent || 0}%</strong></div>
          </div>
        )}
        <div className="ml-auto flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
          {[
            { id: 'timeline', label: 'Timeline' },
            { id: 'gantt', label: 'Gantt' },
            { id: 'calendar', label: 'Calendar' },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setViewMode(m.id)}
              className={`rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
                viewMode === m.id
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {projectDetail && viewMode === 'gantt' && (() => {
        const projStart = projectDetail.startDate ? new Date(projectDetail.startDate).getTime() : Date.now() - 7 * 86400000;
        const projEnd = projectDetail.expectedEndDate ? new Date(projectDetail.expectedEndDate).getTime() : projStart + 30 * 86400000;
        const span = Math.max(projEnd - projStart, 86400000);
        const items = [
          ...(projectDetail.milestones || []).map((m) => ({
            id: `ms-${m.id}`,
            title: m.title,
            kind: 'Milestone',
            status: m.status,
            start: m.dueDate ? new Date(m.dueDate).getTime() - 3 * 86400000 : projStart,
            end: m.dueDate ? new Date(m.dueDate).getTime() : projEnd,
            progress: m.status === 'COMPLETED' ? 100 : m.status === 'IN_PROGRESS' ? 50 : 0,
            dueDate: m.dueDate,
          })),
          ...(projectDetail.tasks || []).map((t) => ({
            id: `task-${t.id}`,
            title: t.title,
            kind: 'Task',
            status: t.status,
            start: t.startDate ? new Date(t.startDate).getTime() : projStart,
            end: t.dueDate ? new Date(t.dueDate).getTime() : projEnd,
            progress: t.status === 'DONE' ? 100 : t.status === 'IN_PROGRESS' || t.status === 'IN_REVIEW' ? 55 : 10,
            dueDate: t.dueDate,
          })),
        ];
        return (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Gantt Schedule View</h3>
              <span className="text-xs text-slate-500">
                {formatDate(projectDetail.startDate)} → {formatDate(projectDetail.expectedEndDate)}
              </span>
            </div>
            {items.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">No milestones or tasks to plot on Gantt chart.</div>
            ) : (
              <div className="space-y-3">
                {items.map((item) => {
                  const leftPct = Math.max(0, Math.min(92, ((item.start - projStart) / span) * 100));
                  const widthPct = Math.max(8, Math.min(100 - leftPct, ((item.end - item.start) / span) * 100));
                  return (
                    <div key={item.id} className="grid grid-cols-12 items-center gap-3">
                      <div className="col-span-4 truncate">
                        <span className={`mr-1.5 inline-block rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${item.kind === 'Milestone' ? 'bg-purple-50 text-purple-700' : 'bg-slate-100 text-slate-700'}`}>
                          {item.kind}
                        </span>
                        <span className="text-xs font-medium text-slate-800">{item.title}</span>
                      </div>
                      <div className="col-span-6 relative h-6 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`absolute top-1 bottom-1 rounded-full ${item.progress === 100 ? 'bg-slate-900' : 'bg-slate-500'}`}
                          style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                          title={`${item.title} (${item.status})`}
                        />
                      </div>
                      <div className="col-span-2 text-right text-[11px] text-slate-500">
                        {formatDate(item.dueDate)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })()}

      {projectDetail && viewMode === 'calendar' && (() => {
        const entries = [
          ...(projectDetail.milestones || []).map((m) => ({
            id: `ms-${m.id}`,
            date: m.dueDate ? String(m.dueDate).slice(0, 10) : 'Unscheduled',
            title: m.title,
            kind: 'Milestone',
            status: m.status,
          })),
          ...(projectDetail.tasks || []).map((t) => ({
            id: `task-${t.id}`,
            date: t.dueDate ? String(t.dueDate).slice(0, 10) : 'Unscheduled',
            title: t.title,
            kind: 'Task',
            status: t.status,
            assignee: t.assignedEmployee?.fullName,
          })),
        ].sort((a, b) => a.date.localeCompare(b.date));
        const grouped = entries.reduce((acc, item) => {
          acc[item.date] = acc[item.date] || [];
          acc[item.date].push(item);
          return acc;
        }, {});
        const dates = Object.keys(grouped);
        return (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="mb-4 text-sm font-semibold text-slate-900">Chronological Calendar Schedule</h3>
            {dates.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">No scheduled milestones or tasks.</div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {dates.map((dateKey) => (
                  <div key={dateKey} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                    <div className="mb-2 flex items-center justify-between border-b border-slate-200 pb-1.5">
                      <span className="text-xs font-semibold text-slate-900">
                        {dateKey === 'Unscheduled' ? 'Unscheduled' : formatDate(dateKey)}
                      </span>
                      <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-medium text-slate-700">
                        {grouped[dateKey].length} item{grouped[dateKey].length > 1 ? 's' : ''}
                      </span>
                    </div>
                    <div className="space-y-2">
                      {grouped[dateKey].map((item) => (
                        <div key={item.id} className="rounded-lg border border-slate-200 bg-white p-2 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-slate-800 truncate">{item.title}</span>
                            <span className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${item.kind === 'Milestone' ? 'bg-purple-50 text-purple-700' : 'bg-slate-100 text-slate-700'}`}>
                              {item.kind}
                            </span>
                          </div>
                          <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                            <span>{item.status}</span>
                            {item.assignee && <span>{item.assignee}</span>}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })()}

      {projectDetail && viewMode === 'timeline' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="mb-4 text-sm font-semibold text-slate-900">Milestones</h3>
            {(projectDetail.milestones || []).length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">No milestones added yet.</div>
            ) : (
              <div className="space-y-3">
                {projectDetail.milestones.map((m) => {
                  const isDelayed = m.status !== 'COMPLETED' && new Date(m.dueDate) < new Date();
                  return (
                    <div key={m.id} className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-xs transition-colors hover:bg-slate-50/70">
                      <div className="flex items-start gap-2.5">
                        <FontAwesomeIcon
                          icon={m.status === 'COMPLETED' ? faCheckCircle : isDelayed ? faExclamationTriangle : faClock}
                          className={`mt-0.5 h-4 w-4 ${
                            m.status === 'COMPLETED' ? 'text-emerald-600' : isDelayed ? 'text-rose-600' : 'text-amber-500'
                          }`}
                        />
                        <div>
                          <div className="font-semibold text-slate-900">{m.title}</div>
                          <div className="text-[11px] text-slate-500">
                            Due: {formatDate(m.dueDate)} · Weight: {m.weightPercent}% · {m.status}
                          </div>
                        </div>
                      </div>
                      <Button size="sm" variant="outline" className="h-7 px-2 text-[11px]" onClick={() => toggleMilestoneComplete(m)}>
                        {m.status === 'COMPLETED' ? 'Reopen' : 'Complete'}
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="mb-4 text-sm font-semibold text-slate-900">Task Deadlines</h3>
            {(projectDetail.tasks || []).length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">No tasks created for this project yet.</div>
            ) : (
              <div className="space-y-2.5">
                {projectDetail.tasks.map((t) => (
                  <div key={t.id} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs transition-colors hover:bg-slate-100/70">
                    <div>
                      <div className="font-medium text-slate-900">{t.title}</div>
                      <div className="text-[11px] text-slate-500">
                        Due: {formatDate(t.dueDate)} · {t.assignedEmployee ? `${t.assignedEmployee.firstName} ${t.assignedEmployee.lastName}` : 'Unassigned'}
                      </div>
                    </div>
                    <span className="font-semibold text-slate-900">{t.completionPercent || 0}% ({t.status})</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <FormDrawer
        open={msOpen}
        onOpenChange={setMsOpen}
        title="Add Project Milestone"
        description="Define a milestone deadline and weight toward project progress."
        onSubmit={handleCreateMilestone}
        submitLabel="Add Milestone"
      >
        <DrawerFormField label="Milestone Title" required>
          <Input required value={msForm.title} onChange={(e) => setMsForm((p) => ({ ...p, title: e.target.value }))} placeholder="e.g. Beta Release & QA Signoff" className="h-9 text-xs" />
        </DrawerFormField>
        <div className="grid grid-cols-2 gap-3">
          <DrawerFormField label="Due Date" required>
            <Input required type="date" value={msForm.dueDate} onChange={(e) => setMsForm((p) => ({ ...p, dueDate: e.target.value }))} className="h-9 text-xs" />
          </DrawerFormField>
          <DrawerFormField label="Weight %">
            <Input type="number" min="0" max="100" value={msForm.weightPercent} onChange={(e) => setMsForm((p) => ({ ...p, weightPercent: e.target.value }))} className="h-9 text-xs" />
          </DrawerFormField>
        </div>
        <DrawerFormField label="Description">
          <Textarea rows={2} value={msForm.description} onChange={(e) => setMsForm((p) => ({ ...p, description: e.target.value }))} className="text-xs" />
        </DrawerFormField>
      </FormDrawer>
    </div>
  );
}
