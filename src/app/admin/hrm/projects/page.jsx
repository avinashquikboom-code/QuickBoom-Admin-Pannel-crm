'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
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
  faTimeline,
  faUserCheck,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@/components/icons/FontAwesomeIcon';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/common/Button';
import { formatCurrency } from '@/lib/currency';
import { hrmError } from '@/modules/hrm/hrm-api';
import { HrmNotice, HrmStats } from '@/modules/hrm/HrmNotice';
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
  });

  const load = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await hrmProjectsApi.getDashboard();
      setData(res || { summary: {}, statusChart: [], projectProgressChart: [], resourceAllocationChart: [] });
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
    { label: 'Total Projects', value: s.totalProjects ?? 0, icon: faDiagramProject, tone: 'text-emerald-700' },
    { label: 'Active Projects', value: s.activeProjects ?? 0, icon: faCode, tone: 'text-emerald-600' },
    { label: 'Upcoming Projects', value: s.upcomingProjects ?? 0, icon: faClock, tone: 'text-blue-600' },
    { label: 'Completed Projects', value: s.completedProjects ?? 0, icon: faCheckCircle, tone: 'text-emerald-700' },
    { label: 'On-Hold Projects', value: s.onHoldProjects ?? 0, icon: faPauseCircle, tone: 'text-amber-600' },
    { label: 'Delayed Projects', value: s.delayedProjects ?? 0, icon: faExclamationTriangle, tone: 'text-rose-600' },
    { label: 'Assigned Employees', value: s.totalAssignedEmployees ?? 0, icon: faPeopleGroup, tone: 'text-indigo-600' },
    { label: 'Available Employees', value: s.availableEmployees ?? 0, icon: faUserCheck, tone: 'text-emerald-600' },
    { label: 'Estimated Budget', value: formatCurrency(s.totalEstimatedProjectCost || 0), icon: faIndianRupeeSign, tone: 'text-slate-800' },
    { label: 'Actual Cost', value: formatCurrency(s.actualProjectCost || 0), icon: faIndianRupeeSign, tone: 'text-blue-700' },
    { label: 'Monthly Expenses', value: formatCurrency(s.monthlyProjectExpenses || 0), icon: faIndianRupeeSign, tone: 'text-emerald-700' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Project Dashboard"
        description="Real-time overview of software & operational projects, resource allocation, progress, and project costs."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={load} disabled={loading}>
              <FontAwesomeIcon icon={faArrowsRotate} className="mr-1.5 h-3.5 w-3.5" />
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

      {error && <HrmNotice tone="error" title="Failed to load project dashboard" message={error} />}

      <HrmStats items={stats} />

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

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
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
                    outerRadius={80}
                    label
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
            <div className="flex h-64 items-center justify-center text-xs text-slate-500">
              No projects created yet.
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="mb-3 text-sm font-semibold text-slate-900">Project Progress (%)</h3>
          {data.projectProgressChart?.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.projectProgressChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="progress" name="Progress %" fill="#059669" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-64 items-center justify-center text-xs text-slate-500">
              No project progress data yet.
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="mb-3 text-sm font-semibold text-slate-900">Top Resource Allocation (%)</h3>
          {data.resourceAllocationChart?.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.resourceAllocationChart} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" domain={[0, 120]} tick={{ fontSize: 11 }} />
                  <YAxis dataKey="employee" type="category" width={95} tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Bar dataKey="allocation" name="Allocation %" fill="#3b82f6" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-64 items-center justify-center text-xs text-slate-500">
              No employee allocations yet.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
