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
        title="Project Timeline & Milestones"
        description="Track project start dates, deadlines, milestones, and auto-calculated completion percentages."
        actions={
          <Button
            size="sm"
            className="bg-emerald-600 text-white hover:bg-emerald-700"
            disabled={!selectedProjectId}
            onClick={() => setMsOpen(true)}
          >
            <FontAwesomeIcon icon={faPlus} className="mr-1.5 h-3.5 w-3.5" />
            Add Milestone
          </Button>
        }
      />

      {error && <HrmNotice tone="error" title="Error loading timeline" message={error} />}

      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-white p-4">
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
            <div>Auto Progress: <strong className="text-emerald-700">{projectDetail.progressPercent || 0}%</strong></div>
          </div>
        )}
      </div>

      {projectDetail && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="mb-4 text-sm font-semibold text-slate-900">Milestones</h3>
            {(projectDetail.milestones || []).length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">No milestones added yet.</div>
            ) : (
              <div className="space-y-3">
                {projectDetail.milestones.map((m) => {
                  const isDelayed = m.status !== 'COMPLETED' && new Date(m.dueDate) < new Date();
                  return (
                    <div key={m.id} className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-xs">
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

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="mb-4 text-sm font-semibold text-slate-900">Task Deadlines</h3>
            {(projectDetail.tasks || []).length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">No tasks created for this project yet.</div>
            ) : (
              <div className="space-y-2.5">
                {projectDetail.tasks.map((t) => (
                  <div key={t.id} className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs">
                    <div>
                      <div className="font-medium text-slate-900">{t.title}</div>
                      <div className="text-[11px] text-slate-500">
                        Due: {formatDate(t.dueDate)} · {t.assignedEmployee ? `${t.assignedEmployee.firstName} ${t.assignedEmployee.lastName}` : 'Unassigned'}
                      </div>
                    </div>
                    <span className="font-semibold text-emerald-700">{t.completionPercent || 0}% ({t.status})</span>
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
