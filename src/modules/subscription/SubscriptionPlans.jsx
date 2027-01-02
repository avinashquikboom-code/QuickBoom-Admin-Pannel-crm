'use client';

import * as React from 'react';
import api from '../../../lib/api';
import { rowsOf, pageOf, summaryOf, billingError } from '@/modules/customer/billing-api';
import { PageHeader } from '@/components/layout/PageHeader';
import { FormDrawer } from '@/components/common/drawers/FormDrawer';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { FontAwesomeIcon } from '@/components/icons/FontAwesomeIcon';
import {
  faLayerGroup,
  faCircleCheck,
  faCirclePause,
  faUsers,
  faCheck,
  faPlus,
  faDownload,
  faRotateRight,
  faSearch,
  faXmark,
  faEllipsisVertical,
  faEye,
  faPenToSquare,
  faTrashCan,
  faPowerOff,
  faTableCellsLarge,
  faList,
  faDatabase,
  faUserGroup,
  faBullseye,
} from '@fortawesome/free-solid-svg-icons';
import { toast } from '@/hooks/use-toast';
import PartialPaymentPolicyCard from '@/components/crm/PartialPaymentPolicyCard';
import { TruncatedText } from '@/components/common/TruncatedText';

const round2 = (v) => Math.round((Number(v || 0) + Number.EPSILON) * 100) / 100;

const calcDurationFromMonthly = (monthly, months, discountPct = 0) => {
  const m = Number(monthly);
  if (!Number.isFinite(m) || m < 0) return '';
  const pct = Math.min(100, Math.max(0, Number(discountPct || 0)));
  const base = round2(m * months);
  return String(round2(base * (1 - pct / 100)));
};

const initialForm = {
  name: '',
  code: '',
  planType: 'CUSTOMIZED',
  description: '',
  monthlyPrice: '',
  quarterlyPrice: '',
  halfYearlyPrice: '',
  yearlyPrice: '',
  quarterlyMode: 'AUTO',
  halfYearlyMode: 'AUTO',
  yearlyMode: 'AUTO',
  quarterlyDiscountPct: '0',
  halfYearlyDiscountPct: '0',
  yearlyDiscountPct: '0',
  features: '',
  isActive: true,
};

const money = (amount) => {
  const num = Number(amount || 0);
  return '₹' + new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(num);
};

const dateStr = (value) => (value ? new Date(value).toLocaleDateString() : '—');

const featuresOf = (plan) =>
  Array.isArray(plan?.features)
    ? plan.features.filter((f) => typeof f === 'string' && f.trim().length > 0)
    : [];

const formatStorage = (bytes) => {
  const n = Number(bytes);
  if (!n || n <= 0) return '0 MB';
  if (n >= 1024 * 1024 * 1024) return `${(n / (1024 * 1024 * 1024)).toFixed(1)} GB`;
  if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(0)} MB`;
  return `${(n / 1024).toFixed(0)} KB`;
};

const csvCell = (value) =>
  `"${String(value ?? '').replace(/^[=+@\-\t\r]/, "'$&").replaceAll('"', '""')}"`;

export function SubscriptionPlans() {
  const [search, setSearch] = React.useState('');
  const [query, setQuery] = React.useState('');
  const [status, setStatus] = React.useState('all');
  const [visibility, setVisibility] = React.useState('all');
  const [planType, setPlanType] = React.useState('all');
  const [sort, setSort] = React.useState('name');
  const [viewMode, setViewMode] = React.useState('grid'); // 'grid' | 'table'
  const [page, setPage] = React.useState(1);
  const [limit, setLimit] = React.useState(12);

  const [result, setResult] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [revision, setRevision] = React.useState(0);

  // Drawers & Modals
  const [form, setForm] = React.useState(null);
  const [editing, setEditing] = React.useState(null);
  const [detail, setDetail] = React.useState(null);
  const [detailLoading, setDetailLoading] = React.useState(false);
  const [deleting, setDeleting] = React.useState(null);
  const [busy, setBusy] = React.useState(false);

  // Debounce search
  React.useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setQuery(search);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  // Load plans from API
  React.useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    api
      .get('/admin/plans', {
        params: {
          management: true,
          search: query,
          status,
          visibility,
          planType,
          sort,
          page,
          limit,
        },
      })
      .then((payload) => {
        if (!active) return;
        const meta = pageOf(payload);
        if (page > 1 && meta.total != null && (page - 1) * limit >= meta.total) {
          setPage(Math.max(1, Math.ceil(meta.total / limit)));
          return;
        }
        setResult({
          rows: rowsOf(payload),
          meta,
          summary: summaryOf(payload),
        });
      })
      .catch((err) => {
        if (active) {
          setResult(null);
          setError(billingError(err));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [query, status, visibility, planType, sort, page, limit, revision]);

  const refresh = () => setRevision((n) => n + 1);

  const updateField = (key, value) =>
    setForm((old) => {
      if (!old) return old;
      const next = { ...old, [key]: value };
      const monthlyNum = Number(next.monthlyPrice);
      const validMonthly = next.monthlyPrice !== '' && Number.isFinite(monthlyNum) && monthlyNum >= 0;

      if (key === 'monthlyPrice' || key === 'quarterlyMode' || key === 'quarterlyDiscountPct') {
        if (next.quarterlyMode === 'AUTO') {
          next.quarterlyPrice = validMonthly
            ? calcDurationFromMonthly(monthlyNum, 3, next.quarterlyDiscountPct)
            : '';
        }
      }
      if (key === 'monthlyPrice' || key === 'halfYearlyMode' || key === 'halfYearlyDiscountPct') {
        if (next.halfYearlyMode === 'AUTO') {
          next.halfYearlyPrice = validMonthly
            ? calcDurationFromMonthly(monthlyNum, 6, next.halfYearlyDiscountPct)
            : '';
        }
      }
      if (key === 'monthlyPrice' || key === 'yearlyMode' || key === 'yearlyDiscountPct') {
        if (next.yearlyMode === 'AUTO') {
          next.yearlyPrice = validMonthly
            ? calcDurationFromMonthly(monthlyNum, 12, next.yearlyDiscountPct)
            : '';
        }
      }
      return next;
    });

  const openForm = (plan) => {
    setEditing(plan || null);
    if (!plan) {
      setForm({
        ...initialForm,
        planType: 'CUSTOMIZED',
        showOnCustomerApp: true,
        showOnWebsite: true,
        isDefaultCustomerApp: false,
        isDefaultWebsite: false,
      });
      return;
    }
    const m = Number(plan.monthlyPrice || 0);
    const qMatchesAuto =
      plan.quarterlyPrice == null || Math.abs(Number(plan.quarterlyPrice) - round2(m * 3)) <= 0.01;
    const hMatchesAuto =
      plan.halfYearlyPrice == null || Math.abs(Number(plan.halfYearlyPrice) - round2(m * 6)) <= 0.01;
    const yMatchesAuto =
      plan.yearlyPrice == null || Math.abs(Number(plan.yearlyPrice) - round2(m * 12)) <= 0.01;
    setForm({
      ...initialForm,
      ...plan,
      planType:
        String(plan.planType || 'STANDARD').toUpperCase() === 'CUSTOMIZED'
          ? 'CUSTOMIZED'
          : 'STANDARD',
      quarterlyMode: qMatchesAuto ? 'AUTO' : 'MANUAL',
      halfYearlyMode: hMatchesAuto ? 'AUTO' : 'MANUAL',
      yearlyMode: yMatchesAuto ? 'AUTO' : 'MANUAL',
      quarterlyPrice:
        plan.quarterlyPrice != null
          ? String(plan.quarterlyPrice)
          : calcDurationFromMonthly(m, 3, 0),
      halfYearlyPrice:
        plan.halfYearlyPrice != null
          ? String(plan.halfYearlyPrice)
          : calcDurationFromMonthly(m, 6, 0),
      yearlyPrice:
        plan.yearlyPrice != null
          ? String(plan.yearlyPrice)
          : calcDurationFromMonthly(m, 12, 0),
      features: featuresOf(plan).join('\n'),
      isActive: plan.isActive !== false,
      showOnCustomerApp: plan.showOnCustomerApp !== false,
      showOnWebsite: plan.showOnWebsite !== false,
      isDefaultCustomerApp: Boolean(plan.isDefaultCustomerApp),
      isDefaultWebsite: Boolean(plan.isDefaultWebsite),
    });
  };

  const save = async (e) => {
    if (e) e.preventDefault();
    if (!form.name.trim()) {
      toast.error('Plan name is required.');
      return;
    }
    if (editing && !form.code.trim()) {
      toast.error('Plan code is required when editing a plan.');
      return;
    }
    for (const key of ['monthlyPrice', 'yearlyPrice']) {
      if (form[key] === '' || !Number.isFinite(Number(form[key])) || Number(form[key]) < 0) {
        toast.error('Enter valid non-negative monthly and yearly prices.');
        return;
      }
    }
    for (const key of ['quarterlyPrice', 'halfYearlyPrice']) {
      const rawVal = form[key];
      if (rawVal === '' || rawVal === null || rawVal === undefined) continue;
      if (!Number.isFinite(Number(rawVal)) || Number(rawVal) < 0) {
        toast.error('Quarterly and Half-Yearly prices must be non-negative numbers.');
        return;
      }
    }
    const parseOptionalNumber = (v) => (v === '' || v === null || v === undefined ? null : Number(v));

    const payload = {
      name: form.name.trim(),
      ...(form.code.trim() ? { code: form.code.trim().toUpperCase() } : {}),
      planType: form.planType === 'STANDARD' ? 'STANDARD' : 'CUSTOMIZED',
      description: form.description.trim(),
      monthlyPrice: round2(Number(form.monthlyPrice)),
      quarterlyMode: form.quarterlyMode,
      halfYearlyMode: form.halfYearlyMode,
      yearlyMode: form.yearlyMode,
      quarterlyDiscountPct: Number(form.quarterlyDiscountPct || 0),
      halfYearlyDiscountPct: Number(form.halfYearlyDiscountPct || 0),
      yearlyDiscountPct: Number(form.yearlyDiscountPct || 0),
      quarterlyPrice: parseOptionalNumber(form.quarterlyPrice),
      halfYearlyPrice: parseOptionalNumber(form.halfYearlyPrice),
      yearlyPrice: round2(Number(form.yearlyPrice)),
      features: form.features
        .split('\n')
        .map((x) => x.trim())
        .filter(Boolean),
      isActive: form.isActive !== false,
      showOnCustomerApp: form.showOnCustomerApp !== false,
      showOnWebsite: form.showOnWebsite !== false,
      isDefaultCustomerApp: Boolean(form.isDefaultCustomerApp),
      isDefaultWebsite: Boolean(form.isDefaultWebsite),
    };

    setBusy(true);
    try {
      if (editing) {
        await api.patch(`/admin/plans/${editing.id}`, payload);
      } else {
        await api.post('/admin/plans', payload);
      }
      setForm(null);
      toast.success(editing ? 'Plan updated successfully' : 'Plan created successfully');
      refresh();
    } catch (err) {
      toast.error(billingError(err));
    } finally {
      setBusy(false);
    }
  };

  const view = async (plan) => {
    setDetail(plan);
    setDetailLoading(true);
    if (plan.deletedAt) {
      setDetailLoading(false);
      return;
    }
    try {
      const payload = await api.get(`/admin/plans/${plan.id}`);
      setDetail((current) =>
        current?.id === plan.id
          ? { ...current, ...(payload?.data && !Array.isArray(payload.data) ? payload.data : payload) }
          : current
      );
    } catch (err) {
      toast.error(billingError(err));
      setDetail(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const toggle = async (plan) => {
    setBusy(true);
    try {
      await api.patch(`/admin/plans/${plan.id}/status`, { isActive: !plan.isActive });
      toast.success(`Plan ${plan.isActive ? 'deactivated' : 'activated'} successfully`);
      refresh();
    } catch (err) {
      toast.error(billingError(err));
    } finally {
      setBusy(false);
    }
  };

  const updateVisibility = async (plan, patch) => {
    setBusy(true);
    try {
      await api.patch(`/admin/plans/${plan.id}/visibility`, patch);
      toast.success(`Updated visibility settings for ${plan.name}`);
      refresh();
    } catch (err) {
      toast.error(billingError(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await api.delete(`/admin/plans/${deleting.id}`);
      setDeleting(null);
      toast.success('Plan archived successfully');
      refresh();
    } catch (err) {
      toast.error(billingError(err));
    } finally {
      setBusy(false);
    }
  };

  const exportCsv = async () => {
    setBusy(true);
    try {
      let all = [];
      let current = 1;
      let total = 0;
      do {
        const response = await api.get('/admin/plans', {
          params: { management: true, search: query, status, sort, page: current, limit: 100 },
        });
        const rows = rowsOf(response);
        all = all.concat(rows);
        total = pageOf(response).total ?? all.length;
        if (!rows.length) break;
        current++;
      } while (all.length < total);

      const lines = [
        [
          'Name',
          'Code',
          'Description',
          'Status',
          'Subscribers',
          'Seat capacity',
          'Monthly price',
          'Yearly price',
          'Lead limit',
          'Storage bytes',
          'Features',
          'Created',
        ],
        ...all.map((p) => [
          p.name,
          p.code,
          p.description,
          p.deletedAt ? 'Archived' : p.isActive ? 'Active' : 'Inactive',
          p.subscriberCount,
          p.userLimit,
          p.monthlyPrice,
          p.yearlyPrice,
          p.leadLimit,
          p.storageLimitBytes,
          featuresOf(p).join('; '),
          p.createdAt,
        ]),
      ].map((row) => row.map(csvCell).join(','));

      const url = URL.createObjectURL(
        new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })
      );
      const link = document.createElement('a');
      link.href = url;
      link.download = 'subscription-plans.csv';
      link.click();
      URL.revokeObjectURL(url);
      toast.success(`Exported ${all.length} subscription plans to CSV`);
    } catch (err) {
      toast.error(billingError(err));
    } finally {
      setBusy(false);
    }
  };

  const rows = result?.rows || [];
  const meta = result?.meta || {};
  const summary = result?.summary || {};
  const pages = Math.max(1, Math.ceil((meta.total || 0) / limit));

  // Counts for tabs
  const totalPlansCount = summary.totalPlans ?? meta.total ?? rows.length;
  const activePlansCount = summary.activePlans ?? rows.filter((r) => r.isActive).length;
  const inactivePlansCount = summary.inactivePlans ?? rows.filter((r) => !r.isActive && !r.deletedAt).length;

  return (
    <div className="w-full min-w-0 max-w-none space-y-4 sm:space-y-5 overflow-x-hidden pb-10">
      {/* ── 1. Page Header ────────────────────────────────────────── */}
      <PageHeader
        category="MASTER MANAGEMENT → SUBSCRIPTION PLANS"
        title="Subscription Plans"
        description="Manage enterprise tier quotas, feature gates, seat licenses and billing cycles."
        icon={faLayerGroup}
        actions={
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <Button
              type="button"
              variant="outline"
              disabled={busy || loading}
              onClick={refresh}
              className="h-8.5 rounded-xl border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 transition-all"
            >
              <FontAwesomeIcon
                icon={faRotateRight}
                className={`size-3.5 mr-1.5 text-slate-500 ${loading ? 'animate-spin' : ''}`}
              />
              <span>Refresh</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy || !result}
              onClick={exportCsv}
              className="h-8.5 rounded-xl border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 transition-all"
            >
              <FontAwesomeIcon icon={faDownload} className="size-3.5 mr-1.5 text-slate-500" />
              <span>Export CSV</span>
            </Button>
            <Button
              type="button"
              disabled={busy}
              onClick={() => openForm(null)}
              className="h-8.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] px-3.5 text-xs font-semibold text-white shadow-xs transition-all"
            >
              <FontAwesomeIcon icon={faPlus} className="size-3.5 mr-1.5" />
              <span>Add Subscription Plan</span>
            </Button>
          </div>
        }
      />

      <PartialPaymentPolicyCard />

      {/* ── 2. Statistics Cards (4 Modern SaaS Cards) ─────────────── */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {/* Total Subscription Plans */}
        <div className="flex items-center justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs transition hover:border-emerald-300">
          <div className="space-y-1 min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 truncate">
              Total Subscription Plans
            </p>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111827]">
                {loading && !result ? '…' : summary.totalPlans ?? '—'}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 truncate">Configured pricing tiers</p>
          </div>
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#16A34A] ring-1 ring-emerald-200/60">
            <FontAwesomeIcon icon={faLayerGroup} className="size-5" />
          </div>
        </div>

        {/* Active Subscription Plans */}
        <div className="flex items-center justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs transition hover:border-emerald-300">
          <div className="space-y-1 min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 truncate">
              Active Subscription Plans
            </p>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl font-extrabold tracking-tight text-emerald-700">
                {loading && !result ? '…' : summary.activePlans ?? '—'}
              </span>
            </div>
            <p className="text-[11px] text-emerald-600 font-medium truncate">Publicly selectable</p>
          </div>
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/60">
            <FontAwesomeIcon icon={faCircleCheck} className="size-5" />
          </div>
        </div>

        {/* Inactive Plans */}
        <div className="flex items-center justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs transition hover:border-emerald-300">
          <div className="space-y-1 min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 truncate">
              Inactive Plans
            </p>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-600">
                {loading && !result ? '…' : summary.inactivePlans ?? '—'}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 truncate">Hidden or draft</p>
          </div>
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 ring-1 ring-slate-200">
            <FontAwesomeIcon icon={faCirclePause} className="size-5 text-slate-500" />
          </div>
        </div>

        {/* Total Subscribers */}
        <div className="flex items-center justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs transition hover:border-emerald-300">
          <div className="space-y-1 min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 truncate">
              Total Subscribers
            </p>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111827]">
                {loading && !result ? '…' : summary.subscribers ?? '—'}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 truncate">Active paid tenant accounts</p>
          </div>
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#16A34A] ring-1 ring-emerald-200/60">
            <FontAwesomeIcon icon={faUsers} className="size-5" />
          </div>
        </div>
      </div>

      {/* ── 3. Filters & Search Toolbar ────────────────────────────── */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-3.5 sm:p-4 shadow-xs space-y-3.5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Status Tabs */}
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-100/90 overflow-x-auto no-scrollbar max-w-full">
            {[
              { key: 'all', label: 'All', count: totalPlansCount },
              { key: 'active', label: 'Active', count: activePlansCount },
              { key: 'inactive', label: 'Inactive', count: inactivePlansCount },
              { key: 'archived', label: 'Archived', count: 0 },
            ].map((tab) => {
              const active = status === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setStatus(tab.key);
                    setPage(1);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all shrink-0 ${
                    active
                      ? 'bg-white text-emerald-800 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                      active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200/70 text-slate-600'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Plan Type + Visibility Filter + View Mode Toggle */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={planType}
              onChange={(e) => {
                setPlanType(e.target.value);
                setPage(1);
              }}
              className="h-8 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              aria-label="Filter by plan type"
            >
              <option value="all">All Plans ({summary?.totalPlans ?? 0})</option>
              <option value="default">Default Plans ({summary?.defaultPlans ?? 0})</option>
              <option value="customized">Customized Plans ({summary?.customizedPlans ?? 0})</option>
            </select>
            <select
              value={visibility}
              onChange={(e) => {
                setVisibility(e.target.value);
                setPage(1);
              }}
              className="h-8 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              aria-label="Filter by visibility"
            >
              <option value="all">All Visibility</option>
              <option value="app_visible">App Visible</option>
              <option value="website_visible">Website Visible</option>
              <option value="default">Default Plans</option>
            </select>
            <div className="hidden sm:flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
                viewMode === 'grid'
                  ? 'bg-white text-emerald-700 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
              title="Cards Grid View"
            >
              <FontAwesomeIcon icon={faTableCellsLarge} className="text-xs" />
              <span>Cards</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
                viewMode === 'table'
                  ? 'bg-white text-emerald-700 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
              title="Compact Table View"
            >
              <FontAwesomeIcon icon={faList} className="text-xs" />
              <span>Table</span>
            </button>
            </div>
          </div>
        </div>

        {/* Search & Sort Controls Row */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative flex-1 min-w-0">
            <FontAwesomeIcon
              icon={faSearch}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 size-3.5 text-slate-400"
            />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, code or description..."
              className="h-9 w-full rounded-xl border-slate-200 pl-9 pr-8 text-xs placeholder:text-slate-400 focus-visible:ring-emerald-500"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                aria-label="Clear search"
              >
                <FontAwesomeIcon icon={faXmark} className="size-3" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <select
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(1);
              }}
              aria-label="Sort plans"
              className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="name">Sort: Plan name</option>
              <option value="subscribers">Sort: Subscriber count</option>
              <option value="seats">Sort: Seat capacity</option>
              <option value="created">Sort: Created date</option>
            </select>
          </div>
        </div>
      </div>

      {/* ── 4. Error State ────────────────────────────────────────── */}
      {error && (
        <div role="alert" className="rounded-2xl border border-rose-200 bg-white p-6 text-sm text-rose-700">
          <p className="font-semibold">{error}</p>
          <Button variant="outline" className="mt-3 text-xs" onClick={refresh}>
            Try again
          </Button>
        </div>
      )}

      {/* ── 5. Loading Skeletons ───────────────────────────────────── */}
      {loading && (
        <div
          aria-label="Loading plans"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-80 animate-pulse rounded-2xl border border-slate-100 bg-white p-5 shadow-xs"
            >
              <div className="flex items-center gap-3">
                <div className="size-10 rounded-xl bg-slate-100" />
                <div className="space-y-1.5 flex-1">
                  <div className="h-4 w-32 rounded bg-slate-100" />
                  <div className="h-3 w-16 rounded bg-slate-100" />
                </div>
              </div>
              <div className="mt-4 h-10 rounded bg-slate-100" />
              <div className="mt-4 h-16 rounded-xl bg-slate-100" />
              <div className="mt-4 h-12 rounded bg-slate-100" />
            </div>
          ))}
        </div>
      )}

      {/* ── 6. Empty State ────────────────────────────────────────── */}
      {!loading && !error && rows.length === 0 && (
        <div className="rounded-2xl border border-slate-200/90 bg-white p-12 text-center shadow-xs">
          <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 mb-3">
            <FontAwesomeIcon icon={faLayerGroup} className="size-6" />
          </div>
          <h3 className="text-sm font-bold text-slate-800">No subscription plans found</h3>
          <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
            {query || status !== 'all'
              ? 'No subscription plans match your search and filter criteria.'
              : 'Get started by creating your first tier subscription plan.'}
          </p>
          <Button
            type="button"
            onClick={() => openForm(null)}
            className="mt-4 h-8.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] px-4 text-xs font-semibold text-white shadow-xs"
          >
            <FontAwesomeIcon icon={faPlus} className="mr-1.5" />
            Create Subscription Plan
          </Button>
        </div>
      )}

      {/* ── 7. Grid Cards View ────────────────────────────────────── */}
      {!loading && !error && rows.length > 0 && viewMode === 'grid' && (
        <div className="grid min-w-0 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((plan) => {
            const features = featuresOf(plan);
            const isArchived = Boolean(plan.deletedAt);
            const isActive = plan.isActive && !isArchived;

            return (
              <article
                key={plan.id}
                className="group relative flex min-w-0 flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition-all duration-200 hover:border-emerald-300 hover:shadow-md"
              >
                <div>
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#16A34A] ring-1 ring-emerald-200/60 font-bold">
                        <FontAwesomeIcon icon={faLayerGroup} className="size-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <h3 className="text-base font-bold text-slate-900 truncate">
                            <TruncatedText text={plan.name} maxLines={1} />
                          </h3>
                        </div>
                        <span className="inline-block font-mono text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                          {plan.code}
                        </span>
                      </div>
                    </div>

                    {/* Status Pill Badge */}
                    <span
                      className={`shrink-0 inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold border ${
                        isArchived
                          ? 'bg-slate-100 text-slate-600 border-slate-200'
                          : isActive
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                          : 'bg-amber-50 text-amber-700 border-amber-200/80'
                      }`}
                    >
                      {isArchived ? 'Archived' : isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>

                  {/* Plan Description */}
                  <div className="mt-3 text-xs text-slate-500 min-h-8">
                    <TruncatedText
                      text={plan.description || 'No description provided.'}
                      maxLines={2}
                      fallback="No description provided."
                    />
                  </div>

                  {/* Quotas & Capacity Grid */}
                  <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-50/90 p-3 border border-slate-100">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                        Subscribers
                      </span>
                      <p className="mt-0.5 text-sm font-extrabold text-slate-800">
                        {plan.subscriberCount ?? 0}
                      </p>
                    </div>
                    {plan.userLimit != null && (
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                          Seat capacity
                        </span>
                        <p className="mt-0.5 text-sm font-extrabold text-slate-800">
                          {plan.userLimit}
                        </p>
                      </div>
                    )}
                    {plan.leadLimit != null && (
                      <div className="pt-2 border-t border-slate-200/60">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                          Lead limit
                        </span>
                        <p className="mt-0.5 text-xs font-bold text-slate-700">
                          {Number(plan.leadLimit).toLocaleString('en-IN')}
                        </p>
                      </div>
                    )}
                    {plan.storageLimitBytes != null && (
                      <div className="pt-2 border-t border-slate-200/60">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                          Storage
                        </span>
                        <p className="mt-0.5 text-xs font-bold text-slate-700">
                          {formatStorage(plan.storageLimitBytes)}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Included Features Section */}
                  <div className="mt-4">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block">
                      INCLUDED FEATURES
                    </span>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {features.slice(0, 4).map((feature, i) => (
                        <span
                          key={i}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-50/70 border border-emerald-200/60 px-2 py-1 text-[11px] font-medium text-emerald-900 max-w-full truncate"
                        >
                          <FontAwesomeIcon icon={faCheck} className="text-emerald-600 text-[10px]" />
                          <TruncatedText text={feature} maxLines={1} />
                        </span>
                      ))}

                      {features.length === 0 && (
                        <span className="text-xs text-slate-400 italic">No features configured</span>
                      )}
                    </div>

                    {features.length > 4 && (
                      <button
                        type="button"
                        onClick={() => view(plan)}
                        className="mt-2 inline-flex items-center text-xs font-bold text-[#16A34A] hover:text-[#15803D] hover:underline"
                      >
                        View all {features.length} features →
                      </button>
                    )}
                  </div>
                </div>

                {/* Pricing & Footer Actions */}
                <div className="mt-5 pt-4 border-t border-slate-100">
                  <div className="mb-4 space-y-1.5">
                    <div>
                      <span className="text-xl font-extrabold text-slate-900">
                        {money(plan.monthlyPrice)}
                      </span>
                      <span className="text-xs font-medium text-slate-500 ml-1">/ month</span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 text-[11px] text-slate-600">
                      <div className="rounded-lg bg-slate-50 px-2 py-1 border border-slate-100">
                        <span className="block text-[9px] font-semibold uppercase text-slate-400">3M</span>
                        <span className="font-semibold text-slate-700">
                          {plan.quarterlyPrice != null ? money(plan.quarterlyPrice) : '—'}
                        </span>
                      </div>
                      <div className="rounded-lg bg-slate-50 px-2 py-1 border border-slate-100">
                        <span className="block text-[9px] font-semibold uppercase text-slate-400">6M</span>
                        <span className="font-semibold text-slate-700">
                          {plan.halfYearlyPrice != null ? money(plan.halfYearlyPrice) : '—'}
                        </span>
                      </div>
                      <div className="rounded-lg bg-slate-50 px-2 py-1 border border-slate-100">
                        <span className="block text-[9px] font-semibold uppercase text-slate-400">12M</span>
                        <span className="font-semibold text-slate-700">
                          {money(plan.yearlyPrice)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {!isArchived && (
                    <div className="mb-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-2.5 space-y-1.5 text-[11px]">
                      <div className="flex items-center justify-between font-bold text-slate-600 uppercase tracking-wider text-[10px]">
                        <span>Visibility &amp; Default</span>
                        <span className={isActive ? 'text-emerald-700' : 'text-amber-700'}>
                          {isActive ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <label className="flex items-center gap-1.5 cursor-pointer text-slate-700">
                          <input
                            type="checkbox"
                            disabled={busy}
                            checked={plan.showOnCustomerApp !== false}
                            onChange={(e) =>
                              updateVisibility(plan, { showOnCustomerApp: e.target.checked })
                            }
                            className="h-3.5 w-3.5 rounded accent-emerald-600"
                          />
                          <span>Customer App</span>
                        </label>
                        <label className="flex items-center gap-1.5 cursor-pointer text-slate-700">
                          <input
                            type="checkbox"
                            disabled={busy}
                            checked={plan.showOnWebsite !== false}
                            onChange={(e) =>
                              updateVisibility(plan, { showOnWebsite: e.target.checked })
                            }
                            className="h-3.5 w-3.5 rounded accent-emerald-600"
                          />
                          <span>Website</span>
                        </label>
                        <label className="flex items-center gap-1.5 cursor-pointer text-slate-700">
                          <input
                            type="checkbox"
                            disabled={busy || !isActive || plan.showOnCustomerApp === false}
                            checked={Boolean(plan.isDefaultCustomerApp)}
                            onChange={(e) =>
                              updateVisibility(plan, { isDefaultCustomerApp: e.target.checked })
                            }
                            className="h-3.5 w-3.5 rounded accent-emerald-600"
                          />
                          <span>Default (App)</span>
                        </label>
                        <label className="flex items-center gap-1.5 cursor-pointer text-slate-700">
                          <input
                            type="checkbox"
                            disabled={busy || !isActive || plan.showOnWebsite === false}
                            checked={Boolean(plan.isDefaultWebsite)}
                            onChange={(e) =>
                              updateVisibility(plan, { isDefaultWebsite: e.target.checked })
                            }
                            className="h-3.5 w-3.5 rounded accent-emerald-600"
                          />
                          <span>Default (Web)</span>
                        </label>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => view(plan)}
                      className="flex-1 h-8 rounded-xl border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <FontAwesomeIcon icon={faEye} className="mr-1.5 size-3 text-slate-400" />
                      View Details
                    </Button>

                    {!isArchived && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openForm(plan)}
                          className="h-8 rounded-xl border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 px-3"
                        >
                          <FontAwesomeIcon icon={faPenToSquare} className="mr-1.5 size-3 text-slate-400" />
                          Edit
                        </Button>

                        <DropdownMenu>
                          <DropdownMenuTrigger
                            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white p-0 text-slate-600 hover:bg-slate-50 transition-colors"
                            aria-label="More options"
                          >
                            <FontAwesomeIcon icon={faEllipsisVertical} className="size-3.5" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-44 rounded-xl shadow-lg border-slate-200">
                            <DropdownMenuItem
                              onClick={() => toggle(plan)}
                              disabled={busy}
                              className="text-xs font-medium cursor-pointer"
                            >
                              <FontAwesomeIcon
                                icon={faPowerOff}
                                className={`mr-2 size-3.5 ${plan.isActive ? 'text-amber-500' : 'text-emerald-600'}`}
                              />
                              {plan.isActive ? 'Deactivate Plan' : 'Activate Plan'}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onClick={() => setDeleting(plan)}
                              disabled={busy}
                              className="text-xs font-medium text-rose-600 hover:text-rose-700 focus:text-rose-700 cursor-pointer"
                            >
                              <FontAwesomeIcon icon={faTrashCan} className="mr-2 size-3.5" />
                              Delete Plan
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* ── 8. Table View ─────────────────────────────────────────── */}
      {!loading && !error && rows.length > 0 && viewMode === 'table' && (
        <div className="rounded-2xl border border-slate-200/90 bg-white shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Plan Name & Code</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4">Monthly</th>
                  <th className="py-3 px-4">Quarterly</th>
                  <th className="py-3 px-4">Half-Yearly</th>
                  <th className="py-3 px-4">Yearly</th>
                  <th className="py-3 px-4">Quotas (Seats / Leads)</th>
                  <th className="py-3 px-4 text-center">Subscribers</th>
                  <th className="py-3 px-4">Visibility &amp; Default</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {rows.map((plan) => {
                  const isArchived = Boolean(plan.deletedAt);
                  const isActive = plan.isActive && !isArchived;

                  return (
                    <tr key={plan.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{plan.name}</div>
                        <span className="font-mono text-[10px] text-slate-500 uppercase">{plan.code}</span>
                      </td>
                      <td className="py-3 px-4 max-w-xs">
                        <TruncatedText
                          text={plan.description || '—'}
                          maxLines={1}
                          fallback="—"
                        />
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        {money(plan.monthlyPrice)}
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {plan.quarterlyPrice != null ? money(plan.quarterlyPrice) : '—'}
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {plan.halfYearlyPrice != null ? money(plan.halfYearlyPrice) : '—'}
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {money(plan.yearlyPrice)}
                      </td>
                      <td className="py-3 px-4">
                        {[
                          plan.userLimit != null ? `${plan.userLimit} seats` : null,
                          plan.leadLimit != null ? `${Number(plan.leadLimit).toLocaleString()} leads` : null,
                        ].filter(Boolean).length > 0 ? (
                          <span className="text-slate-700 font-medium">
                            {[
                              plan.userLimit != null ? `${plan.userLimit} seats` : null,
                              plan.leadLimit != null ? `${Number(plan.leadLimit).toLocaleString()} leads` : null,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center font-bold text-slate-800">
                        {plan.subscriberCount ?? 0}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-col gap-1 text-[11px]">
                          <label className="inline-flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              disabled={busy || isArchived}
                              checked={plan.showOnCustomerApp !== false}
                              onChange={(e) =>
                                updateVisibility(plan, { showOnCustomerApp: e.target.checked })
                              }
                              className="h-3.5 w-3.5 rounded accent-emerald-600"
                            />
                            <span>App</span>
                            {plan.isDefaultCustomerApp && (
                              <span className="rounded bg-emerald-100 px-1 text-[9px] font-bold text-emerald-800">
                                DEFAULT
                              </span>
                            )}
                          </label>
                          <label className="inline-flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              disabled={busy || isArchived}
                              checked={plan.showOnWebsite !== false}
                              onChange={(e) =>
                                updateVisibility(plan, { showOnWebsite: e.target.checked })
                              }
                              className="h-3.5 w-3.5 rounded accent-emerald-600"
                            />
                            <span>Web</span>
                            {plan.isDefaultWebsite && (
                              <span className="rounded bg-sky-100 px-1 text-[9px] font-bold text-sky-800">
                                DEFAULT
                              </span>
                            )}
                          </label>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold border ${
                            isArchived
                              ? 'bg-slate-100 text-slate-600 border-slate-200'
                              : isActive
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                              : 'bg-amber-50 text-amber-700 border-amber-200/80'
                          }`}
                        >
                          {isArchived ? 'Archived' : isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => view(plan)}
                            className="h-7 w-7 p-0 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100"
                            title="View Details"
                          >
                            <FontAwesomeIcon icon={faEye} className="size-3.5" />
                          </Button>
                          {!isArchived && (
                            <>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => openForm(plan)}
                                className="h-7 w-7 p-0 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100"
                                title="Edit Plan"
                              >
                                <FontAwesomeIcon icon={faPenToSquare} className="size-3.5" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setDeleting(plan)}
                                className="h-7 w-7 p-0 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                                title="Delete Plan"
                              >
                                <FontAwesomeIcon icon={faTrashCan} className="size-3.5" />
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── 9. Pagination Footer ──────────────────────────────────── */}
      {!error && !loading && rows.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 pt-2">
          <span>
            Showing <strong className="text-slate-700">{rows.length}</strong> of{' '}
            <strong className="text-slate-700">{meta.total ?? rows.length}</strong> plans · Page{' '}
            <strong className="text-slate-700">{page}</strong> of{' '}
            <strong className="text-slate-700">{pages}</strong>
          </span>
          <div className="flex items-center gap-2">
            <label htmlFor="plan-limit" className="font-medium text-slate-600">
              Rows per page:
            </label>
            <select
              id="plan-limit"
              className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setPage(1);
              }}
            >
              {[12, 24, 48, 100].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
            <Button
              size="sm"
              variant="outline"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="h-8 rounded-lg border-slate-200 text-xs px-3 font-semibold"
            >
              Previous
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={page >= pages}
              onClick={() => setPage((p) => p + 1)}
              className="h-8 rounded-lg border-slate-200 text-xs px-3 font-semibold"
            >
              Next
            </Button>
          </div>
        </div>
      )}

      {/* ── 10. Add / Edit Subscription Plan Drawer ───────────────── */}
      <FormDrawer
        open={!!form}
        onOpenChange={(open) => {
          if (!open && !busy) setForm(null);
        }}
        title={editing ? 'Edit Subscription Plan' : 'Add Subscription Plan'}
        description="Configure tier quotas, billing cycle pricing, and feature permissions."
        onSubmit={save}
        loading={busy}
        size="md"
      >
        {form && (
          <div className="space-y-6">
            {/* Section 1: Basic Information */}
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-100 pb-1">
                <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                  Basic Information
                </h4>
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                    form.isDefaultCustomerApp || form.isDefaultWebsite
                      ? 'bg-slate-100 text-slate-700 border border-slate-200'
                      : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  }`}
                >
                  {form.isDefaultCustomerApp || form.isDefaultWebsite
                    ? 'Default Plan'
                    : 'Customized Plan'}
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">
                    Plan Name <span className="text-rose-500">*</span>
                  </Label>
                  <Input
                    required
                    value={form.name}
                    onChange={(e) => updateField('name', e.target.value)}
                    placeholder="e.g. Enterprise Plus"
                    className="h-9 text-xs border-slate-200 focus-visible:ring-emerald-500"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">
                    Plan Code{' '}
                    {editing ? (
                      <span className="text-rose-500">*</span>
                    ) : (
                      <span className="text-[10px] font-normal text-slate-400">(Optional — auto-generated)</span>
                    )}
                  </Label>
                  <Input
                    required={Boolean(editing)}
                    value={form.code}
                    onChange={(e) => updateField('code', e.target.value.toUpperCase())}
                    placeholder={editing ? 'e.g. ENT-001' : 'Auto-generated if left blank'}
                    className="h-9 text-xs font-mono uppercase border-slate-200 focus-visible:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-700">Description</Label>
                <Textarea
                  value={form.description}
                  onChange={(e) => updateField('description', e.target.value)}
                  placeholder="Short summary of this subscription tier..."
                  rows={2}
                  className="text-xs border-slate-200 focus-visible:ring-emerald-500"
                />
              </div>
            </section>

            {/* Section 2: Billing Configuration */}
            <section className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-800 border-b border-emerald-100 pb-1">
                Billing Configuration (INR ₹)
              </h4>
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-700">
                  Monthly Price (₹) <span className="text-rose-500">*</span>
                </Label>
                <Input
                  required
                  type="number"
                  min="0"
                  step="any"
                  value={form.monthlyPrice}
                  onChange={(e) => updateField('monthlyPrice', e.target.value)}
                  placeholder="9999"
                  className="h-9 text-xs border-slate-200 focus-visible:ring-emerald-500"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  {
                    label: '3 Months (Quarterly)',
                    months: 3,
                    priceKey: 'quarterlyPrice',
                    modeKey: 'quarterlyMode',
                    discKey: 'quarterlyDiscountPct',
                    required: false,
                  },
                  {
                    label: '6 Months (Half-Yearly)',
                    months: 6,
                    priceKey: 'halfYearlyPrice',
                    modeKey: 'halfYearlyMode',
                    discKey: 'halfYearlyDiscountPct',
                    required: false,
                  },
                  {
                    label: '12 Months (Yearly)',
                    months: 12,
                    priceKey: 'yearlyPrice',
                    modeKey: 'yearlyMode',
                    discKey: 'yearlyDiscountPct',
                    required: true,
                  },
                ].map((dur) => {
                  const isAuto = form[dur.modeKey] === 'AUTO';
                  const mNum = Number(form.monthlyPrice);
                  const hasMonthly = form.monthlyPrice !== '' && Number.isFinite(mNum) && mNum >= 0;
                  const baseAmt = hasMonthly ? round2(mNum * dur.months) : 0;
                  const discPct = Math.min(100, Math.max(0, Number(form[dur.discKey] || 0)));
                  const finalNum = Number(form[dur.priceKey] || 0);
                  return (
                    <div
                      key={dur.priceKey}
                      className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-bold text-slate-800">
                          {dur.label}
                          {dur.required && <span className="text-rose-500 ml-0.5">*</span>}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateField(dur.modeKey, isAuto ? 'MANUAL' : 'AUTO')
                          }
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold transition ${
                            isAuto
                              ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                              : 'bg-amber-100 text-amber-800 hover:bg-amber-200'
                          }`}
                          title={isAuto ? 'Switch to manual price override' : 'Return to automatic calculation'}
                        >
                          {isAuto ? 'Auto' : 'Manual'}
                        </button>
                      </div>

                      {isAuto ? (
                        <>
                          <div className="flex items-center justify-between text-[11px] text-slate-500">
                            <span>Base ({dur.months}×):</span>
                            <span className="font-semibold text-slate-700 tabular-nums">
                              {hasMonthly ? money(baseAmt) : '—'}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Label className="text-[10px] font-semibold text-slate-500 shrink-0">
                              Discount %
                            </Label>
                            <Input
                              type="number"
                              min="0"
                              max="100"
                              step="0.5"
                              value={form[dur.discKey] ?? '0'}
                              onChange={(e) => updateField(dur.discKey, e.target.value)}
                              className="h-7 text-xs bg-white border-slate-200"
                            />
                          </div>
                          <div className="flex items-center justify-between border-t border-slate-200 pt-1.5 text-xs">
                            <span className="font-semibold text-slate-600">Final:</span>
                            <span className="font-extrabold text-emerald-800 tabular-nums">
                              {form[dur.priceKey] !== '' ? money(finalNum) : '—'}
                            </span>
                          </div>
                          {discPct > 0 && hasMonthly && (
                            <p className="text-[10px] text-emerald-700">
                              Saves {money(round2(baseAmt - finalNum))} ({discPct}% off)
                            </p>
                          )}
                        </>
                      ) : (
                        <>
                          <Input
                            required={dur.required}
                            type="number"
                            min="0"
                            step="any"
                            value={form[dur.priceKey] ?? ''}
                            onChange={(e) => updateField(dur.priceKey, e.target.value)}
                            placeholder="Custom price"
                            className="h-8 text-xs bg-white border-amber-300 focus-visible:ring-emerald-500"
                          />
                          <p className="text-[10px] text-amber-700">
                            Manual override • Auto base: {hasMonthly ? money(baseAmt) : '—'}
                          </p>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Section 3: Platform Visibility & Default Plan */}
            <section className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-800 border-b border-emerald-100 pb-1">
                Visibility &amp; Default Plan
              </h4>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.showOnCustomerApp !== false}
                    onChange={(e) => updateField('showOnCustomerApp', e.target.checked)}
                    className="h-4 w-4 rounded accent-emerald-600"
                  />
                  <span className="font-medium text-slate-800">Show on Customer App</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.showOnWebsite !== false}
                    onChange={(e) => updateField('showOnWebsite', e.target.checked)}
                    className="h-4 w-4 rounded accent-emerald-600"
                  />
                  <span className="font-medium text-slate-800">Show on Website</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={form.isActive === false || form.showOnCustomerApp === false}
                    checked={Boolean(form.isDefaultCustomerApp)}
                    onChange={(e) => updateField('isDefaultCustomerApp', e.target.checked)}
                    className="h-4 w-4 rounded accent-emerald-600"
                  />
                  <span className="font-medium text-slate-800">Set as Default (Customer App)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={form.isActive === false || form.showOnWebsite === false}
                    checked={Boolean(form.isDefaultWebsite)}
                    onChange={(e) => updateField('isDefaultWebsite', e.target.checked)}
                    className="h-4 w-4 rounded accent-emerald-600"
                  />
                  <span className="font-medium text-slate-800">Set as Default (Website)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={form.isActive !== false}
                    onChange={(e) => updateField('isActive', e.target.checked)}
                    className="h-4 w-4 rounded accent-emerald-600"
                  />
                  <span className="font-medium text-slate-800">Plan Active (Enable for purchase)</span>
                </label>
              </div>
            </section>

            {/* Section 5: Included Features */}
            <section className="space-y-2">
              <div className="flex items-center justify-between border-b border-emerald-100 pb-1">
                <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                  Included Features
                </h4>
                <span className="text-[10px] text-slate-400">One feature per line</span>
              </div>
              <Textarea
                rows={5}
                value={form.features}
                onChange={(e) => updateField('features', e.target.value)}
                placeholder={'4 Reels\n3 Creative Posts\n1 Influencer Promotion\n3 Stories\nPriority 24/7 Support'}
                className="text-xs border-slate-200 focus-visible:ring-emerald-500 leading-relaxed font-mono"
              />
            </section>
          </div>
        )}
      </FormDrawer>

      {/* ── 11. View Details Modal ────────────────────────────────── */}
      <Dialog open={!!detail} onOpenChange={(open) => !open && setDetail(null)}>
        <DialogContent className="max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
              <div className="flex size-8 items-center justify-center rounded-lg bg-emerald-50 text-[#16A34A] ring-1 ring-emerald-200">
                <FontAwesomeIcon icon={faLayerGroup} className="size-4" />
              </div>
              <span>{detail?.name}</span>
              <span className="font-mono text-xs text-slate-500 font-normal">({detail?.code})</span>
            </DialogTitle>
          </DialogHeader>

          {detailLoading ? (
            <div className="py-8 text-center text-xs text-slate-500">Loading plan details…</div>
          ) : detail ? (
            <div className="space-y-4 pt-2">
              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    Status
                  </span>
                  <span
                    className={`inline-block mt-0.5 rounded-full px-2 py-0.5 text-xs font-semibold ${
                      detail.deletedAt
                        ? 'bg-slate-200 text-slate-700'
                        : detail.isActive
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {detail.deletedAt ? 'Archived' : detail.isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    Active Subscribers
                  </span>
                  <span className="text-sm font-extrabold text-slate-900 mt-0.5 block">
                    {detail.subscriberCount ?? 0}
                  </span>
                </div>
              </div>

              {detail.description && (
                <p className="text-xs text-slate-600 bg-slate-50/60 p-3 rounded-xl border border-slate-100 leading-relaxed">
                  {detail.description}
                </p>
              )}

              {/* Metrics Grid */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 rounded-xl border border-slate-100 bg-slate-50">
                  <span className="text-[10px] text-slate-400 block font-semibold">Monthly Price (1M)</span>
                  <span className="font-extrabold text-slate-900 text-sm mt-0.5 block">
                    {money(detail.monthlyPrice)}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl border border-slate-100 bg-slate-50">
                  <span className="text-[10px] text-slate-400 block font-semibold">Quarterly Price (3M)</span>
                  <span className="font-extrabold text-slate-900 text-sm mt-0.5 block">
                    {detail.quarterlyPrice != null ? money(detail.quarterlyPrice) : '—'}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl border border-slate-100 bg-slate-50">
                  <span className="text-[10px] text-slate-400 block font-semibold">Half-Yearly Price (6M)</span>
                  <span className="font-extrabold text-slate-900 text-sm mt-0.5 block">
                    {detail.halfYearlyPrice != null ? money(detail.halfYearlyPrice) : '—'}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl border border-slate-100 bg-slate-50">
                  <span className="text-[10px] text-slate-400 block font-semibold">Yearly Price (12M)</span>
                  <span className="font-extrabold text-slate-900 text-sm mt-0.5 block">
                    {money(detail.yearlyPrice)}
                  </span>
                </div>
                {detail.userLimit != null && (
                  <div className="p-2.5 rounded-xl border border-slate-100 bg-slate-50">
                    <span className="text-[10px] text-slate-400 block font-semibold">Seat Capacity</span>
                    <span className="font-bold text-slate-800 text-xs mt-0.5 block">
                      {detail.userLimit} Seats
                    </span>
                  </div>
                )}
                {detail.leadLimit != null && (
                  <div className="p-2.5 rounded-xl border border-slate-100 bg-slate-50">
                    <span className="text-[10px] text-slate-400 block font-semibold">Lead Limit</span>
                    <span className="font-bold text-slate-800 text-xs mt-0.5 block">
                      {Number(detail.leadLimit).toLocaleString()}
                    </span>
                  </div>
                )}
                {detail.storageLimitBytes != null && (
                  <div className="p-2.5 rounded-xl border border-slate-100 bg-slate-50">
                    <span className="text-[10px] text-slate-400 block font-semibold">Storage</span>
                    <span className="font-bold text-slate-800 text-xs mt-0.5 block">
                      {formatStorage(detail.storageLimitBytes)}
                    </span>
                  </div>
                )}
                <div className="p-2.5 rounded-xl border border-slate-100 bg-slate-50">
                  <span className="text-[10px] text-slate-400 block font-semibold">Created On</span>
                  <span className="font-medium text-slate-700 text-xs mt-0.5 block">
                    {dateStr(detail.createdAt)}
                  </span>
                </div>
              </div>

              {/* Included Features */}
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-2">
                  All Included Features ({featuresOf(detail).length})
                </span>
                <ul className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {featuresOf(detail).map((feature, i) => (
                    <li
                      key={i}
                      className="flex items-center gap-2 rounded-lg bg-emerald-50/60 border border-emerald-100 px-2.5 py-1.5 text-xs font-medium text-emerald-900"
                    >
                      <FontAwesomeIcon icon={faCheck} className="text-emerald-600 size-3" />
                      <span>{feature}</span>
                    </li>
                  ))}
                  {!featuresOf(detail).length && (
                    <li className="text-xs text-slate-400 italic">No features configured</li>
                  )}
                </ul>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* ── 12. Delete Confirmation Dialog ────────────────────────── */}
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(open) => {
          if (!open && !busy) setDeleting(null);
        }}
        title={`Archive Subscription Plan "${deleting?.name || ''}"?`}
        description="The plan will be archived. Plans with active subscribers cannot be removed until all subscribers migrate to another plan."
        confirmLabel="Archive Plan"
        variant="destructive"
        loading={busy}
        closeOnConfirm={false}
        onConfirm={remove}
      />
    </div>
  );
}

export default SubscriptionPlans;
