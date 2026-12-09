'use client';

import * as React from 'react';
import {
  faArrowsRotate,
  faDownload,
  faFileExcel,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@/components/icons/FontAwesomeIcon';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/common/Button';
import { toast } from '@/hooks/use-toast';
import { formatCurrency } from '@/lib/currency';
import { hrmError } from '@/modules/hrm/hrm-api';
import { HrmNotice } from '@/modules/hrm/HrmNotice';
import { hrmProjectsApi } from '@/modules/hrm/projects-api';

export default function ProjectReportsPage() {
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [reports, setReports] = React.useState({
    employeeWorkload: [],
    technologyReport: [],
    delayedTasks: [],
    costComparison: [],
    upcomingDeadlines: [],
  });

  const load = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await hrmProjectsApi.getReports();
      setReports(res || {});
    } catch (err) {
      setError(hrmError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const handleExport = async (format) => {
    try {
      const blob = await hrmProjectsApi.exportReport(format);
      const url = window.URL.createObjectURL(new Blob([blob]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `hrm-projects-report-${new Date().toISOString().slice(0, 10)}.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast({ title: `Exported ${format.toUpperCase()}` });
    } catch (err) {
      toast({ title: 'Export failed', description: hrmError(err), variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Project Reports & Analytics"
        description="Estimated vs actual project costs, office expenses, developer workload, technology usage, and delayed tasks."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={load} disabled={loading}>
              <FontAwesomeIcon icon={faArrowsRotate} className="mr-1.5 h-3.5 w-3.5" />
              Refresh
            </Button>
            <Button variant="outline" size="sm" onClick={() => handleExport('csv')}>
              <FontAwesomeIcon icon={faDownload} className="mr-1.5 h-3.5 w-3.5" />
              CSV
            </Button>
            <Button variant="outline" size="sm" onClick={() => handleExport('xlsx')}>
              <FontAwesomeIcon icon={faFileExcel} className="mr-1.5 h-3.5 w-3.5 text-emerald-700" />
              Excel
            </Button>
          </div>
        }
      />

      {error && <HrmNotice tone="error" title="Failed to load reports" message={error} />}

      {/* Estimated vs Actual Cost & Project Expenses */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="mb-3 text-sm font-semibold text-slate-900">Estimated vs Actual Project Cost & Office Expenses</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
              <tr>
                <th className="px-3 py-2">Project</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Progress</th>
                <th className="px-3 py-2 text-right">Estimated Budget</th>
                <th className="px-3 py-2 text-right">Office Expenses</th>
                <th className="px-3 py-2 text-right">Actual Cost</th>
                <th className="px-3 py-2 text-right">Remaining</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(reports.costComparison || []).map((r) => (
                <tr key={r.projectId}>
                  <td className="px-3 py-2 font-medium text-slate-900">{r.name} ({r.code})</td>
                  <td className="px-3 py-2">{r.status}</td>
                  <td className="px-3 py-2">{r.progressPercent}%</td>
                  <td className="px-3 py-2 text-right">{formatCurrency(r.estimatedBudget)}</td>
                  <td className="px-3 py-2 text-right">{formatCurrency(r.officeExpenses)}</td>
                  <td className="px-3 py-2 text-right font-semibold">{formatCurrency(r.actualCost)}</td>
                  <td className={`px-3 py-2 text-right font-semibold ${r.variance < 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                    {formatCurrency(r.variance)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Employee Workload & Productivity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="mb-3 text-sm font-semibold text-slate-900">Developer Workload & Transparent Metrics</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
                <tr>
                  <th className="px-3 py-2">Employee</th>
                  <th className="px-3 py-2">Alloc %</th>
                  <th className="px-3 py-2">Projects</th>
                  <th className="px-3 py-2">Tasks (Done/Total)</th>
                  <th className="px-3 py-2 text-right">Logged Hours</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(reports.employeeWorkload || []).map((w) => (
                  <tr key={w.employeeId}>
                    <td className="px-3 py-2 font-medium text-slate-900">{w.employeeName}</td>
                    <td className={`px-3 py-2 font-semibold ${w.totalAllocationPercent > 100 ? 'text-rose-600' : ''}`}>
                      {w.totalAllocationPercent}%
                    </td>
                    <td className="px-3 py-2">{w.projectCount}</td>
                    <td className="px-3 py-2">{w.completedTasks} / {w.totalTasks}</td>
                    <td className="px-3 py-2 text-right">{w.loggedHours}h</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="mb-3 text-sm font-semibold text-slate-900">Technology-Wise Projects & Delayed Tasks</h3>
          <div className="mb-4 flex flex-wrap gap-2">
            {(reports.technologyReport || []).map((t) => (
              <span key={t.technology} className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs text-emerald-800">
                {t.technology}: <strong>{t.projectCount}</strong> project(s)
              </span>
            ))}
          </div>
          <h4 className="mb-2 text-xs font-semibold text-rose-700">
            Delayed Tasks ({reports.delayedTasks?.length || 0})
          </h4>
          {(reports.delayedTasks || []).length === 0 ? (
            <div className="text-xs text-slate-500">No delayed tasks.</div>
          ) : (
            <div className="space-y-1.5 text-xs">
              {reports.delayedTasks.map((t) => (
                <div key={t.id} className="flex justify-between rounded bg-rose-50/70 px-3 py-1.5">
                  <span><strong>{t.title}</strong> ({t.projectName})</span>
                  <span className="text-rose-700">{t.assignee}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
