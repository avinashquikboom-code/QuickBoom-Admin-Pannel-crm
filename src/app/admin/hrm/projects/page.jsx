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
  faArrowRight,
  faArrowsRotate,
  faBug,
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
  faRocket,
  faShieldHalved,
  faTimeline,
  faUserCheck,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@/components/icons/FontAwesomeIcon';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/common/Button';
import { formatCurrency } from '@/lib/currency';
import { hrmError } from '@/modules/hrm/hrm-api';
import { HrmNotice } from '@/modules/hrm/HrmNotice';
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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Project Management"
        description="Monitor projects, resources, budgets, and deadlines across your organization."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={load} disabled={loading}>
              <FontAwesomeIcon icon={faArrowsRotate} className={`mr-1.5 h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Link href="/admin/hrm/projects/all">
              <Button size="sm">
                <FontAwesomeIcon icon={faPlus} className="mr-1.5 h-3.5 w-3.5" />
                New Project
              </Button>
            </Link>
          </div>
        }
      />

      <HrmNotice error={error} onRetry={load} />

      {/* KPI Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {[
          { label: 'Total Projects', value: s.totalProjects ?? 0, icon: faDiagramProject, color: 'text-slate-700', bg: 'bg-slate-100' },
          { label: 'Active', value: s.activeProjects ?? 0, icon: faRocket, color: 'text-emerald-700', bg: 'bg-emerald-50' },
          { label: 'On Hold', value: s.onHoldProjects ?? 0, icon: faPauseCircle, color: 'text-amber-700', bg: 'bg-amber-50' },
          { label: 'Completed', value: s.completedProjects ?? 0, icon: faCheckCircle, color: 'text-blue-700', bg: 'bg-blue-50' },
          { label: 'Delayed', value: s.delayedProjects ?? 0, icon: faExclamationTriangle, color: 'text-rose-700', bg: 'bg-rose-50' },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${kpi.bg}`}>
                <FontAwesomeIcon icon={kpi.icon} className={`h-4 w-4 ${kpi.color}`} />
              </div>
              <span className="text-2xl font-bold text-slate-900">
                <AnimatedCounter value={kpi.value} />
              </span>
            </div>
            <p className="mt-2 text-[11px] font-medium text-slate-500">{kpi.label}</p>
          </div>
        ))}
      </div>

      {/* Financial Summary */}
      <div className="rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-5 text-white shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/10">
                <FontAwesomeIcon icon={faIndianRupeeSign} className="h-3.5 w-3.5" />
              </div>
              <h3 className="text-sm font-semibold">Financial Overview</h3>
            </div>
            <p className="mt-1 text-[11px] text-slate-400">Direct, common, and unallocated expense breakdown</p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-semibold ${
              s.reconciled !== false ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
            }`}
          >
            <FontAwesomeIcon icon={faShieldHalved} className="h-3 w-3" />
            {s.reconciled !== false ? 'Reconciled' : `Gap: ${formatCurrency(s.discrepancyAmount || 0)}`}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: 'Direct Project Spend', value: s.totalDirectProjectExpenses || 0 },
            { label: 'Allocated Common', value: s.totalAllocatedCommonExpenses || 0 },
            { label: 'Unallocated Office', value: s.totalUnallocatedOfficeExpenses || 0 },
            { label: 'Total Company Spend', value: s.totalCompanyOfficeExpenses || 0, highlight: true },
          ].map((item) => (
            <div key={item.label} className={`rounded-xl p-3.5 ${item.highlight ? 'bg-white/10' : 'bg-white/[0.06]'}`}>
              <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400">{item.label}</div>
              <div className={`mt-1 text-lg font-bold ${item.highlight ? 'text-emerald-300' : 'text-white'}`}>
                <AnimatedCounter value={item.value} currency />
              </div>
            </div>
          ))}
        </div>

        <div className="mt-3 grid grid-cols-3 gap-3">
          {[
            { label: 'Estimated Budget', value: s.totalEstimatedProjectCost || 0 },
            { label: 'Actual Cost', value: s.actualProjectCost || 0 },
            { label: 'Monthly Spend', value: s.monthlyProjectExpenses || 0 },
          ].map((item) => (
            <div key={item.label} className="rounded-xl bg-white/[0.06] p-3">
              <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400">{item.label}</div>
              <div className="mt-0.5 text-sm font-bold text-white">
                <AnimatedCounter value={item.value} currency />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Resource Stats Row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Upcoming Projects', value: s.upcomingProjects ?? 0, icon: faClock, color: 'text-indigo-600', bg: 'bg-indigo-50' },
          { label: 'Assigned Employees', value: s.totalAssignedEmployees ?? 0, icon: faPeopleGroup, color: 'text-blue-600', bg: 'bg-blue-50' },
          { label: 'Available Developers', value: s.availableEmployees ?? 0, icon: faUserCheck, color: 'text-emerald-600', bg: 'bg-emerald-50' },
          { label: 'Active Tasks', value: s.activeTasks ?? (s.totalTasks || 0), icon: faListCheck, color: 'text-violet-600', bg: 'bg-violet-50' },
        ].map((stat) => (
          <div key={stat.label} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${stat.bg}`}>
              <FontAwesomeIcon icon={stat.icon} className={`h-4 w-4 ${stat.color}`} />
            </div>
            <div>
              <div className="text-xl font-bold text-slate-900">
                <AnimatedCounter value={stat.value} />
              </div>
              <p className="text-[11px] text-slate-500">{stat.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Deadlines Panel */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Deadlines &amp; Expiry Alerts</h3>
            <p className="text-[11px] text-slate-500">Automated 7-day, 3-day, 1-day, due-today, and overdue monitoring</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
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
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                  deadlineFilter === tab.id
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          {[
            { label: '7 Days', val: deadlines.counts?.expiring7DaysCount ?? 0, border: 'border-amber-200', bg: 'bg-amber-50', text: 'text-amber-800' },
            { label: '3 Days', val: deadlines.counts?.expiring3DaysCount ?? 0, border: 'border-orange-200', bg: 'bg-orange-50', text: 'text-orange-800' },
            { label: 'Tomorrow', val: deadlines.counts?.dueTomorrowCount ?? 0, border: 'border-orange-300', bg: 'bg-orange-50', text: 'text-orange-900' },
            { label: 'Today', val: deadlines.counts?.dueTodayCount ?? 0, border: 'border-rose-200', bg: 'bg-rose-50', text: 'text-rose-800' },
            { label: 'Overdue', val: deadlines.counts?.overdueCount ?? 0, border: 'border-rose-300', bg: 'bg-rose-100', text: 'text-rose-900' },
          ].map((c) => (
            <div key={c.label} className={`rounded-xl border p-3 ${c.border} ${c.bg}`}>
              <div className={`text-[10px] font-semibold uppercase tracking-wider ${c.text} opacity-70`}>{c.label}</div>
              <div className={`mt-1 text-xl font-bold ${c.text}`}><AnimatedCounter value={c.val} /></div>
            </div>
          ))}
        </div>

        <div className="mt-4">
          {(() => {
            const rows = deadlines[deadlineFilter] || [];
            const badgeFor = (lvl) => {
              if (lvl === 'RED') return 'bg-rose-100 text-rose-700 border-rose-200';
              if (lvl === 'ORANGE') return 'bg-orange-100 text-orange-700 border-orange-200';
              if (lvl === 'YELLOW') return 'bg-amber-100 text-amber-700 border-amber-200';
              if (lvl === 'GREY') return 'bg-slate-100 text-slate-500 border-slate-200';
              return 'bg-emerald-50 text-emerald-600 border-emerald-200';
            };
            if (rows.length === 0) {
              return <div className="py-6 text-center text-xs text-slate-400">No projects in this category.</div>;
            }
            return (
              <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {rows.slice(0, 8).map((p) => (
                  <Link
                    key={p.id}
                    href="/admin/hrm/projects/all"
                    className="group flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-xs transition-all hover:border-slate-300 hover:bg-white hover:shadow-sm"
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
      </div>

      {/* Quick Navigation */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: 'Projects', href: '/admin/hrm/projects/all', icon: faCode, desc: 'Manage all' },
          { label: 'Tasks', href: '/admin/hrm/projects/tasks', icon: faListCheck, desc: 'Developer tasks' },
          { label: 'Issues', href: '/admin/hrm/projects/issues', icon: faBug, desc: 'Bugs & issues' },
          { label: 'Resources', href: '/admin/hrm/projects/resources', icon: faPeopleGroup, desc: 'Team allocation' },
          { label: 'Timeline', href: '/admin/hrm/projects/timeline', icon: faTimeline, desc: 'Milestones' },
          { label: 'Reports', href: '/admin/hrm/projects/reports', icon: faChartColumn, desc: 'Analytics' },
        ].map((nav) => (
          <Link
            key={nav.href}
            href={nav.href}
            className="group flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-all hover:border-slate-300 hover:shadow-md"
          >
            <div className="flex items-center justify-between">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 transition-colors group-hover:bg-slate-900 group-hover:text-white">
                <FontAwesomeIcon icon={nav.icon} className="h-4 w-4 text-slate-600 transition-colors group-hover:text-white" />
              </div>
              <FontAwesomeIcon icon={faArrowRight} className="h-3 w-3 text-slate-300 transition-all group-hover:translate-x-0.5 group-hover:text-slate-500" />
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-900">{nav.label}</div>
              <div className="text-[10px] text-slate-500">{nav.desc}</div>
            </div>
          </Link>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Cost Comparison */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
          <h3 className="mb-1 text-sm font-semibold text-slate-900">Cost Comparison by Project</h3>
          <p className="mb-4 text-[11px] text-slate-500">Direct expenses vs common allocation per project</p>
          {data.projectCostComparison?.length > 0 ? (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.projectCostComparison}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis dataKey="code" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(val) => formatCurrency(val)} contentStyle={{ fontSize: 12, borderRadius: 12, border: '1px solid #e2e8f0' }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="directExpenses" name="Direct" stackId="a" fill="#0f172a" isAnimationActive animationDuration={850} />
                  <Bar dataKey="allocatedCommon" name="Common" stackId="a" fill="#3b82f6" radius={[4, 4, 0, 0]} isAnimationActive animationDuration={850} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-64 items-center justify-center text-xs text-slate-400">No project cost data yet.</div>
          )}
        </div>

        {/* Top Expenses */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-1 text-sm font-semibold text-slate-900">Top Expenses</h3>
          <p className="mb-4 text-[11px] text-slate-500">Highest spending projects</p>
          {data.highestExpenseProjects?.length > 0 ? (
            <div className="space-y-3">
              {data.highestExpenseProjects.map((p) => (
                <div key={p.projectId} className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs">
                  <div className="flex items-center justify-between font-semibold text-slate-900">
                    <span className="truncate">{p.name}</span>
                    <span className="shrink-0 text-slate-700">{formatCurrency(p.totalExpenses)}</span>
                  </div>
                  <div className="mt-1.5 flex justify-between text-[11px] text-slate-500">
                    <span>Direct: {formatCurrency(p.directExpenses)}</span>
                    <span>Common: {formatCurrency(p.allocatedCommon)}</span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={`h-full rounded-full transition-all duration-700 ${
                        p.utilizationPercent > 100 ? 'bg-rose-500' : 'bg-slate-900'
                      }`}
                      style={{ width: `${Math.min(100, p.utilizationPercent || 0)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex h-64 items-center justify-center text-xs text-slate-400">No expenses recorded yet.</div>
          )}
        </div>
      </div>

      {/* Bottom Charts Row */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-1 text-sm font-semibold text-slate-900">Monthly Trend</h3>
          <p className="mb-4 text-[11px] text-slate-500">Direct vs common expenses</p>
          {data.monthlyExpenseTrend?.length > 0 ? (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.monthlyExpenseTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip formatter={(val) => formatCurrency(val)} contentStyle={{ fontSize: 12, borderRadius: 12, border: '1px solid #e2e8f0' }} />
                  <Area type="monotone" dataKey="direct" name="Direct" stroke="#0f172a" fill="#0f172a" fillOpacity={0.08} isAnimationActive animationDuration={900} />
                  <Area type="monotone" dataKey="common" name="Common" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.08} isAnimationActive animationDuration={900} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-56 items-center justify-center text-xs text-slate-400">No trend data yet.</div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-1 text-sm font-semibold text-slate-900">Status Breakdown</h3>
          <p className="mb-4 text-[11px] text-slate-500">Projects by current status</p>
          {data.statusChart?.some((d) => d.count > 0) ? (
            <div className="h-56 w-full">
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
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 12, border: '1px solid #e2e8f0' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-56 items-center justify-center text-xs text-slate-400">No projects yet.</div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-1 text-sm font-semibold text-slate-900">Resource Allocation</h3>
          <p className="mb-4 text-[11px] text-slate-500">Top employee utilization</p>
          {data.resourceAllocationChart?.length > 0 ? (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.resourceAllocationChart} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis type="number" domain={[0, 120]} tick={{ fontSize: 11 }} />
                  <YAxis dataKey="employee" type="category" width={90} tick={{ fontSize: 10 }} />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 12, border: '1px solid #e2e8f0' }} />
                  <Bar dataKey="allocation" name="Allocation %" fill="#0f172a" radius={[0, 4, 4, 0]} isAnimationActive animationDuration={850} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-56 items-center justify-center text-xs text-slate-400">No allocations yet.</div>
          )}
        </div>
      </div>
    </div>
  );
}
