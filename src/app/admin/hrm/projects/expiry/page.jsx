'use client';

import * as React from 'react';
import {
  faArrowsRotate,
  faBell,
  faCalendarPlus,
  faCheckCircle,
  faClock,
  faExclamationTriangle,
  faMagnifyingGlass,
  faPauseCircle,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@/components/icons/FontAwesomeIcon';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { FormDrawer, DrawerFormField } from '@/components/common/drawers/FormDrawer';
import { toast } from '@/hooks/use-toast';
import { hrmError } from '@/modules/hrm/hrm-api';
import { HrmNotice, HrmStats } from '@/modules/hrm/HrmNotice';
import { AnimatedCounter } from '@/modules/hrm/AnimatedCounter';
import { hrmProjectsApi } from '@/modules/hrm/projects-api';

function formatDate(v) {
  if (!v) return '—';
  const d = new Date(v);
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

const ALERT_BADGE = {
  GREEN: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  YELLOW: 'bg-amber-50 text-amber-800 border-amber-200',
  ORANGE: 'bg-orange-50 text-orange-800 border-orange-200',
  RED: 'bg-rose-100 text-rose-800 border-rose-300',
  GREY: 'bg-slate-100 text-slate-600 border-slate-200',
};

export default function ProjectExpiryAlertsPage() {
  const [loading, setLoading] = React.useState(true);
  const [runningReminders, setRunningReminders] = React.useState(false);
  const [error, setError] = React.useState('');
  const [summary, setSummary] = React.useState({
    counts: {},
    expiringSoon: [],
    overdue: [],
    onHold: [],
    completed: [],
    all: [],
  });
  const [activeBucket, setActiveBucket] = React.useState('expiringSoon');
  const [search, setSearch] = React.useState('');

  const [extendOpen, setExtendOpen] = React.useState(false);
  const [targetProject, setTargetProject] = React.useState(null);
  const [extendForm, setExtendForm] = React.useState({ newEndDate: '', reason: '' });
  const [saving, setSaving] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await hrmProjectsApi.getDeadlinesSummary();
      setSummary(res || { counts: {}, expiringSoon: [], overdue: [], onHold: [], completed: [], all: [] });
    } catch (err) {
      setError(hrmError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const handleRunReminders = async () => {
    setRunningReminders(true);
    try {
      const res = await hrmProjectsApi.runDeadlineReminders();
      toast({
        title: 'Expiry reminder check completed',
        description: `Sent: ${res?.sent ?? 0} · Skipped: ${res?.skipped ?? 0} · Failed: ${res?.failed ?? 0}`,
      });
      await load();
    } catch (err) {
      toast({ title: 'Reminder check failed', description: hrmError(err), variant: 'destructive' });
    } finally {
      setRunningReminders(false);
    }
  };

  const openExtend = (proj) => {
    setTargetProject(proj);
    setExtendForm({
      newEndDate: proj.effectiveEndDate ? new Date(proj.effectiveEndDate).toISOString().slice(0, 10) : '',
      reason: '',
    });
    setExtendOpen(true);
  };

  const handleExtendSubmit = async (e) => {
    e.preventDefault();
    if (!targetProject || !extendForm.newEndDate || !extendForm.reason.trim()) return;
    setSaving(true);
    try {
      await hrmProjectsApi.extendProjectDeadline(targetProject.id, extendForm);
      toast({ title: 'Project deadline extended & reminders recalculated' });
      setExtendOpen(false);
      await load();
    } catch (err) {
      toast({ title: 'Extension failed', description: hrmError(err), variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const c = summary.counts || {};
  const stats = [
    { label: 'Expiring in 7 Days', value: <AnimatedCounter value={c.expiring7DaysCount ?? 0} />, icon: faClock },
    { label: 'Expiring in 3 Days', value: <AnimatedCounter value={c.expiring3DaysCount ?? 0} />, icon: faClock },
    { label: 'Due Tomorrow', value: <AnimatedCounter value={c.dueTomorrowCount ?? 0} />, icon: faBell },
    { label: 'Due Today', value: <AnimatedCounter value={c.dueTodayCount ?? 0} />, icon: faExclamationTriangle },
    { label: 'Overdue Projects', value: <AnimatedCounter value={c.overdueCount ?? 0} />, icon: faExclamationTriangle },
    { label: 'On Hold', value: <AnimatedCounter value={c.onHoldCount ?? 0} />, icon: faPauseCircle },
    { label: 'Completed', value: <AnimatedCounter value={c.completedCount ?? 0} />, icon: faCheckCircle },
  ];

  const rawRows =
    activeBucket === 'dueTomorrow'
      ? (summary.all || []).filter((p) => p.remainingDays === 1 && p.alertLevel !== 'GREY')
      : activeBucket === 'dueToday'
      ? (summary.all || []).filter((p) => p.remainingDays === 0 && p.alertLevel !== 'GREY')
      : summary[activeBucket] || [];

  const filteredRows = rawRows.filter((p) => {
    if (!search.trim()) return true;
    const s = search.trim().toLowerCase();
    return (
      p.name?.toLowerCase().includes(s) ||
      p.code?.toLowerCase().includes(s) ||
      p.projectManager?.toLowerCase().includes(s)
    );
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Project Expiry & Alerts"
        description="Monitor project deadlines, 7/3/1-day & overdue reminders, and extend timelines with audit history."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={load} disabled={loading}>
              <FontAwesomeIcon icon={faArrowsRotate} className={`mr-1.5 h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button
              size="sm"
              className="bg-slate-900 text-white hover:bg-slate-800"
              disabled={runningReminders}
              onClick={handleRunReminders}
            >
              <FontAwesomeIcon icon={faBell} className="mr-1.5 h-3.5 w-3.5" />
              {runningReminders ? 'Running Check...' : 'Run Expiry Reminders'}
            </Button>
          </div>
        }
      />

      <HrmNotice error={error} onRetry={load} />

      <HrmStats items={stats} />

      {/* Filter Tabs & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap gap-1.5 text-xs">
          {[
            { id: 'expiringSoon', label: `Expiring Soon (${c.expiringSoonCount ?? 0})` },
            { id: 'dueTomorrow', label: `Due Tomorrow (${c.dueTomorrowCount ?? 0})` },
            { id: 'dueToday', label: `Due Today (${c.dueTodayCount ?? 0})` },
            { id: 'overdue', label: `Overdue (${c.overdueCount ?? 0})` },
            { id: 'onHold', label: `On Hold (${c.onHoldCount ?? 0})` },
            { id: 'completed', label: `Completed (${c.completedCount ?? 0})` },
            { id: 'all', label: `All (${summary.all?.length ?? 0})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveBucket(tab.id)}
              className={`rounded-lg px-3 py-1.5 font-semibold transition-colors ${
                activeBucket === tab.id
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="relative w-64">
          <FontAwesomeIcon icon={faMagnifyingGlass} className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search project or manager..."
            className="h-9 pl-8 text-xs"
          />
        </div>
      </div>

      {/* Expiry Table */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50/80">
            <tr>
              <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Project Name</th>
              <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Project Manager</th>
              <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Start Date</th>
              <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Expected End Date</th>
              <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Remaining Days</th>
              <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Completion %</th>
              <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Current Status</th>
              <th className="px-4 py-3 text-right text-[10px] font-semibold uppercase tracking-wider text-slate-400">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={8} className="px-4 py-10 text-center text-slate-500">Loading project deadlines...</td></tr>
            ) : filteredRows.length === 0 ? (
              <tr><td colSpan={8} className="px-4 py-10 text-center text-slate-500">No projects match this deadline filter.</td></tr>
            ) : (
              filteredRows.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{p.name}</div>
                    <div className="text-[11px] text-slate-500">{p.code}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{p.projectManager}</td>
                  <td className="px-4 py-3 text-slate-700">{formatDate(p.startDate)}</td>
                  <td className="px-4 py-3 text-slate-700">{formatDate(p.effectiveEndDate || p.expectedEndDate)}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${ALERT_BADGE[p.alertLevel] || ''}`}>
                      {p.alertLabel}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-200">
                        <div className="h-full rounded-full bg-slate-900 transition-all duration-500" style={{ width: `${p.progressPercent || 0}%` }} />
                      </div>
                      <span className="font-semibold text-slate-700">{p.progressPercent || 0}%</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-700">{p.status?.replace('_', ' ')}</td>
                  <td className="px-4 py-3 text-right">
                    {!p.isArchived && p.status !== 'COMPLETED' && p.status !== 'CANCELLED' && (
                      <Button variant="outline" size="sm" className="h-7 px-2 text-[11px]" onClick={() => openExtend(p)}>
                        <FontAwesomeIcon icon={faCalendarPlus} className="mr-1 h-3 w-3" />
                        Extend
                      </Button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <FormDrawer
        open={extendOpen}
        onOpenChange={setExtendOpen}
        title={`Extend Deadline: ${targetProject?.name || ''}`}
        description="Provide a mandatory reason. Outdated reminders are cancelled and new reminders are calculated."
        onSubmit={handleExtendSubmit}
        submitLabel={saving ? 'Extending...' : 'Extend Deadline'}
      >
        <DrawerFormField label="New Expected End Date" required>
          <Input
            required
            type="date"
            value={extendForm.newEndDate}
            onChange={(e) => setExtendForm((p) => ({ ...p, newEndDate: e.target.value }))}
            className="h-9 text-xs"
          />
        </DrawerFormField>
        <DrawerFormField label="Reason for Extension" required>
          <Input
            required
            value={extendForm.reason}
            onChange={(e) => setExtendForm((p) => ({ ...p, reason: e.target.value }))}
            placeholder="Explain why the deadline is being extended..."
            className="h-9 text-xs"
          />
        </DrawerFormField>
      </FormDrawer>
    </div>
  );
}
