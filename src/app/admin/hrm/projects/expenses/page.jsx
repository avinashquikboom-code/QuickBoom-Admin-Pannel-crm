'use client';

import * as React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  faArrowsRotate,
  faCheckCircle,
  faClock,
  faIndianRupeeSign,
  faLayerGroup,
  faPercent,
  faPlus,
  faShieldHalved,
  faWallet,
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
import { formatCurrency } from '@/lib/currency';
import { hrmError } from '@/modules/hrm/hrm-api';
import { HrmNotice, HrmStats } from '@/modules/hrm/HrmNotice';
import { AnimatedCounter } from '@/modules/hrm/AnimatedCounter';
import { hrmProjectsApi } from '@/modules/hrm/projects-api';
import { officeExpensesApi } from '@/modules/hrm/office-expenses-api';

function formatDate(v) {
  if (!v) return '—';
  const d = new Date(v);
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export default function ProjectExpensesPage() {
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [projects, setProjects] = React.useState([]);
  const [categories, setCategories] = React.useState([]);
  const [selectedProjectId, setSelectedProjectId] = React.useState('');
  const [dashboard, setDashboard] = React.useState(null);
  const [reconciliation, setReconciliation] = React.useState(null);
  const [financials, setFinancials] = React.useState(null);

  const [filters, setFilters] = React.useState({ dateFrom: '', dateTo: '', status: 'ALL' });
  const [historyTab, setHistoryTab] = React.useState('direct');

  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [form, setForm] = React.useState({
    expenseType: 'REGULAR',
    categoryId: '',
    allocationScope: 'PROJECT_SPECIFIC',
    allocationMethod: 'EQUAL',
    projectId: '',
    allocations: [],
    title: '',
    vendorName: '',
    amount: '',
    expenseDate: new Date().toISOString().slice(0, 10),
    paymentMethod: 'BANK_TRANSFER',
    notes: '',
    submitImmediately: true,
  });

  const loadBase = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [projRes, dashRes, recRes, catRes] = await Promise.all([
        hrmProjectsApi.listProjects({ limit: 100 }),
        hrmProjectsApi.getDashboard(),
        officeExpensesApi.getReconciliation(),
        officeExpensesApi.listCategories(),
      ]);
      const items = projRes?.items || [];
      setProjects(items);
      setDashboard(dashRes);
      setReconciliation(recRes);
      setCategories(Array.isArray(catRes) ? catRes : []);
      if (!selectedProjectId && items[0]?.id) {
        setSelectedProjectId(String(items[0].id));
      }
    } catch (err) {
      setError(hrmError(err));
    } finally {
      setLoading(false);
    }
  }, [selectedProjectId]);

  const loadProjectFin = React.useCallback(async (pid, f = filters) => {
    if (!pid) return;
    try {
      const params = {};
      if (f.dateFrom) params.dateFrom = f.dateFrom;
      if (f.dateTo) params.dateTo = f.dateTo;
      if (f.status && f.status !== 'ALL') params.status = f.status;
      const res = await hrmProjectsApi.getProjectFinancials(Number(pid), params);
      setFinancials(res);
    } catch (err) {
      setError(hrmError(err));
    }
  }, [filters]);

  React.useEffect(() => {
    loadBase();
  }, [loadBase]);

  React.useEffect(() => {
    if (selectedProjectId) loadProjectFin(selectedProjectId);
  }, [selectedProjectId, loadProjectFin]);

  const openAddExpense = () => {
    const cats = categories.filter((c) => c.expenseType === 'REGULAR');
    setForm({
      expenseType: 'REGULAR',
      categoryId: cats[0]?.id ? String(cats[0].id) : '',
      allocationScope: 'PROJECT_SPECIFIC',
      allocationMethod: 'EQUAL',
      projectId: selectedProjectId || (projects[0]?.id ? String(projects[0].id) : ''),
      allocations: [],
      title: '',
      vendorName: '',
      amount: '',
      expenseDate: new Date().toISOString().slice(0, 10),
      paymentMethod: 'BANK_TRANSFER',
      notes: '',
      submitImmediately: true,
    });
    setDrawerOpen(true);
  };

  const handleSaveExpense = async (e) => {
    e.preventDefault();
    if (!form.categoryId) {
      toast({ title: 'Category required', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      const payload = {
        expenseType: form.expenseType,
        categoryId: Number(form.categoryId),
        allocationScope: form.allocationScope,
        projectId:
          form.allocationScope === 'PROJECT_SPECIFIC' && form.projectId
            ? Number(form.projectId)
            : undefined,
        allocationMethod:
          form.allocationScope === 'ALL_PROJECTS' || form.allocationScope === 'SELECTED_PROJECTS'
            ? form.allocationMethod
            : undefined,
        allocations:
          form.allocationScope === 'SELECTED_PROJECTS' ||
          (form.allocationScope === 'ALL_PROJECTS' && form.allocationMethod !== 'EQUAL')
            ? form.allocations
            : undefined,
        title: form.title.trim(),
        vendorName: form.vendorName.trim() || undefined,
        amount: Number(form.amount),
        expenseDate: form.expenseDate,
        paymentMethod: form.paymentMethod,
        notes: form.notes.trim() || undefined,
        submitImmediately: form.submitImmediately,
      };
      await officeExpensesApi.createExpense(payload);
      toast({ title: 'Project / Common expense saved' });
      setDrawerOpen(false);
      await loadBase();
      if (selectedProjectId) await loadProjectFin(selectedProjectId);
    } catch (err) {
      toast({ title: 'Save failed', description: hrmError(err), variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const fin = financials?.summary || {};
  const dashSummary = dashboard?.summary || {};
  const utilPct = Math.min(100, Math.max(0, fin.budgetUtilizationPercent || 0));

  const kpiItems = [
    { label: 'Project Budget', value: <AnimatedCounter value={fin.estimatedBudget || 0} currency />, icon: faWallet },
    { label: 'Direct Expenses', value: <AnimatedCounter value={fin.directProjectExpenses || 0} currency />, icon: faIndianRupeeSign },
    { label: 'Common Allocated', value: <AnimatedCounter value={fin.allocatedCommonExpenses || 0} currency />, icon: faLayerGroup },
    { label: 'Total Project Cost', value: <AnimatedCounter value={fin.totalProjectExpenses || 0} currency />, icon: faIndianRupeeSign },
    { label: 'Remaining Budget', value: <AnimatedCounter value={fin.remainingBudget || 0} currency />, icon: faCheckCircle },
    { label: 'Budget Utilization', value: <AnimatedCounter value={fin.budgetUtilizationPercent || 0} decimals={1} suffix="%" />, icon: faPercent },
    { label: 'Pending Approval', value: <AnimatedCounter value={fin.pendingApprovalAmount || 0} currency />, icon: faClock },
    { label: 'Actual Paid Cost', value: <AnimatedCounter value={fin.actualPaidCost || 0} currency />, icon: faCheckCircle },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Project Expenses"
        description="Track direct project-wise expenses, shared common expense allocations, and budget utilization."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={loadBase} disabled={loading}>
              <FontAwesomeIcon icon={faArrowsRotate} className={`mr-1.5 h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button size="sm" className="bg-slate-900 text-white hover:bg-slate-800" onClick={openAddExpense}>
              <FontAwesomeIcon icon={faPlus} className="mr-1.5 h-3.5 w-3.5" />
              Add Project / Common Expense
            </Button>
          </div>
        }
      />

      <HrmNotice error={error} onRetry={loadBase} />

      {/* Company-wide Reconciliation Strip */}
      {reconciliation && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 px-5 py-4 text-xs text-white shadow-sm">
          <div className="flex flex-wrap items-center gap-6">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Direct Project Spend</div>
              <div className="text-base font-bold"><AnimatedCounter value={reconciliation.totalDirectProjectExpenses || 0} currency /></div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Common Allocated</div>
              <div className="text-base font-bold"><AnimatedCounter value={reconciliation.totalAllocatedCommonExpenses || 0} currency /></div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Unallocated Office</div>
              <div className="text-base font-bold"><AnimatedCounter value={reconciliation.totalUnallocatedOfficeExpenses || 0} currency /></div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Total Company Spend</div>
              <div className="text-base font-bold text-slate-300"><AnimatedCounter value={reconciliation.totalEligibleOfficeExpenses || 0} currency /></div>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 font-semibold">
            <FontAwesomeIcon icon={faShieldHalved} className="h-3.5 w-3.5" />
            {reconciliation.reconciled ? 'Reconciled (No Double Counting)' : `Discrepancy: ${formatCurrency(reconciliation.discrepancyAmount || 0)}`}
          </span>
        </div>
      )}

      {/* Project Selector & Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <Select
          value={selectedProjectId}
          items={projects.map((p) => ({ value: String(p.id), label: `${p.name} (${p.code})` }))}
          onValueChange={setSelectedProjectId}
        >
          <SelectTrigger className="h-9 w-72 text-xs">
            <SelectValue placeholder="Select project" />
          </SelectTrigger>
          <SelectContent>
            {projects.map((p) => (
              <SelectItem key={p.id} value={String(p.id)}>
                {p.name} ({p.code})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          type="date"
          value={filters.dateFrom}
          onChange={(e) => {
            const next = { ...filters, dateFrom: e.target.value };
            setFilters(next);
            if (selectedProjectId) loadProjectFin(selectedProjectId, next);
          }}
          className="h-9 w-40 text-xs"
        />
        <Input
          type="date"
          value={filters.dateTo}
          onChange={(e) => {
            const next = { ...filters, dateTo: e.target.value };
            setFilters(next);
            if (selectedProjectId) loadProjectFin(selectedProjectId, next);
          }}
          className="h-9 w-40 text-xs"
        />
        <Select
          value={filters.status}
          items={[
            { value: 'ALL', label: 'All Statuses' },
            { value: 'PENDING_APPROVAL', label: 'Pending Approval' },
            { value: 'APPROVED', label: 'Approved (Unpaid)' },
            { value: 'PAID', label: 'Paid' },
          ]}
          onValueChange={(v) => {
            const next = { ...filters, status: v };
            setFilters(next);
            if (selectedProjectId) loadProjectFin(selectedProjectId, next);
          }}
        >
          <SelectTrigger className="h-9 w-44 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Statuses</SelectItem>
            <SelectItem value="PENDING_APPROVAL">Pending Approval</SelectItem>
            <SelectItem value="APPROVED">Approved (Unpaid)</SelectItem>
            <SelectItem value="PAID">Paid</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <HrmStats items={kpiItems} />

      {/* Budget Utilization Progress + Direct vs Common Chart */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Direct vs Common Expense Trend</h3>
            <span className="text-xs font-semibold text-slate-900">
              Budget Used: {fin.budgetUtilizationPercent || 0}%
            </span>
          </div>
          <div className="mb-4 h-2 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className={`h-full rounded-full transition-all duration-700 ease-out ${
                (fin.budgetUtilizationPercent || 0) > 100 ? 'bg-rose-600' : 'bg-slate-900'
              }`}
              style={{ width: `${utilPct}%` }}
            />
          </div>
          {financials?.monthlyExpenseTrend?.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={financials.monthlyExpenseTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip
                    formatter={(val) => formatCurrency(val)}
                    contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="direct" name="Direct Expenses" fill="#0f172a" radius={[4, 4, 0, 0]} isAnimationActive animationDuration={850} />
                  <Bar dataKey="common" name="Common Allocation" fill="#94a3b8" radius={[4, 4, 0, 0]} isAnimationActive animationDuration={850} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-56 items-center justify-center text-xs text-slate-500">
              No monthly expense trend for this project yet.
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-3 text-sm font-semibold text-slate-900">
            Project-Wise Budget vs Actual ({dashSummary.totalProjects ?? projects.length})
          </h3>
          <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1 text-xs">
            {(dashboard?.projectCostComparison || []).map((p) => (
              <div key={p.projectId} className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
                <div className="flex justify-between font-semibold text-slate-900">
                  <span>{p.name} ({p.code})</span>
                  <span>{formatCurrency(p.totalExpenses)}</span>
                </div>
                <div className="mt-1 flex justify-between text-[11px] text-slate-500">
                  <span>Budget: {formatCurrency(p.estimatedBudget)}</span>
                  <span>Used: {p.utilizationPercent}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Expense History Tabs */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex gap-2 border-b border-slate-200 pb-2">
          <button
            type="button"
            onClick={() => setHistoryTab('direct')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              historyTab === 'direct' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Direct Project Expenses ({financials?.directExpenses?.length || 0})
          </button>
          <button
            type="button"
            onClick={() => setHistoryTab('common')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              historyTab === 'common' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Common Expense Allocations ({financials?.commonAllocations?.length || 0})
          </button>
        </div>

        {historyTab === 'direct' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50/80">
                <tr>
                  <th className="px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Title</th>
                  <th className="px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Category</th>
                  <th className="px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Vendor</th>
                  <th className="px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Date</th>
                  <th className="px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Status</th>
                  <th className="px-3 py-2 text-right text-[10px] font-semibold uppercase tracking-wider text-slate-400">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(financials?.directExpenses || []).length === 0 ? (
                  <tr><td colSpan={6} className="px-3 py-8 text-center text-slate-500">No direct expenses for this project.</td></tr>
                ) : (
                  financials.directExpenses.map((e) => (
                    <tr key={e.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-3 py-2 font-medium text-slate-900">{e.title}</td>
                      <td className="px-3 py-2">{e.category?.name || '—'}</td>
                      <td className="px-3 py-2">{e.vendorName || '—'}</td>
                      <td className="px-3 py-2">{formatDate(e.expenseDate)}</td>
                      <td className="px-3 py-2">{e.status}</td>
                      <td className="px-3 py-2 text-right font-semibold text-slate-900">
                        {formatCurrency(e.paidAmount ?? e.amount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50/80">
                <tr>
                  <th className="px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Common Expense</th>
                  <th className="px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Method</th>
                  <th className="px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Original Total</th>
                  <th className="px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Share %</th>
                  <th className="px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Status</th>
                  <th className="px-3 py-2 text-right text-[10px] font-semibold uppercase tracking-wider text-slate-400">Allocated Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(financials?.commonAllocations || []).length === 0 ? (
                  <tr><td colSpan={6} className="px-3 py-8 text-center text-slate-500">No common expense allocations for this project.</td></tr>
                ) : (
                  financials.commonAllocations.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-3 py-2 font-medium text-slate-900">{a.expense?.title}</td>
                      <td className="px-3 py-2">{a.expense?.allocationMethod || 'EQUAL'}</td>
                      <td className="px-3 py-2">{formatCurrency(a.expense?.amount || 0)}</td>
                      <td className="px-3 py-2">{a.allocationPercent ?? 0}%</td>
                      <td className="px-3 py-2">{a.expense?.status}</td>
                      <td className="px-3 py-2 text-right font-semibold text-blue-700">
                        {formatCurrency(a.allocatedAmount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Project / Common Expense Drawer */}
      <FormDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        title="Add Project or Common Expense"
        description="Assign directly to one project or distribute across projects via Equal, Percentage, or Custom Amount allocation."
        onSubmit={handleSaveExpense}
        submitLabel={saving ? 'Saving...' : 'Save Expense'}
        size="complex"
      >
        {(() => {
          const typeItems = [
            { value: 'REGULAR', label: 'Regular (One-Time)' },
            { value: 'FIXED', label: 'Fixed (Recurring / Bill)' },
          ];
          const catItems = categories
            .filter((c) => c.expenseType === form.expenseType)
            .map((c) => ({ value: String(c.id), label: c.name }));
          const scopeItems = [
            { value: 'PROJECT_SPECIFIC', label: 'Project Specific', desc: '100% charged to one project' },
            { value: 'ALL_PROJECTS', label: 'All Projects', desc: 'Shared across all active projects' },
            { value: 'SELECTED_PROJECTS', label: 'Selected Projects', desc: 'Split among chosen projects' },
          ];
          const projectItems = projects.map((p) => ({ value: String(p.id), label: `${p.name} (${p.code})` }));
          const methodItems = [
            { value: 'EQUAL', label: 'Equal Split' },
            { value: 'PERCENTAGE', label: 'Percentage Split (100%)' },
            { value: 'CUSTOM_AMOUNT', label: 'Custom Amount Split' },
          ];
          const payMethodItems = [
            { value: 'BANK_TRANSFER', label: 'Bank Transfer / NEFT' },
            { value: 'UPI', label: 'UPI' },
            { value: 'CARD', label: 'Corporate Card' },
            { value: 'CASH', label: 'Cash' },
            { value: 'CHEQUE', label: 'Cheque' },
          ];

          return (
            <div className="space-y-5">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-4">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  1. Classification &amp; Allocation
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <DrawerFormField label="Expense Type" required>
                    <Select
                      value={form.expenseType}
                      items={typeItems}
                      onValueChange={(v) => {
                        const cats = categories.filter((c) => c.expenseType === v);
                        setForm((p) => ({ ...p, expenseType: v, categoryId: cats[0]?.id ? String(cats[0].id) : '' }));
                      }}
                    >
                      <SelectTrigger className="h-10 w-full bg-white text-sm">
                        <SelectValue placeholder="Select type" />
                      </SelectTrigger>
                      <SelectContent>
                        {typeItems.map((it) => (
                          <SelectItem key={it.value} value={it.value}>{it.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </DrawerFormField>

                  <DrawerFormField label="Category" required>
                    <Select
                      value={form.categoryId}
                      items={catItems}
                      onValueChange={(v) => setForm((p) => ({ ...p, categoryId: v }))}
                    >
                      <SelectTrigger className="h-10 w-full bg-white text-sm">
                        <SelectValue placeholder="Select category" />
                      </SelectTrigger>
                      <SelectContent>
                        {catItems.map((c) => (
                          <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </DrawerFormField>
                </div>

                <DrawerFormField label="Expense Allocation" required>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {scopeItems.map((sc) => {
                      const active = form.allocationScope === sc.value;
                      return (
                        <button
                          key={sc.value}
                          type="button"
                          onClick={() =>
                            setForm((p) => ({
                              ...p,
                              allocationScope: sc.value,
                              allocations:
                                sc.value === 'ALL_PROJECTS'
                                  ? projects.map((pr) => ({ projectId: pr.id, allocationPercent: '', allocatedAmount: '' }))
                                  : sc.value === 'SELECTED_PROJECTS'
                                  ? p.allocations
                                  : [],
                            }))
                          }
                          className={`rounded-xl border p-2.5 text-left transition ${
                            active
                              ? 'border-slate-900 bg-slate-50 text-slate-900 ring-1 ring-slate-900'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                          }`}
                        >
                          <div className="text-xs font-semibold">{sc.label}</div>
                          <div className="mt-0.5 text-[10px] text-slate-500">{sc.desc}</div>
                        </button>
                      );
                    })}
                  </div>
                </DrawerFormField>

                {form.allocationScope === 'PROJECT_SPECIFIC' ? (
                  <DrawerFormField label="Target Project" required>
                    <Select
                      value={form.projectId}
                      items={projectItems}
                      onValueChange={(v) => setForm((p) => ({ ...p, projectId: v }))}
                    >
                      <SelectTrigger className="h-10 w-full bg-white text-sm">
                        <SelectValue placeholder="Choose a project" />
                      </SelectTrigger>
                      <SelectContent>
                        {projectItems.map((p) => (
                          <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </DrawerFormField>
                ) : (
                  <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 text-xs">
                    <DrawerFormField label="Allocation Method">
                      <Select
                        value={form.allocationMethod}
                        items={methodItems}
                        onValueChange={(v) => setForm((p) => ({ ...p, allocationMethod: v }))}
                      >
                        <SelectTrigger className="h-9 w-full bg-white text-xs">
                          <SelectValue placeholder="Select method" />
                        </SelectTrigger>
                        <SelectContent>
                          {methodItems.map((m) => (
                            <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </DrawerFormField>
                    <div className="space-y-1.5">
                      {projects.map((pr) => {
                        const existing = form.allocations.find((a) => a.projectId === pr.id);
                        const checked = form.allocationScope === 'ALL_PROJECTS' || Boolean(existing);
                        return (
                          <div key={pr.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 bg-white px-3 py-2">
                            <label className="flex items-center gap-2 font-medium text-slate-800">
                              {form.allocationScope === 'SELECTED_PROJECTS' && (
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={(e) => {
                                    setForm((p) => ({
                                      ...p,
                                      allocations: e.target.checked
                                        ? [...p.allocations, { projectId: pr.id, allocationPercent: '', allocatedAmount: '' }]
                                        : p.allocations.filter((x) => x.projectId !== pr.id),
                                    }));
                                  }}
                                />
                              )}
                              {pr.name} <span className="text-slate-400">({pr.code})</span>
                            </label>
                            {checked && form.allocationMethod === 'PERCENTAGE' && (
                              <Input
                                type="number"
                                step="0.01"
                                placeholder="%"
                                value={existing?.allocationPercent ?? ''}
                                onChange={(e) => {
                                  const v = Number(e.target.value);
                                  setForm((p) => ({
                                    ...p,
                                    allocations: p.allocations.some((x) => x.projectId === pr.id)
                                      ? p.allocations.map((x) => (x.projectId === pr.id ? { ...x, allocationPercent: v } : x))
                                      : [...p.allocations, { projectId: pr.id, allocationPercent: v }],
                                  }));
                                }}
                                className="h-8 w-24 text-xs"
                              />
                            )}
                            {checked && form.allocationMethod === 'CUSTOM_AMOUNT' && (
                              <Input
                                type="number"
                                step="0.01"
                                placeholder="Amount"
                                value={existing?.allocatedAmount ?? ''}
                                onChange={(e) => {
                                  const v = Number(e.target.value);
                                  setForm((p) => ({
                                    ...p,
                                    allocations: p.allocations.some((x) => x.projectId === pr.id)
                                      ? p.allocations.map((x) => (x.projectId === pr.id ? { ...x, allocatedAmount: v } : x))
                                      : [...p.allocations, { projectId: pr.id, allocatedAmount: v }],
                                  }));
                                }}
                                className="h-8 w-28 text-xs"
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  2. Expense Details
                </div>

                <DrawerFormField label="Expense Title" required>
                  <Input
                    required
                    value={form.title}
                    onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder="e.g. AWS Production Hosting"
                    className="h-10 text-sm"
                  />
                </DrawerFormField>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <DrawerFormField label="Amount (INR)" required>
                    <div className="relative">
                      <span className="pointer-events-none absolute left-3 top-2.5 text-sm font-semibold text-slate-400">₹</span>
                      <Input
                        required
                        type="number"
                        step="0.01"
                        min="0.01"
                        value={form.amount}
                        onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))}
                        placeholder="0.00"
                        className="h-10 pl-7 text-sm"
                      />
                    </div>
                  </DrawerFormField>

                  <DrawerFormField label="Expense Date" required>
                    <Input
                      required
                      type="date"
                      value={form.expenseDate}
                      onChange={(e) => setForm((p) => ({ ...p, expenseDate: e.target.value }))}
                      className="h-10 text-sm"
                    />
                  </DrawerFormField>

                  <DrawerFormField label="Vendor / Payee">
                    <Input
                      value={form.vendorName}
                      onChange={(e) => setForm((p) => ({ ...p, vendorName: e.target.value }))}
                      placeholder="e.g. Amazon Web Services"
                      className="h-10 text-sm"
                    />
                  </DrawerFormField>

                  <DrawerFormField label="Payment Method">
                    <Select
                      value={form.paymentMethod}
                      items={payMethodItems}
                      onValueChange={(v) => setForm((p) => ({ ...p, paymentMethod: v }))}
                    >
                      <SelectTrigger className="h-10 w-full text-sm">
                        <SelectValue placeholder="Select payment method" />
                      </SelectTrigger>
                      <SelectContent>
                        {payMethodItems.map((m) => (
                          <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </DrawerFormField>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                <DrawerFormField label="Notes">
                  <Textarea
                    rows={2}
                    value={form.notes}
                    onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                    placeholder="Optional invoice details or internal notes..."
                    className="text-sm"
                  />
                </DrawerFormField>
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.submitImmediately}
                    onChange={(e) => setForm((p) => ({ ...p, submitImmediately: e.target.checked }))}
                  />
                  Submit for approval immediately (otherwise save as Draft)
                </label>
              </div>
            </div>
          );
        })()}
      </FormDrawer>
    </div>
  );
}
