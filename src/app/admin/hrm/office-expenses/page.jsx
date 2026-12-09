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
  faBan,
  faCalendarCheck,
  faChartColumn,
  faCheckCircle,
  faClock,
  faDownload,
  faEye,
  faFileExcel,
  faFileLines,
  faFilter,
  faIndianRupeeSign,
  faMagnifyingGlass,
  faPaperclip,
  faPause,
  faPen,
  faPlay,
  faPlus,
  faReceipt,
  faRepeat,
  faTimesCircle,
  faWallet,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@/components/icons/FontAwesomeIcon';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { Label } from '@/components/common/Label';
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
import { officeExpensesApi } from '@/modules/hrm/office-expenses-api';
import { hrmProjectsApi } from '@/modules/hrm/projects-api';

const STATUS_BADGES = {
  DRAFT: 'bg-slate-100 text-slate-700 border-slate-200',
  PENDING_APPROVAL: 'bg-amber-50 text-amber-700 border-amber-200',
  APPROVED: 'bg-blue-50 text-blue-700 border-blue-200',
  PAID: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
  CANCELLED: 'bg-zinc-100 text-zinc-500 border-zinc-200',
};

const CONFIG_STATUS_BADGES = {
  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  PAUSED: 'bg-amber-50 text-amber-700 border-amber-200',
  DISCONTINUED: 'bg-zinc-100 text-zinc-600 border-zinc-200',
};

const PAYMENT_METHODS = [
  'BANK_TRANSFER',
  'UPI',
  'CASH',
  'CARD',
  'CHEQUE',
  'NEFT',
  'RTGS',
  'AUTO_DEBIT',
];

const FREQUENCIES = [
  { value: 'MONTHLY', label: 'Monthly' },
  { value: 'QUARTERLY', label: 'Quarterly' },
  { value: 'HALF_YEARLY', label: 'Half-Yearly' },
  { value: 'YEARLY', label: 'Yearly' },
];

function formatDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function toInputDate(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

function isImageUrl(url) {
  if (!url) return false;
  return /\.(png|jpe?g|gif|webp|bmp|svg)(\?|$)/i.test(url);
}

export default function OfficeExpensesPage() {
  const [activeTab, setActiveTab] = React.useState('overview');
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');

  // Data state
  const [dashboard, setDashboard] = React.useState({
    summary: {
      totalExpenses: 0,
      currentMonthExpenses: 0,
      fixedExpenses: 0,
      regularExpenses: 0,
      pendingExpenses: 0,
      approvedExpenses: 0,
      paidExpenses: 0,
      rejectedExpenses: 0,
      overdueCount: 0,
    },
    monthlyTrend: [],
    categoryBreakdown: [],
  });
  const [expenses, setExpenses] = React.useState([]);
  const [pagination, setPagination] = React.useState({ page: 1, limit: 25, total: 0, totalPages: 1 });
  const [recurringConfigs, setRecurringConfigs] = React.useState([]);
  const [categories, setCategories] = React.useState([]);
  const [projects, setProjects] = React.useState([]);

  // Filters
  const [filters, setFilters] = React.useState({
    search: '',
    expenseType: 'ALL',
    categoryId: 'ALL',
    status: 'ALL',
    paymentMethod: 'ALL',
    month: '',
    year: '',
    startDate: '',
    endDate: '',
    page: 1,
  });

  // Drawers / Modals
  const [expenseDrawerOpen, setExpenseDrawerOpen] = React.useState(false);
  const [editingExpense, setEditingExpense] = React.useState(null);
  const [recurringDrawerOpen, setRecurringDrawerOpen] = React.useState(false);
  const [editingRecurring, setEditingRecurring] = React.useState(null);
  const [detailDrawerOpen, setDetailDrawerOpen] = React.useState(false);
  const [selectedExpense, setSelectedExpense] = React.useState(null);
  const [rejectDrawerOpen, setRejectDrawerOpen] = React.useState(false);
  const [rejectReason, setRejectReason] = React.useState('');
  const [payDrawerOpen, setPayDrawerOpen] = React.useState(false);
  const [actionExpense, setActionExpense] = React.useState(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [uploadingFile, setUploadingFile] = React.useState(false);
  const [exporting, setExporting] = React.useState(false);

  // New Category inline modal
  const [newCategoryName, setNewCategoryName] = React.useState('');
  const [addingCategory, setAddingCategory] = React.useState(false);

  // Forms
  const [expenseForm, setExpenseForm] = React.useState({
    expenseType: 'REGULAR',
    categoryId: '',
    projectId: '',
    title: '',
    description: '',
    vendorName: '',
    amount: '',
    expenseDate: toInputDate(new Date()),
    dueDate: '',
    paymentMethod: 'BANK_TRANSFER',
    paidByName: '',
    attachmentUrl: '',
    attachmentName: '',
    notes: '',
    submitImmediately: true,
  });

  const [recurringForm, setRecurringForm] = React.useState({
    categoryId: '',
    title: '',
    description: '',
    vendorName: '',
    amount: '',
    frequency: 'MONTHLY',
    startDate: toInputDate(new Date()),
    paymentMethod: 'BANK_TRANSFER',
    attachmentUrl: '',
    attachmentName: '',
    notes: '',
  });

  const [payForm, setPayForm] = React.useState({
    paymentMethod: 'BANK_TRANSFER',
    paymentReference: '',
    paidAt: toInputDate(new Date()),
    paidAmount: '',
    paidByName: '',
    notes: '',
  });

  const buildQueryParams = React.useCallback((overrides = {}) => {
    const merged = { ...filters, ...overrides };
    const params = { page: merged.page, limit: 25 };
    if (merged.search?.trim()) params.search = merged.search.trim();
    if (merged.expenseType && merged.expenseType !== 'ALL') params.expenseType = merged.expenseType;
    if (merged.categoryId && merged.categoryId !== 'ALL') params.categoryId = Number(merged.categoryId);
    if (merged.status && merged.status !== 'ALL') params.status = merged.status;
    if (merged.paymentMethod && merged.paymentMethod !== 'ALL') params.paymentMethod = merged.paymentMethod;
    if (merged.month) params.month = Number(merged.month);
    if (merged.year) params.year = Number(merged.year);
    if (merged.startDate) params.startDate = merged.startDate;
    if (merged.endDate) params.endDate = merged.endDate;
    return params;
  }, [filters]);

  const loadAll = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = buildQueryParams();
      const [dashRes, listRes, recRes, catRes, projRes] = await Promise.all([
        officeExpensesApi.getDashboard(params),
        officeExpensesApi.listExpenses(params),
        officeExpensesApi.listRecurringConfigs(),
        officeExpensesApi.listCategories(),
        hrmProjectsApi.listProjects({ limit: 50 }).catch(() => ({ items: [] })),
      ]);
      setDashboard(dashRes || { summary: {}, monthlyTrend: [], categoryBreakdown: [] });
      setExpenses(listRes?.items || []);
      setPagination(listRes?.pagination || { page: 1, limit: 25, total: 0, totalPages: 1 });
      setRecurringConfigs(Array.isArray(recRes) ? recRes : []);
      setCategories(Array.isArray(catRes) ? catRes : []);
      setProjects(projRes?.items || []);
    } catch (err) {
      setError(hrmError(err));
    } finally {
      setLoading(false);
    }
  }, [buildQueryParams]);

  React.useEffect(() => {
    loadAll();
  }, [loadAll]);

  const filteredCategoriesForType = React.useCallback(
    (type) => categories.filter((c) => c.expenseType === type),
    [categories],
  );

  const openCreateExpense = (defaultType = 'REGULAR') => {
    const cats = categories.filter((c) => c.expenseType === defaultType);
    setEditingExpense(null);
    setExpenseForm({
      expenseType: defaultType,
      categoryId: cats[0]?.id ? String(cats[0].id) : '',
      projectId: '',
      title: '',
      description: '',
      vendorName: '',
      amount: '',
      expenseDate: toInputDate(new Date()),
      dueDate: '',
      paymentMethod: 'BANK_TRANSFER',
      paidByName: '',
      attachmentUrl: '',
      attachmentName: '',
      notes: '',
      submitImmediately: true,
    });
    setExpenseDrawerOpen(true);
  };

  const openEditExpense = (item) => {
    setEditingExpense(item);
    setExpenseForm({
      expenseType: item.expenseType,
      categoryId: item.categoryId ? String(item.categoryId) : '',
      projectId: item.projectId ? String(item.projectId) : '',
      title: item.title || '',
      description: item.description || '',
      vendorName: item.vendorName || '',
      amount: String(item.amount ?? ''),
      expenseDate: toInputDate(item.expenseDate),
      dueDate: toInputDate(item.dueDate),
      paymentMethod: item.paymentMethod || 'BANK_TRANSFER',
      paidByName: item.paidByName || '',
      attachmentUrl: item.attachmentUrl || '',
      attachmentName: item.attachmentName || '',
      notes: item.notes || '',
      submitImmediately: false,
    });
    setExpenseDrawerOpen(true);
  };

  const openCreateRecurring = () => {
    const cats = categories.filter((c) => c.expenseType === 'FIXED');
    setEditingRecurring(null);
    setRecurringForm({
      categoryId: cats[0]?.id ? String(cats[0].id) : '',
      title: '',
      description: '',
      vendorName: '',
      amount: '',
      frequency: 'MONTHLY',
      startDate: toInputDate(new Date()),
      paymentMethod: 'BANK_TRANSFER',
      attachmentUrl: '',
      attachmentName: '',
      notes: '',
    });
    setRecurringDrawerOpen(true);
  };

  const openEditRecurring = (cfg) => {
    setEditingRecurring(cfg);
    setRecurringForm({
      categoryId: cfg.categoryId ? String(cfg.categoryId) : '',
      title: cfg.title || '',
      description: cfg.description || '',
      vendorName: cfg.vendorName || '',
      amount: String(cfg.amount ?? ''),
      frequency: cfg.frequency || 'MONTHLY',
      startDate: toInputDate(cfg.nextDueDate || cfg.startDate),
      paymentMethod: cfg.paymentMethod || 'BANK_TRANSFER',
      attachmentUrl: cfg.attachmentUrl || '',
      attachmentName: cfg.attachmentName || '',
      notes: cfg.notes || '',
    });
    setRecurringDrawerOpen(true);
  };

  const openDetailDrawer = async (item) => {
    setSelectedExpense(item);
    setDetailDrawerOpen(true);
    try {
      const full = await officeExpensesApi.getExpense(item.id);
      setSelectedExpense(full);
    } catch {
      // keep summary row if detail fetch fails
    }
  };

  const handleFileUpload = async (file, target = 'expense') => {
    if (!file) return;
    setUploadingFile(true);
    try {
      const uploaded = await officeExpensesApi.uploadAttachment(file);
      if (target === 'expense') {
        setExpenseForm((p) => ({
          ...p,
          attachmentUrl: uploaded.url,
          attachmentName: uploaded.fileName || file.name,
        }));
      } else {
        setRecurringForm((p) => ({
          ...p,
          attachmentUrl: uploaded.url,
          attachmentName: uploaded.fileName || file.name,
        }));
      }
      toast({ title: 'Receipt uploaded', description: file.name });
    } catch (err) {
      toast({ title: 'Upload failed', description: hrmError(err), variant: 'destructive' });
    } finally {
      setUploadingFile(false);
    }
  };

  const handleAddInlineCategory = async (expenseType) => {
    if (!newCategoryName.trim()) return;
    setAddingCategory(true);
    try {
      const created = await officeExpensesApi.createCategory({
        name: newCategoryName.trim(),
        expenseType,
      });
      setCategories((prev) => [...prev, created]);
      if (expenseType === expenseForm.expenseType) {
        setExpenseForm((p) => ({ ...p, categoryId: String(created.id) }));
      }
      if (expenseType === 'FIXED') {
        setRecurringForm((p) => ({ ...p, categoryId: String(created.id) }));
      }
      setNewCategoryName('');
      toast({ title: 'Category added', description: created.name });
    } catch (err) {
      toast({ title: 'Could not add category', description: hrmError(err), variant: 'destructive' });
    } finally {
      setAddingCategory(false);
    }
  };

  const handleSaveExpense = async (e) => {
    e.preventDefault();
    if (!expenseForm.categoryId) {
      toast({ title: 'Category required', variant: 'destructive' });
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        expenseType: expenseForm.expenseType,
        categoryId: Number(expenseForm.categoryId),
        projectId: expenseForm.projectId ? Number(expenseForm.projectId) : undefined,
        title: expenseForm.title.trim(),
        description: expenseForm.description.trim() || undefined,
        vendorName: expenseForm.vendorName.trim() || undefined,
        amount: Number(expenseForm.amount),
        expenseDate: expenseForm.expenseDate,
        dueDate: expenseForm.dueDate || undefined,
        paymentMethod: expenseForm.paymentMethod || undefined,
        paidByName: expenseForm.paidByName.trim() || undefined,
        attachmentUrl: expenseForm.attachmentUrl || undefined,
        attachmentName: expenseForm.attachmentName || undefined,
        notes: expenseForm.notes.trim() || undefined,
        submitImmediately: Boolean(expenseForm.submitImmediately),
      };
      if (editingExpense) {
        delete payload.expenseType;
        delete payload.submitImmediately;
        await officeExpensesApi.updateExpense(editingExpense.id, payload);
        toast({ title: 'Expense updated' });
      } else {
        await officeExpensesApi.createExpense(payload);
        toast({ title: 'Expense created' });
      }
      setExpenseDrawerOpen(false);
      await loadAll();
    } catch (err) {
      toast({ title: 'Save failed', description: hrmError(err), variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveRecurring = async (e) => {
    e.preventDefault();
    if (!recurringForm.categoryId) {
      toast({ title: 'Category required', variant: 'destructive' });
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        categoryId: Number(recurringForm.categoryId),
        title: recurringForm.title.trim(),
        description: recurringForm.description.trim() || undefined,
        vendorName: recurringForm.vendorName.trim() || undefined,
        amount: Number(recurringForm.amount),
        frequency: recurringForm.frequency,
        startDate: recurringForm.startDate,
        paymentMethod: recurringForm.paymentMethod || undefined,
        attachmentUrl: recurringForm.attachmentUrl || undefined,
        attachmentName: recurringForm.attachmentName || undefined,
        notes: recurringForm.notes.trim() || undefined,
      };
      if (editingRecurring) {
        await officeExpensesApi.updateRecurringConfig(editingRecurring.id, {
          ...payload,
          nextDueDate: recurringForm.startDate,
        });
        toast({ title: 'Recurring configuration updated' });
      } else {
        await officeExpensesApi.createRecurringConfig(payload);
        toast({ title: 'Recurring fixed expense created' });
      }
      setRecurringDrawerOpen(false);
      await loadAll();
    } catch (err) {
      toast({ title: 'Save failed', description: hrmError(err), variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecurringStatus = async (cfg, status) => {
    try {
      await officeExpensesApi.updateRecurringConfig(cfg.id, { status });
      toast({ title: `Recurring expense ${status.toLowerCase()}` });
      await loadAll();
    } catch (err) {
      toast({ title: 'Action failed', description: hrmError(err), variant: 'destructive' });
    }
  };

  const handleGenerateOccurrence = async (cfg) => {
    try {
      const res = await officeExpensesApi.generateOccurrence(cfg.id);
      if (res?.duplicatePrevented) {
        toast({ title: 'Occurrence already exists for this period' });
      } else {
        toast({ title: 'Expense occurrence generated' });
      }
      await loadAll();
    } catch (err) {
      toast({ title: 'Generation failed', description: hrmError(err), variant: 'destructive' });
    }
  };

  const handleRunScheduler = async () => {
    try {
      const res = await officeExpensesApi.runScheduler();
      toast({
        title: 'Recurring check completed',
        description: `Generated ${res?.generatedCount ?? 0} new occurrence(s).`,
      });
      await loadAll();
    } catch (err) {
      toast({ title: 'Scheduler failed', description: hrmError(err), variant: 'destructive' });
    }
  };

  const handleSubmitForApproval = async (item) => {
    try {
      await officeExpensesApi.submitExpense(item.id);
      toast({ title: 'Submitted for approval' });
      if (selectedExpense?.id === item.id) {
        const updated = await officeExpensesApi.getExpense(item.id);
        setSelectedExpense(updated);
      }
      await loadAll();
    } catch (err) {
      toast({ title: 'Submit failed', description: hrmError(err), variant: 'destructive' });
    }
  };

  const handleApprove = async (item) => {
    try {
      await officeExpensesApi.approveExpense(item.id, {});
      toast({ title: 'Expense approved' });
      if (selectedExpense?.id === item.id) {
        const updated = await officeExpensesApi.getExpense(item.id);
        setSelectedExpense(updated);
      }
      await loadAll();
    } catch (err) {
      toast({ title: 'Approval failed', description: hrmError(err), variant: 'destructive' });
    }
  };

  const openRejectDrawer = (item) => {
    setActionExpense(item);
    setRejectReason('');
    setRejectDrawerOpen(true);
  };

  const handleRejectSubmit = async (e) => {
    e.preventDefault();
    if (!rejectReason.trim()) {
      toast({ title: 'Rejection reason is required', variant: 'destructive' });
      return;
    }
    setSubmitting(true);
    try {
      await officeExpensesApi.rejectExpense(actionExpense.id, { reason: rejectReason.trim() });
      toast({ title: 'Expense rejected' });
      setRejectDrawerOpen(false);
      if (selectedExpense?.id === actionExpense.id) {
        const updated = await officeExpensesApi.getExpense(actionExpense.id);
        setSelectedExpense(updated);
      }
      await loadAll();
    } catch (err) {
      toast({ title: 'Rejection failed', description: hrmError(err), variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  const openPayDrawer = (item) => {
    setActionExpense(item);
    setPayForm({
      paymentMethod: item.paymentMethod || 'BANK_TRANSFER',
      paymentReference: '',
      paidAt: toInputDate(new Date()),
      paidAmount: String(item.amount ?? ''),
      paidByName: item.paidByName || '',
      notes: '',
    });
    setPayDrawerOpen(true);
  };

  const handlePaySubmit = async (e) => {
    e.preventDefault();
    if (!payForm.paymentReference.trim()) {
      toast({ title: 'Payment reference is required', variant: 'destructive' });
      return;
    }
    setSubmitting(true);
    try {
      await officeExpensesApi.payExpense(actionExpense.id, {
        paymentMethod: payForm.paymentMethod,
        paymentReference: payForm.paymentReference.trim(),
        paidAt: payForm.paidAt || undefined,
        paidAmount: payForm.paidAmount ? Number(payForm.paidAmount) : undefined,
        paidByName: payForm.paidByName.trim() || undefined,
        notes: payForm.notes.trim() || undefined,
      });
      toast({ title: 'Expense marked as paid' });
      setPayDrawerOpen(false);
      if (selectedExpense?.id === actionExpense.id) {
        const updated = await officeExpensesApi.getExpense(actionExpense.id);
        setSelectedExpense(updated);
      }
      await loadAll();
    } catch (err) {
      toast({ title: 'Payment failed', description: hrmError(err), variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelExpense = async (item) => {
    try {
      await officeExpensesApi.cancelExpense(item.id, { reason: 'Cancelled by admin' });
      toast({ title: 'Expense cancelled' });
      if (selectedExpense?.id === item.id) {
        setDetailDrawerOpen(false);
      }
      await loadAll();
    } catch (err) {
      toast({ title: 'Cancel failed', description: hrmError(err), variant: 'destructive' });
    }
  };

  const handleExport = async (format) => {
    setExporting(true);
    try {
      const params = buildQueryParams();
      delete params.page;
      delete params.limit;
      const blob = await officeExpensesApi.exportExpenses({ ...params, format });
      const url = window.URL.createObjectURL(new Blob([blob]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `office-expenses-${new Date().toISOString().slice(0, 10)}.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast({ title: `Exported ${format.toUpperCase()}` });
    } catch (err) {
      toast({ title: 'Export failed', description: hrmError(err), variant: 'destructive' });
    } finally {
      setExporting(false);
    }
  };

  const summary = dashboard.summary || {};
  const statsItems = [
    {
      label: 'Total Expenses',
      value: formatCurrency(summary.totalExpenses || 0),
      icon: faIndianRupeeSign,
      tone: 'text-emerald-700',
    },
    {
      label: 'Current Month',
      value: formatCurrency(summary.currentMonthExpenses || 0),
      icon: faCalendarCheck,
      tone: 'text-emerald-600',
    },
    {
      label: 'Fixed Expenses',
      value: formatCurrency(summary.fixedExpenses || 0),
      icon: faRepeat,
      tone: 'text-blue-600',
    },
    {
      label: 'Regular Expenses',
      value: formatCurrency(summary.regularExpenses || 0),
      icon: faReceipt,
      tone: 'text-indigo-600',
    },
    {
      label: 'Pending Approval',
      value: formatCurrency(summary.pendingExpenses || 0),
      icon: faClock,
      tone: 'text-amber-600',
    },
    {
      label: 'Approved (Unpaid)',
      value: formatCurrency(summary.approvedExpenses || 0),
      icon: faCheckCircle,
      tone: 'text-blue-600',
    },
    {
      label: 'Paid Expenses',
      value: formatCurrency(summary.paidExpenses || 0),
      icon: faWallet,
      tone: 'text-emerald-700',
    },
    {
      label: 'Rejected',
      value: formatCurrency(summary.rejectedExpenses || 0),
      icon: faTimesCircle,
      tone: 'text-rose-600',
    },
  ];

  const fixedExpenseRows = expenses.filter((e) => e.expenseType === 'FIXED');
  const regularExpenseRows = expenses.filter((e) => e.expenseType === 'REGULAR');

  const renderExpenseTable = (rows) => (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
      <table className="w-full text-left text-xs">
        <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
          <tr>
            <th className="px-4 py-3">Expense</th>
            <th className="px-4 py-3">Type / Category</th>
            <th className="px-4 py-3">Vendor</th>
            <th className="px-4 py-3">Date / Due</th>
            <th className="px-4 py-3 text-right">Amount</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {loading ? (
            <tr>
              <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                Loading office expenses...
              </td>
            </tr>
          ) : rows.length === 0 ? (
            <tr>
              <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                No office expenses found for the selected filters.
              </td>
            </tr>
          ) : (
            rows.map((item) => {
              const isOverdue =
                item.dueDate &&
                new Date(item.dueDate) < new Date() &&
                ['PENDING_APPROVAL', 'APPROVED'].includes(item.status);
              return (
                <tr key={item.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{item.title}</div>
                    {item.periodKey && (
                      <span className="text-[10px] text-slate-500">Period: {item.periodKey}</span>
                    )}
                    {item.attachmentUrl && (
                      <a
                        href={item.attachmentUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="ml-2 inline-flex items-center gap-1 text-[10px] text-emerald-700 hover:underline"
                      >
                        <FontAwesomeIcon icon={faPaperclip} className="h-2.5 w-2.5" />
                        Receipt
                      </a>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                        item.expenseType === 'FIXED'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {item.expenseType}
                    </span>
                    <div className="mt-0.5 text-slate-600">{item.category?.name || '—'}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{item.vendorName || '—'}</td>
                  <td className="px-4 py-3 text-slate-700">
                    <div>{formatDate(item.expenseDate)}</div>
                    {item.dueDate && (
                      <div className={`text-[10px] ${isOverdue ? 'font-semibold text-rose-600' : 'text-slate-500'}`}>
                        Due: {formatDate(item.dueDate)} {isOverdue ? '(Overdue)' : ''}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-slate-900">
                    {formatCurrency(item.amount || 0)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                        STATUS_BADGES[item.status] || 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {item.status.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        title="View Details"
                        onClick={() => openDetailDrawer(item)}
                      >
                        <FontAwesomeIcon icon={faEye} className="h-3.5 w-3.5" />
                      </Button>
                      {['DRAFT', 'REJECTED'].includes(item.status) && (
                        <>
                          <Button
                            variant="ghost"
                            size="sm"
                            title="Edit"
                            onClick={() => openEditExpense(item)}
                          >
                            <FontAwesomeIcon icon={faPen} className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 px-2 text-[11px] text-emerald-700"
                            onClick={() => handleSubmitForApproval(item)}
                          >
                            Submit
                          </Button>
                        </>
                      )}
                      {item.status === 'PENDING_APPROVAL' && (
                        <>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 border-emerald-200 px-2 text-[11px] text-emerald-700 hover:bg-emerald-50"
                            onClick={() => handleApprove(item)}
                          >
                            Approve
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 border-rose-200 px-2 text-[11px] text-rose-700 hover:bg-rose-50"
                            onClick={() => openRejectDrawer(item)}
                          >
                            Reject
                          </Button>
                        </>
                      )}
                      {item.status === 'APPROVED' && (
                        <Button
                          size="sm"
                          className="h-7 bg-emerald-600 px-2 text-[11px] text-white hover:bg-emerald-700"
                          onClick={() => openPayDrawer(item)}
                        >
                          Mark Paid
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Office Expenses"
        description="Manage recurring fixed office costs, one-time regular expenses, approvals, payments, and reports."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={exporting}
              onClick={() => handleExport('csv')}
            >
              <FontAwesomeIcon icon={faDownload} className="mr-1.5 h-3.5 w-3.5" />
              CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={exporting}
              onClick={() => handleExport('xlsx')}
            >
              <FontAwesomeIcon icon={faFileExcel} className="mr-1.5 h-3.5 w-3.5 text-emerald-700" />
              Excel
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={openCreateRecurring}
            >
              <FontAwesomeIcon icon={faRepeat} className="mr-1.5 h-3.5 w-3.5 text-emerald-700" />
              Add Fixed Recurring
            </Button>
            <Button
              size="sm"
              className="bg-emerald-600 text-white hover:bg-emerald-700"
              onClick={() => openCreateExpense('REGULAR')}
            >
              <FontAwesomeIcon icon={faPlus} className="mr-1.5 h-3.5 w-3.5" />
              Add Regular Expense
            </Button>
          </div>
        }
      />

      {error && <HrmNotice tone="error" title="Failed to load office expenses" message={error} />}
      {summary.overdueCount > 0 && (
        <HrmNotice
          tone="warning"
          title="Overdue Office Expenses"
          message={`${summary.overdueCount} pending/approved office expense(s) have passed their due date.`}
        />
      )}

      <HrmStats items={statsItems} />

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-2">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'overview', label: 'Dashboard & Reports', icon: faChartColumn },
            { id: 'fixed', label: 'Fixed Expenses (Recurring)', icon: faRepeat },
            { id: 'regular', label: 'Regular Expenses', icon: faReceipt },
            { id: 'all', label: 'All Expenses', icon: faFileLines },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition ${
                activeTab === tab.id
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              <FontAwesomeIcon icon={tab.icon} className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          ))}
        </div>
        <Button variant="ghost" size="sm" onClick={loadAll}>
          <FontAwesomeIcon icon={faArrowsRotate} className="mr-1.5 h-3.5 w-3.5" />
          Refresh
        </Button>
      </div>

      {/* Filters Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
            <FontAwesomeIcon icon={faFilter} className="h-3.5 w-3.5 text-emerald-700" />
            Search & Filters
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 text-[11px]"
            onClick={() =>
              setFilters({
                search: '',
                expenseType: 'ALL',
                categoryId: 'ALL',
                status: 'ALL',
                paymentMethod: 'ALL',
                month: '',
                year: '',
                startDate: '',
                endDate: '',
                page: 1,
              })
            }
          >
            Reset Filters
          </Button>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <FontAwesomeIcon
              icon={faMagnifyingGlass}
              className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400"
            />
            <Input
              value={filters.search}
              onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value, page: 1 }))}
              placeholder="Search title, vendor, reference..."
              className="h-9 pl-8 text-xs"
            />
          </div>

          <Select
            value={filters.expenseType}
            onValueChange={(v) => setFilters((p) => ({ ...p, expenseType: v, page: 1 }))}
          >
            <SelectTrigger className="h-9 text-xs">
              <SelectValue placeholder="Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Types</SelectItem>
              <SelectItem value="FIXED">Fixed</SelectItem>
              <SelectItem value="REGULAR">Regular</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={filters.categoryId}
            onValueChange={(v) => setFilters((p) => ({ ...p, categoryId: v, page: 1 }))}
          >
            <SelectTrigger className="h-9 text-xs">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Categories</SelectItem>
              {categories.map((cat) => (
                <SelectItem key={cat.id} value={String(cat.id)}>
                  {cat.name} ({cat.expenseType})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={filters.status}
            onValueChange={(v) => setFilters((p) => ({ ...p, status: v, page: 1 }))}
          >
            <SelectTrigger className="h-9 text-xs">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Statuses</SelectItem>
              <SelectItem value="DRAFT">Draft</SelectItem>
              <SelectItem value="PENDING_APPROVAL">Pending Approval</SelectItem>
              <SelectItem value="APPROVED">Approved</SelectItem>
              <SelectItem value="PAID">Paid</SelectItem>
              <SelectItem value="REJECTED">Rejected</SelectItem>
              <SelectItem value="CANCELLED">Cancelled</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={filters.paymentMethod}
            onValueChange={(v) => setFilters((p) => ({ ...p, paymentMethod: v, page: 1 }))}
          >
            <SelectTrigger className="h-9 text-xs">
              <SelectValue placeholder="Payment Method" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Payment Methods</SelectItem>
              {PAYMENT_METHODS.map((m) => (
                <SelectItem key={m} value={m}>
                  {m.replace('_', ' ')}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Input
            type="date"
            value={filters.startDate}
            onChange={(e) => setFilters((p) => ({ ...p, startDate: e.target.value, page: 1 }))}
            className="h-9 text-xs"
            title="Start Date"
          />
          <Input
            type="date"
            value={filters.endDate}
            onChange={(e) => setFilters((p) => ({ ...p, endDate: e.target.value, page: 1 }))}
            className="h-9 text-xs"
            title="End Date"
          />
          <Input
            type="number"
            min={1}
            max={12}
            placeholder="Month (1-12)"
            value={filters.month}
            onChange={(e) => setFilters((p) => ({ ...p, month: e.target.value, page: 1 }))}
            className="h-9 text-xs"
          />
          <Input
            type="number"
            min={2020}
            max={2100}
            placeholder="Year (e.g. 2026)"
            value={filters.year}
            onChange={(e) => setFilters((p) => ({ ...p, year: e.target.value, page: 1 }))}
            className="h-9 text-xs"
          />
        </div>
      </div>

      {/* TAB: OVERVIEW & REPORTS */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-2">
            <h3 className="mb-4 text-sm font-semibold text-slate-900">
              Monthly Expense Trend (Fixed vs Regular)
            </h3>
            {dashboard.monthlyTrend?.length > 0 ? (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dashboard.monthlyTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(val) => formatCurrency(val)} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="fixed" name="Fixed Expenses" fill="#059669" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="regular" name="Regular Expenses" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="flex h-60 items-center justify-center text-xs text-slate-500">
                No monthly expense data available yet.
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="mb-4 text-sm font-semibold text-slate-900">Category-Wise Breakdown</h3>
            {dashboard.categoryBreakdown?.length > 0 ? (
              <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
                {dashboard.categoryBreakdown.map((c, idx) => (
                  <div
                    key={`${c.category}-${idx}`}
                    className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/60 px-3 py-2 text-xs"
                  >
                    <div>
                      <div className="font-medium text-slate-900">{c.category}</div>
                      <div className="text-[10px] text-slate-500">
                        {c.type} · {c.count} item(s)
                      </div>
                    </div>
                    <div className="font-semibold text-emerald-700">{formatCurrency(c.amount)}</div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex h-60 items-center justify-center text-xs text-slate-500">
                No category expenses recorded yet.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: FIXED EXPENSES (RECURRING) */}
      {activeTab === 'fixed' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Recurring Fixed Expense Configurations
                </h3>
                <p className="text-xs text-slate-500">
                  Monthly, Quarterly, Half-Yearly & Yearly office commitments. Editing preserves past paid records.
                </p>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={handleRunScheduler}>
                  <FontAwesomeIcon icon={faArrowsRotate} className="mr-1.5 h-3.5 w-3.5" />
                  Run Due Check
                </Button>
                <Button
                  size="sm"
                  className="bg-emerald-600 text-white hover:bg-emerald-700"
                  onClick={openCreateRecurring}
                >
                  <FontAwesomeIcon icon={faPlus} className="mr-1.5 h-3.5 w-3.5" />
                  New Recurring Config
                </Button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5">Title & Vendor</th>
                    <th className="px-3 py-2.5">Category</th>
                    <th className="px-3 py-2.5">Frequency</th>
                    <th className="px-3 py-2.5">Next Due Date</th>
                    <th className="px-3 py-2.5 text-right">Amount</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recurringConfigs.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-3 py-8 text-center text-slate-500">
                        No recurring fixed expense configurations yet.
                      </td>
                    </tr>
                  ) : (
                    recurringConfigs.map((cfg) => (
                      <tr key={cfg.id} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2.5">
                          <div className="font-medium text-slate-900">{cfg.title}</div>
                          <div className="text-[11px] text-slate-500">{cfg.vendorName || '—'}</div>
                        </td>
                        <td className="px-3 py-2.5 text-slate-700">{cfg.category?.name || '—'}</td>
                        <td className="px-3 py-2.5 text-slate-700">{cfg.frequency}</td>
                        <td className="px-3 py-2.5 text-slate-700">{formatDate(cfg.nextDueDate)}</td>
                        <td className="px-3 py-2.5 text-right font-semibold text-slate-900">
                          {formatCurrency(cfg.amount || 0)}
                        </td>
                        <td className="px-3 py-2.5">
                          <span
                            className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                              CONFIG_STATUS_BADGES[cfg.status] || 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {cfg.status}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              title="Edit Configuration"
                              onClick={() => openEditRecurring(cfg)}
                            >
                              <FontAwesomeIcon icon={faPen} className="h-3.5 w-3.5" />
                            </Button>
                            {cfg.status === 'ACTIVE' && (
                              <>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="h-7 px-2 text-[11px] text-emerald-700"
                                  onClick={() => handleGenerateOccurrence(cfg)}
                                >
                                  Generate Due
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  title="Pause"
                                  onClick={() => handleRecurringStatus(cfg, 'PAUSED')}
                                >
                                  <FontAwesomeIcon icon={faPause} className="h-3.5 w-3.5 text-amber-600" />
                                </Button>
                              </>
                            )}
                            {cfg.status === 'PAUSED' && (
                              <Button
                                variant="ghost"
                                size="sm"
                                title="Resume"
                                onClick={() => handleRecurringStatus(cfg, 'ACTIVE')}
                              >
                                <FontAwesomeIcon icon={faPlay} className="h-3.5 w-3.5 text-emerald-600" />
                              </Button>
                            )}
                            {cfg.status !== 'DISCONTINUED' && (
                              <Button
                                variant="ghost"
                                size="sm"
                                title="Discontinue"
                                onClick={() => handleRecurringStatus(cfg, 'DISCONTINUED')}
                              >
                                <FontAwesomeIcon icon={faBan} className="h-3.5 w-3.5 text-rose-600" />
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-slate-900">Fixed Expense Occurrences</h3>
            {renderExpenseTable(fixedExpenseRows)}
          </div>
        </div>
      )}

      {/* TAB: REGULAR EXPENSES */}
      {activeTab === 'regular' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">One-Time Regular Office Expenses</h3>
            <Button
              size="sm"
              className="bg-emerald-600 text-white hover:bg-emerald-700"
              onClick={() => openCreateExpense('REGULAR')}
            >
              <FontAwesomeIcon icon={faPlus} className="mr-1.5 h-3.5 w-3.5" />
              Add Regular Expense
            </Button>
          </div>
          {renderExpenseTable(regularExpenseRows)}
        </div>
      )}

      {/* TAB: ALL EXPENSES OR OVERVIEW RECENT */}
      {(activeTab === 'all' || activeTab === 'overview') && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              {activeTab === 'overview' ? 'Recent Office Expenses' : 'All Office Expenses'}
            </h3>
            <span className="text-xs text-slate-500">
              Showing {expenses.length} of {pagination.total} record(s)
            </span>
          </div>
          {renderExpenseTable(expenses)}
          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.page <= 1}
                onClick={() => setFilters((p) => ({ ...p, page: Math.max(1, p.page - 1) }))}
              >
                Previous
              </Button>
              <span className="text-xs text-slate-600">
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setFilters((p) => ({ ...p, page: p.page + 1 }))}
              >
                Next
              </Button>
            </div>
          )}
        </div>
      )}

      {/* ADD / EDIT EXPENSE DRAWER */}
      <FormDrawer
        open={expenseDrawerOpen}
        onOpenChange={setExpenseDrawerOpen}
        title={editingExpense ? 'Edit Office Expense' : 'Add Office Expense'}
        description="Record an office expense with category, vendor, amount, and receipt attachment."
        onSubmit={handleSaveExpense}
        submitLabel={submitting ? 'Saving...' : editingExpense ? 'Save Changes' : 'Create Expense'}
        size="complex"
      >
        {!editingExpense && (
          <DrawerFormField label="Expense Type" required>
            <Select
              value={expenseForm.expenseType}
              onValueChange={(v) => {
                const cats = filteredCategoriesForType(v);
                setExpenseForm((p) => ({
                  ...p,
                  expenseType: v,
                  categoryId: cats[0]?.id ? String(cats[0].id) : '',
                }));
              }}
            >
              <SelectTrigger className="h-9 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="REGULAR">Regular (One-Time)</SelectItem>
                <SelectItem value="FIXED">Fixed (One-Off Entry)</SelectItem>
              </SelectContent>
            </Select>
          </DrawerFormField>
        )}

        <DrawerFormField label="Category" required>
          <div className="space-y-2">
            <Select
              value={expenseForm.categoryId}
              onValueChange={(v) => setExpenseForm((p) => ({ ...p, categoryId: v }))}
            >
              <SelectTrigger className="h-9 text-xs">
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent>
                {filteredCategoriesForType(expenseForm.expenseType).map((cat) => (
                  <SelectItem key={cat.id} value={String(cat.id)}>
                    {cat.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex gap-2">
              <Input
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder="Or add new category..."
                className="h-8 text-xs"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={addingCategory || !newCategoryName.trim()}
                onClick={() => handleAddInlineCategory(expenseForm.expenseType)}
              >
                Add
              </Button>
            </div>
          </div>
        </DrawerFormField>

        <DrawerFormField label="Link to Project (Optional)">
          <Select
            value={expenseForm.projectId || 'NONE'}
            onValueChange={(v) => setExpenseForm((p) => ({ ...p, projectId: v === 'NONE' ? '' : v }))}
          >
            <SelectTrigger className="h-9 text-xs">
              <SelectValue placeholder="Office-wide expense (no project)" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="NONE">Office-wide expense (no project)</SelectItem>
              {projects.map((p) => (
                <SelectItem key={p.id} value={String(p.id)}>
                  {p.name} ({p.code})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </DrawerFormField>

        <DrawerFormField label="Expense Title" required>
          <Input
            required
            value={expenseForm.title}
            onChange={(e) => setExpenseForm((p) => ({ ...p, title: e.target.value }))}
            placeholder="e.g. Printer Toner & Stationery"
            className="h-9 text-xs"
          />
        </DrawerFormField>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <DrawerFormField label="Vendor / Payee">
            <Input
              value={expenseForm.vendorName}
              onChange={(e) => setExpenseForm((p) => ({ ...p, vendorName: e.target.value }))}
              placeholder="e.g. Staples India"
              className="h-9 text-xs"
            />
          </DrawerFormField>
          <DrawerFormField label="Amount (INR)" required>
            <Input
              required
              type="number"
              step="0.01"
              min="0.01"
              value={expenseForm.amount}
              onChange={(e) => setExpenseForm((p) => ({ ...p, amount: e.target.value }))}
              placeholder="0.00"
              className="h-9 text-xs"
            />
          </DrawerFormField>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <DrawerFormField label="Expense Date" required>
            <Input
              required
              type="date"
              value={expenseForm.expenseDate}
              onChange={(e) => setExpenseForm((p) => ({ ...p, expenseDate: e.target.value }))}
              className="h-9 text-xs"
            />
          </DrawerFormField>
          <DrawerFormField label="Due Date (Optional)">
            <Input
              type="date"
              value={expenseForm.dueDate}
              onChange={(e) => setExpenseForm((p) => ({ ...p, dueDate: e.target.value }))}
              className="h-9 text-xs"
            />
          </DrawerFormField>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <DrawerFormField label="Payment Method">
            <Select
              value={expenseForm.paymentMethod}
              onValueChange={(v) => setExpenseForm((p) => ({ ...p, paymentMethod: v }))}
            >
              <SelectTrigger className="h-9 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PAYMENT_METHODS.map((m) => (
                  <SelectItem key={m} value={m}>
                    {m.replace('_', ' ')}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </DrawerFormField>
          <DrawerFormField label="Paid By (Optional)">
            <Input
              value={expenseForm.paidByName}
              onChange={(e) => setExpenseForm((p) => ({ ...p, paidByName: e.target.value }))}
              placeholder="Person / Account name"
              className="h-9 text-xs"
            />
          </DrawerFormField>
        </div>

        <DrawerFormField label="Receipt / Invoice Attachment">
          <div className="space-y-2">
            <Input
              type="file"
              accept="image/*,.pdf,.doc,.docx,.xls,.xlsx"
              disabled={uploadingFile}
              onChange={(e) => handleFileUpload(e.target.files?.[0], 'expense')}
              className="h-9 text-xs"
            />
            {expenseForm.attachmentUrl && (
              <div className="flex items-center justify-between rounded border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs">
                <span className="truncate text-emerald-800">
                  {expenseForm.attachmentName || 'Uploaded receipt'}
                </span>
                <a
                  href={expenseForm.attachmentUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-emerald-700 hover:underline"
                >
                  Preview
                </a>
              </div>
            )}
          </div>
        </DrawerFormField>

        <DrawerFormField label="Description">
          <Textarea
            rows={2}
            value={expenseForm.description}
            onChange={(e) => setExpenseForm((p) => ({ ...p, description: e.target.value }))}
            placeholder="Details of the expense..."
            className="text-xs"
          />
        </DrawerFormField>

        <DrawerFormField label="Notes">
          <Textarea
            rows={2}
            value={expenseForm.notes}
            onChange={(e) => setExpenseForm((p) => ({ ...p, notes: e.target.value }))}
            placeholder="Internal notes..."
            className="text-xs"
          />
        </DrawerFormField>

        {!editingExpense && (
          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={expenseForm.submitImmediately}
              onChange={(e) =>
                setExpenseForm((p) => ({ ...p, submitImmediately: e.target.checked }))
              }
            />
            Submit for approval immediately (otherwise save as Draft)
          </label>
        )}
      </FormDrawer>

      {/* ADD / EDIT RECURRING CONFIG DRAWER */}
      <FormDrawer
        open={recurringDrawerOpen}
        onOpenChange={setRecurringDrawerOpen}
        title={editingRecurring ? 'Edit Recurring Fixed Expense' : 'Add Recurring Fixed Expense'}
        description="Configure recurring office bills like Rent, Electricity, Internet, and Software Subscriptions."
        onSubmit={handleSaveRecurring}
        submitLabel={submitting ? 'Saving...' : editingRecurring ? 'Update Config' : 'Create Config'}
        size="complex"
      >
        <DrawerFormField label="Fixed Expense Category" required>
          <Select
            value={recurringForm.categoryId}
            onValueChange={(v) => setRecurringForm((p) => ({ ...p, categoryId: v }))}
          >
            <SelectTrigger className="h-9 text-xs">
              <SelectValue placeholder="Select category" />
            </SelectTrigger>
            <SelectContent>
              {filteredCategoriesForType('FIXED').map((cat) => (
                <SelectItem key={cat.id} value={String(cat.id)}>
                  {cat.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </DrawerFormField>

        <DrawerFormField label="Link to Project (Optional)">
          <Select
            value={expenseForm.projectId || 'NONE'}
            onValueChange={(v) => setExpenseForm((p) => ({ ...p, projectId: v === 'NONE' ? '' : v }))}
          >
            <SelectTrigger className="h-9 text-xs">
              <SelectValue placeholder="Office-wide expense (no project)" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="NONE">Office-wide expense (no project)</SelectItem>
              {projects.map((p) => (
                <SelectItem key={p.id} value={String(p.id)}>
                  {p.name} ({p.code})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </DrawerFormField>

        <DrawerFormField label="Expense Title" required>
          <Input
            required
            value={recurringForm.title}
            onChange={(e) => setRecurringForm((p) => ({ ...p, title: e.target.value }))}
            placeholder="e.g. HQ Office Rent"
            className="h-9 text-xs"
          />
        </DrawerFormField>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <DrawerFormField label="Vendor / Payee">
            <Input
              value={recurringForm.vendorName}
              onChange={(e) => setRecurringForm((p) => ({ ...p, vendorName: e.target.value }))}
              placeholder="e.g. Landlord / ISP"
              className="h-9 text-xs"
            />
          </DrawerFormField>
          <DrawerFormField label="Amount (INR)" required>
            <Input
              required
              type="number"
              step="0.01"
              min="0.01"
              value={recurringForm.amount}
              onChange={(e) => setRecurringForm((p) => ({ ...p, amount: e.target.value }))}
              className="h-9 text-xs"
            />
          </DrawerFormField>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <DrawerFormField label="Billing Frequency" required>
            <Select
              value={recurringForm.frequency}
              onValueChange={(v) => setRecurringForm((p) => ({ ...p, frequency: v }))}
            >
              <SelectTrigger className="h-9 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FREQUENCIES.map((f) => (
                  <SelectItem key={f.value} value={f.value}>
                    {f.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </DrawerFormField>
          <DrawerFormField label={editingRecurring ? 'Next Due Date' : 'Start Date'} required>
            <Input
              required
              type="date"
              value={recurringForm.startDate}
              onChange={(e) => setRecurringForm((p) => ({ ...p, startDate: e.target.value }))}
              className="h-9 text-xs"
            />
          </DrawerFormField>
        </div>

        <DrawerFormField label="Default Payment Method">
          <Select
            value={recurringForm.paymentMethod}
            onValueChange={(v) => setRecurringForm((p) => ({ ...p, paymentMethod: v }))}
          >
            <SelectTrigger className="h-9 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAYMENT_METHODS.map((m) => (
                <SelectItem key={m} value={m}>
                  {m.replace('_', ' ')}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </DrawerFormField>

        <DrawerFormField label="Contract / Invoice Attachment">
          <Input
            type="file"
            accept="image/*,.pdf,.doc,.docx"
            disabled={uploadingFile}
            onChange={(e) => handleFileUpload(e.target.files?.[0], 'recurring')}
            className="h-9 text-xs"
          />
          {recurringForm.attachmentUrl && (
            <a
              href={recurringForm.attachmentUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-1 inline-block text-xs text-emerald-700 hover:underline"
            >
              Preview: {recurringForm.attachmentName || 'Attachment'}
            </a>
          )}
        </DrawerFormField>

        <DrawerFormField label="Notes">
          <Textarea
            rows={2}
            value={recurringForm.notes}
            onChange={(e) => setRecurringForm((p) => ({ ...p, notes: e.target.value }))}
            className="text-xs"
          />
        </DrawerFormField>
      </FormDrawer>

      {/* EXPENSE DETAILS & AUDIT LOG DRAWER */}
      <FormDrawer
        open={detailDrawerOpen}
        onOpenChange={setDetailDrawerOpen}
        title={selectedExpense?.title || 'Expense Details'}
        description={`${selectedExpense?.expenseType || ''} · ${selectedExpense?.category?.name || ''}`}
        onSubmit={(e) => {
          e.preventDefault();
          setDetailDrawerOpen(false);
        }}
        submitLabel="Close"
        size="complex"
      >
        {selectedExpense && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div>
                <div className="text-[11px] text-slate-500">Amount</div>
                <div className="text-lg font-bold text-slate-900">
                  {formatCurrency(selectedExpense.amount || 0)}
                </div>
              </div>
              <span
                className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                  STATUS_BADGES[selectedExpense.status] || ''
                }`}
              >
                {selectedExpense.status?.replace('_', ' ')}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 p-3">
              <div>
                <span className="text-slate-500">Vendor:</span>{' '}
                <span className="font-medium text-slate-900">{selectedExpense.vendorName || '—'}</span>
              </div>
              <div>
                <span className="text-slate-500">Expense Date:</span>{' '}
                <span className="font-medium text-slate-900">{formatDate(selectedExpense.expenseDate)}</span>
              </div>
              <div>
                <span className="text-slate-500">Due Date:</span>{' '}
                <span className="font-medium text-slate-900">{formatDate(selectedExpense.dueDate)}</span>
              </div>
              <div>
                <span className="text-slate-500">Payment Method:</span>{' '}
                <span className="font-medium text-slate-900">{selectedExpense.paymentMethod || '—'}</span>
              </div>
              {selectedExpense.paymentReference && (
                <div className="col-span-2">
                  <span className="text-slate-500">Payment Reference:</span>{' '}
                  <span className="font-medium text-emerald-700">{selectedExpense.paymentReference}</span>
                  {' · Paid on '}
                  {formatDate(selectedExpense.paidAt)}
                </div>
              )}
              {selectedExpense.rejectionReason && (
                <div className="col-span-2 rounded bg-rose-50 p-2 text-rose-700">
                  <strong>Rejection Reason:</strong> {selectedExpense.rejectionReason}
                </div>
              )}
            </div>

            {selectedExpense.attachmentUrl && (
              <div className="space-y-2 rounded-lg border border-slate-200 p-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700">Receipt / Invoice</span>
                  <a
                    href={selectedExpense.attachmentUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-emerald-700 hover:underline"
                  >
                    <FontAwesomeIcon icon={faDownload} className="h-3 w-3" />
                    Open / Download
                  </a>
                </div>
                {isImageUrl(selectedExpense.attachmentUrl) && (
                  <img
                    src={selectedExpense.attachmentUrl}
                    alt="Receipt preview"
                    className="max-h-56 w-full rounded border border-slate-200 object-contain"
                  />
                )}
              </div>
            )}

            {/* Action buttons inside Detail Drawer */}
            <div className="flex flex-wrap gap-2">
              {['DRAFT', 'REJECTED'].includes(selectedExpense.status) && (
                <Button
                  type="button"
                  size="sm"
                  className="bg-emerald-600 text-white hover:bg-emerald-700"
                  onClick={() => handleSubmitForApproval(selectedExpense)}
                >
                  Submit for Approval
                </Button>
              )}
              {selectedExpense.status === 'PENDING_APPROVAL' && (
                <>
                  <Button
                    type="button"
                    size="sm"
                    className="bg-emerald-600 text-white hover:bg-emerald-700"
                    onClick={() => handleApprove(selectedExpense)}
                  >
                    Approve Expense
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="border-rose-200 text-rose-700 hover:bg-rose-50"
                    onClick={() => openRejectDrawer(selectedExpense)}
                  >
                    Reject Expense
                  </Button>
                </>
              )}
              {selectedExpense.status === 'APPROVED' && (
                <Button
                  type="button"
                  size="sm"
                  className="bg-emerald-600 text-white hover:bg-emerald-700"
                  onClick={() => openPayDrawer(selectedExpense)}
                >
                  Record Payment
                </Button>
              )}
              {['DRAFT', 'PENDING_APPROVAL', 'APPROVED'].includes(selectedExpense.status) && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleCancelExpense(selectedExpense)}
                >
                  Cancel Expense
                </Button>
              )}
            </div>

            {/* Audit History */}
            <div className="space-y-2 rounded-lg border border-slate-200 p-3">
              <div className="font-semibold text-slate-800">Audit & Approval History</div>
              {selectedExpense.auditLogs?.length > 0 ? (
                <div className="space-y-2">
                  {selectedExpense.auditLogs.map((log) => (
                    <div key={log.id} className="border-l-2 border-emerald-500 pl-2.5">
                      <div className="font-medium text-slate-900">
                        {log.action} ({log.previousStatus || 'NEW'} → {log.newStatus})
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {log.actor?.name || 'System'} · {formatDate(log.createdAt)}
                      </div>
                      {log.notes && <div className="text-[11px] text-slate-700">{log.notes}</div>}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-slate-500">No history entries yet.</div>
              )}
            </div>
          </div>
        )}
      </FormDrawer>

      {/* REJECT EXPENSE DRAWER */}
      <FormDrawer
        open={rejectDrawerOpen}
        onOpenChange={setRejectDrawerOpen}
        title="Reject Office Expense"
        description={`Provide a reason for rejecting "${actionExpense?.title || ''}".`}
        onSubmit={handleRejectSubmit}
        submitLabel={submitting ? 'Rejecting...' : 'Confirm Rejection'}
      >
        <DrawerFormField label="Rejection Reason" required>
          <Textarea
            required
            rows={3}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Explain why this expense is rejected..."
            className="text-xs"
          />
        </DrawerFormField>
      </FormDrawer>

      {/* PAY EXPENSE DRAWER */}
      <FormDrawer
        open={payDrawerOpen}
        onOpenChange={setPayDrawerOpen}
        title="Record Expense Payment"
        description={`Mark "${actionExpense?.title || ''}" as paid.`}
        onSubmit={handlePaySubmit}
        submitLabel={submitting ? 'Recording...' : 'Confirm Payment'}
      >
        <DrawerFormField label="Payment Method" required>
          <Select
            value={payForm.paymentMethod}
            onValueChange={(v) => setPayForm((p) => ({ ...p, paymentMethod: v }))}
          >
            <SelectTrigger className="h-9 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAYMENT_METHODS.map((m) => (
                <SelectItem key={m} value={m}>
                  {m.replace('_', ' ')}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </DrawerFormField>

        <DrawerFormField label="Payment Reference / Transaction ID" required>
          <Input
            required
            value={payForm.paymentReference}
            onChange={(e) => setPayForm((p) => ({ ...p, paymentReference: e.target.value }))}
            placeholder="e.g. UTR123456789"
            className="h-9 text-xs"
          />
        </DrawerFormField>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <DrawerFormField label="Payment Date">
            <Input
              type="date"
              value={payForm.paidAt}
              onChange={(e) => setPayForm((p) => ({ ...p, paidAt: e.target.value }))}
              className="h-9 text-xs"
            />
          </DrawerFormField>
          <DrawerFormField label="Paid Amount (INR)">
            <Input
              type="number"
              step="0.01"
              value={payForm.paidAmount}
              onChange={(e) => setPayForm((p) => ({ ...p, paidAmount: e.target.value }))}
              className="h-9 text-xs"
            />
          </DrawerFormField>
        </div>

        <DrawerFormField label="Paid By">
          <Input
            value={payForm.paidByName}
            onChange={(e) => setPayForm((p) => ({ ...p, paidByName: e.target.value }))}
            placeholder="Finance / Admin name"
            className="h-9 text-xs"
          />
        </DrawerFormField>

        <DrawerFormField label="Payment Notes">
          <Textarea
            rows={2}
            value={payForm.notes}
            onChange={(e) => setPayForm((p) => ({ ...p, notes: e.target.value }))}
            className="text-xs"
          />
        </DrawerFormField>
      </FormDrawer>
    </div>
  );
}
