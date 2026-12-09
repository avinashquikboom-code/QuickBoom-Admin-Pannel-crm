'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  faArrowsRotate,
  faChartColumn,
  faCheckCircle,
  faClock,
  faCode,
  faDiagramProject,
  faExclamationTriangle,
  faIndianRupeeSign,
  faListCheck,
  faPauseCircle,
  faPeopleGroup,
  faPlus,
  faShieldHalved,
  faTimeline,
  faUserCheck,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@/components/icons/FontAwesomeIcon';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/common/Button';
import { formatCurrency } from '@/lib/currency';
import { hrmError } from '@/modules/hrm/hrm-api';
import { HrmNotice, HrmStats } from '@/modules/hrm/HrmNotice';
import { AnimatedCounter } from '@/modules/hrm/AnimatedCounter';
import { hrmProjectsApi } from '@/modules/hrm/projects-api';

const PIE_COLORS = ['#059669', '#3b82f6', '#f59e0b', '#10b981', '#6366f1', '#ef4444', '#64748b'];

export default function ProjectDashboardPage() {
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [data, setData] = React.useState({
    summary: {},
    statusChart: [],
    projectProgressChart: [],
    resourceAllocationChart: [],
    projectCostComparison: [],
    highestExpenseProjects: [],
    monthlyExpenseTrend: [],
  });
  const [deadlines, setDeadlines] = React.useState({
    counts: {},
    expiringSoon: [],
    overdue: [],
    onHold: [],
    completed: [],
    all: [],
  });
  const [deadlineFilter, setDeadlineFilter] = React.useState('expiringSoon');

  const load = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [res, dlRes] = await Promise.all([
        hrmProjectsApi.getDashboard(),
        hrmProjectsApi.getDeadlinesSummary().catch(() => null),
      ]);
      setData(
        res || {
          summary: {},
          statusChart: [],
          projectProgressChart: [],
          resourceAllocationChart: [],
          projectCostComparison: [],
          highestExpenseProjects: [],
          monthlyExpenseTrend: [],
        },
      );
      if (dlRes) setDeadlines(dlRes);
    } catch (err) {
      setError(hrmError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const s = data.summary || {};
  const stats = [
    { label: 'Total Projects', value: <AnimatedCounter value={s.totalProjects ?? 0} />, icon: faDiagramProject },
    { label: 'Active Projects', value: <AnimatedCounter value={s.activeProjects ?? 0} />, icon: faCode },
    { label: 'Upcoming Projects', value: <AnimatedCounter value={s.upcomingProjects ?? 0} />, icon: faClock },
    { label: 'Completed Projects', value: <AnimatedCounter value={s.completedProjects ?? 0} />, icon: faCheckCircle },
    { label: 'On-Hold Projects', value: <AnimatedCounter value={s.onHoldProjects ?? 0} />, icon: faPauseCircle },
    { label: 'Delayed Projects', value: <AnimatedCounter value={s.delayedProjects ?? 0} />, icon: faExclamationTriangle },
    { label: 'Assigned Employees', value: <AnimatedCounter value={s.totalAssignedEmployees ?? 0} />, icon: faPeopleGroup },
    { label: 'Available Employees', value: <AnimatedCounter value={s.availableEmployees ?? 0} />, icon: faUserCheck },
    { label: 'Estimated Budget', value: <AnimatedCounter value={s.totalEstimatedProjectCost || 0} currency />, icon: faIndianRupeeSign },
    { label: 'Actual Project Cost', value: <AnimatedCounter value={s.actualProjectCost || 0} currency />, icon: faIndianRupeeSign },
    { label: 'Monthly Project Spend', value: <AnimatedCounter value={s.monthlyProjectExpenses || 0} currency />, icon: faIndianRupeeSign },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Project Dashboard"
        description="Real-time overview of projects, resource allocation, progress, and company-wide project vs common office expenses."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={load} disabled={loading}>
              <FontAwesomeIcon icon={faArrowsRotate} className={`mr-1.5 h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Link href="/admin/hrm/projects/all">
              <Button size="sm" className="bg-emerald-600 text-white hover:bg-emerald-700">
                <FontAwesomeIcon icon={faPlus} className="mr-1.5 h-3.5 w-3.5" />
                Manage Projects
              </Button>
            </Link>
          </div>
        }
      />

      <HrmNotice error={error} onRetry={load} />

      {/* Company-Wide Financial Reconciliation Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#0F3D2E] via-[#14533C] to-[#0D6E52] p-6 text-white shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-100">
              Company-Wide Expense Reconciliation
            </span>
            <h2 className="mt-2 text-xl font-bold">Direct, Common Allocated &amp; Unallocated Expenses</h2>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              s.reconciled !== false ? 'bg-emerald-400/20 text-emerald-100' : 'bg-rose-500/30 text-rose-100'
            }`}
          >
            <FontAwesomeIcon icon={faShieldHalved} className="h-3.5 w-3.5" />
            {s.reconciled !== false
              ? 'Reconciled (No Double Counting)'
              : `Discrepancy: ${formatCurrency(s.discrepancyAmount || 0)}`}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl bg-white/10 p-3.5 backdrop-blur-sm">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-100">Direct Project Spend</div>
            <div className="mt-1 text-lg font-bold"><AnimatedCounter value={s.totalDirectProjectExpenses || 0} currency /></div>
          </div>
          <div className="rounded-xl bg-white/10 p-3.5 backdrop-blur-sm">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-100">Allocated Common</div>
            <div className="mt-1 text-lg font-bold"><AnimatedCounter value={s.totalAllocatedCommonExpenses || 0} currency /></div>
          </div>
          <div className="rounded-xl bg-white/10 p-3.5 backdrop-blur-sm">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-100">Unallocated Office</div>
            <div className="mt-1 text-lg font-bold"><AnimatedCounter value={s.totalUnallocatedOfficeExpenses || 0} currency /></div>
          </div>
          <div className="rounded-xl bg-white/15 p-3.5 backdrop-blur-sm">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-100">Total Company Spend</div>
            <div className="mt-1 text-lg font-bold text-emerald-200"><AnimatedCounter value={s.totalCompanyOfficeExpenses || 0} currency /></div>
          </div>
        </div>
      </div>

      <HrmStats items={stats} />

      {/* Project Deadlines & Expiry Alerts */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Project Deadlines &amp; Expiry Alerts</h3>
            <p className="text-[11px] text-slate-500">
              Automated 7-day, 3-day, 1-day, due-today, and overdue monitoring
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5 text-[11px]">
            {[
              { id: 'expiringSoon', label: `Expiring Soon (${deadlines.counts?.expiringSoonCount ?? 0})` },
              { id: 'overdue', label: `Overdue (${deadlines.counts?.overdueCount ?? 0})` },
              { id: 'onHold', label: `On Hold (${deadlines.counts?.onHoldCount ?? 0})` },
              { id: 'completed', label: `Completed (${deadlines.counts?.completedCount ?? 0})` },
              { id: 'all', label: `All (${deadlines.all?.length ?? 0})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setDeadlineFilter(tab.id)}
                className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                  deadlineFilter === tab.id
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* 5 Animated Deadline Alert Summary Cards */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {[
            { label: 'Expiring in 7 Days', val: deadlines.counts?.expiring7DaysCount ?? 0, tone: 'border-amber-200 bg-amber-50/70 text-amber-800' },
            { label: 'Expiring in 3 Days', val: deadlines.counts?.expiring3DaysCount ?? 0, tone: 'border-orange-200 bg-orange-50/70 text-orange-800' },
            { label: 'Due Tomorrow', val: deadlines.counts?.dueTomorrowCount ?? 0, tone: 'border-orange-300 bg-orange-100/70 text-orange-900' },
            { label: 'Due Today', val: deadlines.counts?.dueTodayCount ?? 0, tone: 'border-rose-300 bg-rose-50/80 text-rose-800' },
            { label: 'Overdue Projects', val: deadlines.counts?.overdueCount ?? 0, tone: 'border-rose-400 bg-rose-100/80 text-rose-900' },
          ].map((c) => (
            <div key={c.label} className={`rounded-xl border p-3 transition-all duration-300 ${c.tone}`}>
              <div className="text-[10px] font-semibold uppercase tracking-wider opacity-80">{c.label}</div>
              <div className="mt-1 text-xl font-bold"><AnimatedCounter value={c.val} /></div>
            </div>
          ))}
        </div>

        {/* Deadline List */}
        {(() => {
          const rows = deadlines[deadlineFilter] || [];
          const badgeFor = (lvl) => {
            if (lvl === 'RED') return 'bg-rose-100 text-rose-800 border-rose-300';
            if (lvl === 'ORANGE') return 'bg-orange-100 text-orange-800 border-orange-300';
            if (lvl === 'YELLOW') return 'bg-amber-100 text-amber-800 border-amber-300';
            if (lvl === 'GREY') return 'bg-slate-100 text-slate-600 border-slate-200';
            return 'bg-emerald-50 text-emerald-700 border-emerald-200';
          };
          if (rows.length === 0) {
            return <div className="py-4 text-center text-xs text-slate-500">No projects in this deadline category.</div>;
          }
          return (
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {rows.slice(0, 8).map((p) => (
                <Link
                  key={p.id}
                  href={`/admin/hrm/projects/all`}
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-xs transition hover:border-emerald-300 hover:bg-white"
                >
                  <div className="min-w-0 pr-3">
                    <div className="truncate font-semibold text-slate-900">{p.name} ({p.code})</div>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      PM: {p.projectManager} · End: {p.effectiveEndDate ? new Date(p.effectiveEndDate).toLocaleDateString('en-IN') : '—'} · {p.progressPercent || 0}%
                    </div>
                  </div>
                  <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${badgeFor(p.alertLevel)}`}>
                    {p.alertLabel}
                  </span>
                </Link>
              ))}
            </div>
          );
        })()}
      </div>

      {/* Quick Navigation Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          { label: 'All Projects', href: '/admin/hrm/projects/all', icon: faCode },
          { label: 'Project Resources', href: '/admin/hrm/projects/resources', icon: faPeopleGroup },
          { label: 'Developer Tasks', href: '/admin/hrm/projects/tasks', icon: faListCheck },
          { label: 'Project Timeline', href: '/admin/hrm/projects/timeline', icon: faTimeline },
          { label: 'Project Reports', href: '/admin/hrm/projects/reports', icon: faChartColumn },
        ].map((nav) => (
          <Link
            key={nav.href}
            href={nav.href}
            className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-semibold text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50/40 hover:text-emerald-700"
          >
            <FontAwesomeIcon icon={nav.icon} className="h-4 w-4 text-emerald-600" />
            {nav.label}
          </Link>
        ))}
      </div>

      {/* Company-Wide Financial Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
          <h3 className="mb-3 text-sm font-semibold text-slate-900">
            Project-Wise Cost Comparison (Direct vs Allocated Common)
          </h3>
          {data.projectCostComparison?.length > 0 ? (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.projectCostComparison}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="code" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(val) => formatCurrency(val)} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="directExpenses" name="Direct Expenses" stackId="a" fill="#059669" isAnimationActive animationDuration={850} />
                  <Bar dataKey="allocatedCommon" name="Common Allocation" stackId="a" fill="#3b82f6" radius={[4, 4, 0, 0]} isAnimationActive animationDuration={850} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-64 items-center justify-center text-xs text-slate-500">
              No project cost data available yet.
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-3 text-sm font-semibold text-slate-900">Highest Expense Projects</h3>
          {data.highestExpenseProjects?.length > 0 ? (
            <div className="space-y-3">
              {data.highestExpenseProjects.map((p) => (
                <div key={p.projectId} className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs">
                  <div className="flex items-center justify-between font-semibold text-slate-900">
                    <span>{p.name} ({p.code})</span>
                    <span className="text-emerald-700">{formatCurrency(p.totalExpenses)}</span>
                  </div>
                  <div className="mt-1 flex justify-between text-[11px] text-slate-500">
                    <span>Direct: {formatCurrency(p.directExpenses)}</span>
                    <span>Common: {formatCurrency(p.allocatedCommon)}</span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={`h-full rounded-full transition-all duration-700 ${
                        p.utilizationPercent > 100 ? 'bg-rose-600' : 'bg-emerald-600'
                      }`}
                      style={{ width: `${Math.min(100, p.utilizationPercent || 0)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex h-64 items-center justify-center text-xs text-slate-500">
              No project expenses recorded yet.
            </div>
          )}
        </div>
      </div>

      {/* Monthly Expense Trend + Status & Resource Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-3 text-sm font-semibold text-slate-900">Monthly Direct vs Common Trend</h3>
          {data.monthlyExpenseTrend?.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.monthlyExpenseTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip formatter={(val) => formatCurrency(val)} />
                  <Area type="monotone" dataKey="direct" name="Direct" stroke="#059669" fill="#10b981" fillOpacity={0.25} isAnimationActive animationDuration={900} />
                  <Area type="monotone" dataKey="common" name="Common" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.2} isAnimationActive animationDuration={900} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-64 items-center justify-center text-xs text-slate-500">No monthly trend yet.</div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-3 text-sm font-semibold text-slate-900">Project Status Breakdown</h3>
          {data.statusChart?.some((d) => d.count > 0) ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.statusChart.filter((d) => d.count > 0)}
                    dataKey="count"
                    nameKey="status"
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={78}
                    paddingAngle={4}
                    isAnimationActive
                    animationDuration={850}
                  >
                    {data.statusChart
                      .filter((d) => d.count > 0)
                      .map((_, i) => (
                        <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                      ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-64 items-center justify-center text-xs text-slate-500">No projects yet.</div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-3 text-sm font-semibold text-slate-900">Top Resource Allocation (%)</h3>
          {data.resourceAllocationChart?.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.resourceAllocationChart} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" domain={[0, 120]} tick={{ fontSize: 11 }} />
                  <YAxis dataKey="employee" type="category" width={95} tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Bar dataKey="allocation" name="Allocation %" fill="#3b82f6" radius={[0, 4, 4, 0]} isAnimationActive animationDuration={850} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-64 items-center justify-center text-xs text-slate-500">No allocations yet.</div>
          )}
        </div>
      </div>
    </div>
  );
}
