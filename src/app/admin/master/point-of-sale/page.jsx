'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Download,
  Eye,
  FileText,
  IndianRupee,
  Mail,
  MessageSquare,
  MoreVertical,
  Package,
  Phone,
  Plus,
  RotateCcw,
  Search,
  Send,
  ShoppingCart,
  Trash2,
  User,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { Label } from '@/components/common/Label';
import { PageTitleCard } from '@/components/common/PageTitleCard';
import { FormDrawer } from '@/components/common/drawers/FormDrawer';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { toast } from '@/hooks/use-toast';
import { crmError } from '@/modules/crm/crm-api';
import {
  createPosProposal,
  deletePosProposal,
  downloadPosProposalPdf,
  duplicatePosProposal,
  fetchPosEligibleLeads,
  fetchPosPlans,
  getPosProposalSummary,
  listPosProposals,
  sendPosProposal,
} from '@/modules/pos/pos-api';

const PLAN_TYPES = [
  { value: 'MONTHLY', label: 'Monthly', months: 1, priceKey: 'monthlyPrice' },
  { value: 'QUARTERLY', label: 'Quarterly', months: 3, priceKey: 'quarterlyPrice' },
  { value: 'HALF_YEARLY', label: 'Half-Yearly', months: 6, priceKey: 'halfYearlyPrice' },
  { value: 'YEARLY', label: 'Yearly', months: 12, priceKey: 'yearlyPrice' },
];

function billingCycleMeta(value) {
  return PLAN_TYPES.find((t) => t.value === String(value || '').toUpperCase()) || null;
}

function billingCycleText(value) {
  const meta = billingCycleMeta(value);
  if (!meta) return value || '—';
  return `${meta.label} – ${meta.months} ${meta.months === 1 ? 'Month' : 'Months'}`;
}

const STATUS_BADGE = {
  DRAFT: 'border-slate-200 bg-slate-100 text-slate-700',
  PENDING: 'border-amber-200 bg-amber-50 text-amber-700',
  SENT: 'border-emerald-200 bg-emerald-50 text-[#15803D]',
  ACCEPTED: 'border-emerald-300 bg-emerald-100 text-emerald-800',
  REJECTED: 'border-rose-200 bg-rose-50 text-rose-700',
  EXPIRED: 'border-orange-200 bg-orange-50 text-orange-700',
  CANCELLED: 'border-slate-200 bg-slate-100 text-slate-500',
};

function round2(v) {
  return Math.round((Number(v || 0) + Number.EPSILON) * 100) / 100;
}

function formatInr(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(amount || 0));
}

function formatDate(v) {
  if (!v) return '—';
  const d = new Date(v);
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatDateTime(v) {
  if (!v) return '—';
  const d = new Date(v);
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function addMonthsIso(startIso, months) {
  if (!startIso) return '';
  const d = new Date(startIso);
  if (Number.isNaN(d.getTime())) return '';
  d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
}

// Saved plan price for a billing cycle, or null when that cycle is not configured.
// Never derives one cycle's price from another.
function priceForPlanType(plan, planType) {
  const meta = billingCycleMeta(planType);
  if (!plan || !meta) return null;
  const raw = plan[meta.priceKey];
  if (raw === null || raw === undefined || raw === '') return null;
  const num = Number(raw);
  return Number.isFinite(num) && num >= 0 ? round2(num) : null;
}

function firstAvailablePlanType(plan, preferred = 'MONTHLY') {
  if (priceForPlanType(plan, preferred) !== null) return preferred;
  const found = PLAN_TYPES.find((t) => priceForPlanType(plan, t.value) !== null);
  return found ? found.value : preferred;
}

function createEmptyRow() {
  return {
    key: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    planId: '',
    planName: '',
    planType: 'MONTHLY',
    quantity: 1,
    unitPrice: 0,
  };
}

function ProposalStatusBadge({ status }) {
  const upper = String(status || 'DRAFT').toUpperCase();
  const cls = STATUS_BADGE[upper] || STATUS_BADGE.DRAFT;
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${cls}`}>
      {upper}
    </span>
  );
}

export default function PointOfSalePage() {
  // Summary Cards State
  const [summary, setSummary] = React.useState({
    total: 0,
    sent: 0,
    pending: 0,
    accepted: 0,
    rejected: 0,
  });
  const [summaryLoading, setSummaryLoading] = React.useState(true);

  // Proposals List State
  const [proposals, setProposals] = React.useState([]);
  const [proposalsLoading, setProposalsLoading] = React.useState(true);
  const [proposalsError, setProposalsError] = React.useState('');
  const [searchInput, setSearchInput] = React.useState('');
  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState('ALL');
  const [fromDate, setFromDate] = React.useState('');
  const [toDate, setToDate] = React.useState('');
  const [page, setPage] = React.useState(1);
  const [limit] = React.useState(15);
  const [totalPages, setTotalPages] = React.useState(1);
  const [total, setTotal] = React.useState(0);
  const [selectedIds, setSelectedIds] = React.useState([]);

  // Row Actions State
  const [downloadingId, setDownloadingId] = React.useState(null);
  const [sendTarget, setSendTarget] = React.useState(null);
  const [sendWhatsapp, setSendWhatsapp] = React.useState(true);
  const [sendEmail, setSendEmail] = React.useState(true);
  const [sending, setSending] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState(null);
  const [deleting, setDeleting] = React.useState(false);

  // Create New Proposal Drawer State
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [plans, setPlans] = React.useState([]);
  const [plansLoading, setPlansLoading] = React.useState(true);
  const [plansError, setPlansError] = React.useState('');
  const [packageOpen, setPackageOpen] = React.useState(false);

  const [leadQuery, setLeadQuery] = React.useState('');
  const [leads, setLeads] = React.useState([]);
  const [leadsLoading, setLeadsLoading] = React.useState(false);
  const [leadDropdownOpen, setLeadDropdownOpen] = React.useState(false);
  const [selectedLead, setSelectedLead] = React.useState(null);
  const leadBoxRef = React.useRef(null);

  const [customerName, setCustomerName] = React.useState('');
  const [customerPhone, setCustomerPhone] = React.useState('');
  const [customerEmail, setCustomerEmail] = React.useState('');
  const [posDate, setPosDate] = React.useState(todayIso);
  const [packageStartDate, setPackageStartDate] = React.useState(todayIso);
  const [packageEndDate, setPackageEndDate] = React.useState(() => addMonthsIso(todayIso(), 1));
  const [items, setItems] = React.useState([createEmptyRow()]);
  const [discountType, setDiscountType] = React.useState('PERCENTAGE');
  const [discountValue, setDiscountValue] = React.useState('0');
  const [notes, setNotes] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [idempotencyKey, setIdempotencyKey] = React.useState(
    () => `pos-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  );

  const loadSummary = React.useCallback(async () => {
    setSummaryLoading(true);
    try {
      const data = await getPosProposalSummary();
      if (data) {
        setSummary({
          total: Number(data.total ?? 0),
          sent: Number(data.sent ?? 0),
          pending: Number(data.pending ?? 0),
          accepted: Number(data.accepted ?? 0),
          rejected: Number(data.rejected ?? 0),
        });
      }
    } catch {
      // Keep previous counts on transient summary failure
    } finally {
      setSummaryLoading(false);
    }
  }, []);

  const loadProposalsList = React.useCallback(async () => {
    setProposalsLoading(true);
    setProposalsError('');
    try {
      const res = await listPosProposals({
        page,
        limit,
        search: search || undefined,
        status: statusFilter !== 'ALL' ? statusFilter : undefined,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      });
      const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      setProposals(list);
      setTotal(Number(res?.total ?? list.length));
      setTotalPages(Math.max(1, Number(res?.totalPages ?? 1)));
      setSelectedIds([]);
    } catch (err) {
      setProposalsError(crmError(err));
      setProposals([]);
    } finally {
      setProposalsLoading(false);
    }
  }, [page, limit, search, statusFilter, fromDate, toDate]);

  const refreshAll = React.useCallback(() => {
    loadSummary();
    loadProposalsList();
  }, [loadSummary, loadProposalsList]);

  React.useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  React.useEffect(() => {
    loadProposalsList();
  }, [loadProposalsList]);

  React.useEffect(() => {
    const t = setTimeout(() => {
      setPage(1);
      setSearch(searchInput.trim());
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const loadPlans = React.useCallback(() => {
    setPlansLoading(true);
    setPlansError('');
    return fetchPosPlans()
      .then((list) => setPlans(list))
      .catch((err) => setPlansError(crmError(err)))
      .finally(() => setPlansLoading(false));
  }, []);

  React.useEffect(() => {
    loadPlans();
  }, [loadPlans]);

  React.useEffect(() => {
    if (!drawerOpen) return;
    const timer = setTimeout(() => {
      setLeadsLoading(true);
      fetchPosEligibleLeads(leadQuery)
        .then((list) => setLeads(list))
        .catch(() => setLeads([]))
        .finally(() => setLeadsLoading(false));
    }, 250);
    return () => clearTimeout(timer);
  }, [leadQuery, drawerOpen]);

  React.useEffect(() => {
    const onDocClick = (e) => {
      if (leadBoxRef.current && !leadBoxRef.current.contains(e.target)) {
        setLeadDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  // Totals inside Create Drawer
  const subtotal = React.useMemo(
    () =>
      round2(
        items.reduce((sum, row) => sum + round2(Number(row.quantity || 0) * Number(row.unitPrice || 0)), 0),
      ),
    [items],
  );

  const numericDiscount = Math.max(0, Number(discountValue) || 0);
  const discountAmount = React.useMemo(() => {
    if (discountType === 'PERCENTAGE') {
      return round2((subtotal * Math.min(100, numericDiscount)) / 100);
    }
    return round2(Math.min(subtotal, numericDiscount));
  }, [subtotal, discountType, numericDiscount]);

  const netTotal = React.useMemo(
    () => round2(Math.max(0, subtotal - discountAmount)),
    [subtotal, discountAmount],
  );

  const discountError = React.useMemo(() => {
    if (numericDiscount < 0) return 'Discount cannot be negative.';
    if (discountType === 'PERCENTAGE' && numericDiscount > 100) {
      return 'Percentage discount must be between 0 and 100.';
    }
    if (discountType === 'FIXED' && numericDiscount > subtotal) {
      return 'Fixed discount cannot exceed subtotal.';
    }
    return '';
  }, [discountType, numericDiscount, subtotal]);

  const dateError = React.useMemo(() => {
    if (packageStartDate && packageEndDate && packageEndDate < packageStartDate) {
      return 'Package End Date cannot be earlier than Package Start Date.';
    }
    return '';
  }, [packageStartDate, packageEndDate]);

  const handleResetFilters = () => {
    setSearchInput('');
    setSearch('');
    setStatusFilter('ALL');
    setFromDate('');
    setToDate('');
    setPage(1);
  };

  const toggleSelectAll = (checked) => {
    setSelectedIds(checked ? proposals.map((p) => p.id) : []);
  };

  const toggleSelectOne = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleDownloadPdf = async (proposal) => {
    if (!proposal || downloadingId) return;
    setDownloadingId(proposal.id);
    try {
      await downloadPosProposalPdf(proposal.id, `Proposal-${proposal.proposalNumber}.pdf`);
      toast.success(`Downloaded Proposal-${proposal.proposalNumber}.pdf`);
    } catch (err) {
      toast.error(crmError(err));
    } finally {
      setDownloadingId(null);
    }
  };

  const openSendDialog = (proposal) => {
    setSendTarget(proposal);
    setSendWhatsapp(Boolean(proposal?.customerPhone));
    setSendEmail(Boolean(proposal?.customerEmail));
  };

  const handleConfirmSend = async () => {
    if (!sendTarget || sending) return;
    const channels = [
      ...(sendWhatsapp ? ['WHATSAPP'] : []),
      ...(sendEmail ? ['EMAIL'] : []),
    ];
    if (channels.length === 0) {
      toast.error('Please select at least one delivery channel (WhatsApp or Email).');
      return;
    }

    setSending(true);
    try {
      const attemptKey = `send-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const res = await sendPosProposal(sendTarget.id, {
        channels,
        attemptKey,
        resend: true,
      });
      setSendTarget(null);
      refreshAll();
      if (res?.whatsapp?.status === 'FAILED' || res?.email?.status === 'FAILED') {
        toast.error('One or more channels failed. Open View Details to retry failed channel.');
      } else {
        toast.success(`Proposal ${sendTarget.proposalNumber} sent successfully`);
      }
    } catch (err) {
      toast.error(crmError(err));
    } finally {
      setSending(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await deletePosProposal(deleteTarget.id);
      toast.success(`Proposal ${deleteTarget.proposalNumber} deleted`);
      setDeleteTarget(null);
      refreshAll();
    } catch (err) {
      toast.error(crmError(err));
    } finally {
      setDeleting(false);
    }
  };

  const handleDuplicate = async (proposal) => {
    try {
      const cloned = await duplicatePosProposal(proposal.id);
      toast.success(`Duplicated as ${cloned?.proposalNumber || 'new draft'}`);
      refreshAll();
    } catch (err) {
      toast.error(crmError(err));
    }
  };

  // Create Form Helpers
  const handleSelectLead = (lead) => {
    setSelectedLead(lead);
    setCustomerName(lead.name || '');
    setCustomerPhone(lead.phone || '');
    setCustomerEmail(lead.email || '');
    setLeadQuery(lead.name || '');
    setLeadDropdownOpen(false);
  };

  const handleLoadPackage = (plan) => {
    const planType = firstAvailablePlanType(plan);
    const price = priceForPlanType(plan, planType);
    if (price === null) {
      toast.error(`"${plan.name}" has no billing cycle price configured.`);
      return;
    }
    const newRow = {
      key: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      planId: String(plan.id),
      planName: plan.name,
      planType,
      quantity: 1,
      unitPrice: price,
    };
    setItems((prev) => {
      const hasOnlyBlank = prev.length === 1 && !prev[0].planName.trim() && Number(prev[0].unitPrice) === 0;
      return hasOnlyBlank ? [newRow] : [...prev, newRow];
    });
    if (packageStartDate) {
      setPackageEndDate(addMonthsIso(packageStartDate, billingCycleMeta(planType)?.months || 1));
    }
    toast.success(`Added "${plan.name}" to POS items`);
  };

  const updateRow = (key, patch) => {
    // Keep the displayed package duration in step with the selected billing cycle
    if (patch.planType !== undefined && packageStartDate) {
      const meta = billingCycleMeta(patch.planType);
      if (meta) setPackageEndDate(addMonthsIso(packageStartDate, meta.months));
    }
    setItems((prev) =>
      prev.map((row) => {
        if (row.key !== key) return row;
        const next = { ...row, ...patch };
        if (patch.planId !== undefined) {
          if (!patch.planId) {
            next.planName = '';
            next.unitPrice = 0;
          } else {
            const found = plans.find((p) => String(p.id) === String(patch.planId));
            if (found) {
              next.planName = found.name;
              next.planType = firstAvailablePlanType(found, next.planType);
              next.unitPrice = priceForPlanType(found, next.planType);
            }
          }
        } else if (patch.planType !== undefined && next.planId) {
          const found = plans.find((p) => String(p.id) === String(next.planId));
          if (found) {
            next.unitPrice = priceForPlanType(found, patch.planType);
          }
        }
        return next;
      }),
    );
  };

  const removeRow = (key) => {
    setItems((prev) => (prev.length <= 1 ? [createEmptyRow()] : prev.filter((r) => r.key !== key)));
  };

  const resetForm = () => {
    setSelectedLead(null);
    setLeadQuery('');
    setCustomerName('');
    setCustomerPhone('');
    setCustomerEmail('');
    setPosDate(todayIso());
    setPackageStartDate(todayIso());
    setPackageEndDate(addMonthsIso(todayIso(), 1));
    setItems([createEmptyRow()]);
    setDiscountType('PERCENTAGE');
    setDiscountValue('0');
    setNotes('');
    setPackageOpen(false);
    setIdempotencyKey(`pos-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
  };

  const openCreateDrawer = () => {
    resetForm();
    setDrawerOpen(true);
  };

  const handleSubmit = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    if (submitting) return;

    if (!selectedLead?.id) {
      toast.error('Please search and select an eligible lead (DETAILS_SENT or later).');
      return;
    }
    if (!customerName.trim()) {
      toast.error('Customer Name is required.');
      return;
    }
    if (!posDate) {
      toast.error('POS Date is required.');
      return;
    }
    if (dateError) {
      toast.error(dateError);
      return;
    }
    if (discountError) {
      toast.error(discountError);
      return;
    }

    const validItems = items.filter((r) => r.planName.trim());
    if (validItems.length === 0) {
      toast.error('Please add at least one item row with a Plan Name.');
      return;
    }
    const unpricedRow = validItems.find((r) => r.planId && (r.unitPrice === null || r.unitPrice === undefined));
    if (unpricedRow) {
      toast.error(
        `${billingCycleMeta(unpricedRow.planType)?.label || 'Selected'} billing is not configured for "${unpricedRow.planName}". Choose another billing cycle.`,
      );
      return;
    }

    setSubmitting(true);
    try {
      const created = await createPosProposal({
        leadId: selectedLead.id,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim() || undefined,
        customerEmail: customerEmail.trim() || undefined,
        posDate,
        packageStartDate: packageStartDate || undefined,
        packageEndDate: packageEndDate || undefined,
        discountType,
        discountValue: numericDiscount,
        notes: notes.trim() || undefined,
        idempotencyKey,
        items: validItems.map((r) => ({
          planId: r.planId ? Number(r.planId) : null,
          planName: r.planName.trim(),
          planType: r.planType,
          quantity: Number(r.quantity),
          unitPrice: round2(r.unitPrice),
        })),
      });

      toast.success(`Proposal ${created?.proposalNumber || ''} created successfully`);
      setDrawerOpen(false);
      setPage(1);
      refreshAll();
    } catch (err) {
      toast.error(crmError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const summaryCards = [
    {
      label: 'Total Proposals',
      value: summary.total,
      icon: FileText,
      tone: 'border-emerald-200 bg-white text-slate-900',
      iconTone: 'bg-emerald-50 text-[#16A34A]',
      span: 'col-span-2 md:col-span-1',
    },
    {
      label: 'Sent',
      value: summary.sent,
      icon: Send,
      tone: 'border-emerald-200 bg-white text-[#15803D]',
      iconTone: 'bg-emerald-50 text-[#16A34A]',
      span: '',
    },
    {
      label: 'Pending',
      value: summary.pending,
      icon: Clock,
      tone: 'border-amber-200 bg-white text-amber-700',
      iconTone: 'bg-amber-50 text-amber-600',
      span: '',
    },
    {
      label: 'Accepted',
      value: summary.accepted,
      icon: CheckCircle2,
      tone: 'border-emerald-200 bg-white text-emerald-700',
      iconTone: 'bg-emerald-50 text-emerald-600',
      span: '',
    },
    {
      label: 'Rejected',
      value: summary.rejected,
      icon: XCircle,
      tone: 'border-rose-200 bg-white text-rose-700',
      iconTone: 'bg-rose-50 text-rose-600',
      span: '',
    },
  ];

  return (
    <div className="space-y-5">
      {/* 1. Header / Hero Section */}
      <PageTitleCard
        moduleName="MASTER MANAGEMENT"
        title="Point of Sale"
        description="Create, manage and share commercial proposals for your leads."
        icon={ShoppingCart}
        badge="POS"
        actions={
          <Button
            type="button"
            onClick={openCreateDrawer}
            className="h-10 w-full rounded-xl bg-[#16A34A] px-4 text-sm font-bold text-white shadow-xs hover:bg-[#15803D] sm:w-auto"
          >
            <Plus className="mr-2 size-4" />
            Create New Proposal
          </Button>
        }
      />

      {/* 2. Five Dashboard Summary Cards */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className={`rounded-2xl border p-4 shadow-xs transition ${card.tone} ${card.span}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500">{card.label}</span>
                <div className={`flex size-8 items-center justify-center rounded-xl ${card.iconTone}`}>
                  <Icon className="size-4" />
                </div>
              </div>
              {summaryLoading ? (
                <div className="mt-2 h-7 w-14 animate-pulse rounded-lg bg-slate-100" />
              ) : (
                <div className="mt-2 text-2xl font-extrabold">{card.value}</div>
              )}
            </div>
          );
        })}
      </div>

      {/* 4. Search & Filters */}
      <div className="rounded-2xl border border-[#E2E8E5] bg-white p-4 shadow-xs">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
          <div className="md:col-span-5">
            <Label className="mb-1 block text-xs font-semibold text-slate-600">Search</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by Proposal No., Customer, Mobile or Email..."
                className="h-10 rounded-xl border-slate-200 pl-9"
              />
            </div>
          </div>

          <div className="md:col-span-2">
            <Label className="mb-1 block text-xs font-semibold text-slate-600">Status</Label>
            <select
              value={statusFilter}
              onChange={(e) => {
                setPage(1);
                setStatusFilter(e.target.value);
              }}
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800"
            >
              <option value="ALL">All Status</option>
              <option value="DRAFT">Draft</option>
              <option value="PENDING">Pending</option>
              <option value="SENT">Sent</option>
              <option value="ACCEPTED">Accepted</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <Label className="mb-1 block text-xs font-semibold text-slate-600">Date From</Label>
            <Input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setPage(1);
                setFromDate(e.target.value);
              }}
              className="h-10 rounded-xl border-slate-200"
            />
          </div>

          <div className="md:col-span-2">
            <Label className="mb-1 block text-xs font-semibold text-slate-600">Date To</Label>
            <Input
              type="date"
              value={toDate}
              onChange={(e) => {
                setPage(1);
                setToDate(e.target.value);
              }}
              className="h-10 rounded-xl border-slate-200"
            />
          </div>

          <div className="md:col-span-1">
            <Button
              type="button"
              variant="outline"
              onClick={handleResetFilters}
              className="h-10 w-full rounded-xl border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw className="mr-1 size-3.5 md:mr-0 lg:mr-1" />
              <span className="md:hidden lg:inline">Reset</span>
            </Button>
          </div>
        </div>
      </div>

      {/* 3. Proposal History Table & Mobile Cards */}
      <div className="overflow-hidden rounded-2xl border border-[#E2E8E5] bg-white shadow-xs">
        {proposalsError ? (
          <div className="p-10 text-center">
            <AlertTriangle className="mx-auto size-8 text-rose-500" />
            <p className="mt-2 text-sm font-semibold text-rose-600">{proposalsError}</p>
            <Button
              type="button"
              onClick={loadProposalsList}
              className="mt-3 rounded-xl bg-[#16A34A] text-white hover:bg-[#15803D]"
            >
              Retry
            </Button>
          </div>
        ) : proposalsLoading ? (
          <div className="space-y-3 p-6">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-12 animate-pulse rounded-xl bg-slate-100" />
            ))}
          </div>
        ) : proposals.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-12 text-center">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-emerald-50 text-[#16A34A]">
              <ShoppingCart className="size-7" />
            </div>
            <h2 className="mt-4 text-base font-bold text-slate-900">No proposals found</h2>
            <p className="mt-1 max-w-md text-sm text-slate-500">
              Create a new POS proposal or adjust your search and date filters.
            </p>
            <Button
              type="button"
              onClick={openCreateDrawer}
              className="mt-4 h-10 rounded-xl bg-[#16A34A] px-5 text-sm font-bold text-white hover:bg-[#15803D]"
            >
              <Plus className="mr-2 size-4" />
              Create New Proposal
            </Button>
          </div>
        ) : (
          <>
            {/* Desktop / Tablet Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[1050px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-emerald-50/60 text-xs font-bold uppercase text-slate-600">
                    <th className="w-10 px-3 py-3.5 text-center">
                      <input
                        type="checkbox"
                        checked={proposals.length > 0 && selectedIds.length === proposals.length}
                        onChange={(e) => toggleSelectAll(e.target.checked)}
                        className="size-4 accent-[#16A34A]"
                      />
                    </th>
                    <th className="w-14 px-3 py-3.5">Sr.</th>
                    <th className="px-3 py-3.5">Proposal No.</th>
                    <th className="px-3 py-3.5">Customer / Lead</th>
                    <th className="px-3 py-3.5">Package / Items</th>
                    <th className="px-3 py-3.5 text-right">Amount</th>
                    <th className="px-3 py-3.5">Status</th>
                    <th className="px-3 py-3.5">Created On</th>
                    <th className="px-3 py-3.5">Sent On</th>
                    <th className="px-3 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {proposals.map((p, idx) => {
                    const firstPlan = p.items?.[0]?.planName || 'Custom';
                    const firstCycle = p.items?.[0]?.planType ? billingCycleText(p.items[0].planType) : null;
                    const itemCount = p.items?.length || 0;
                    const srNo = (page - 1) * limit + idx + 1;
                    return (
                      <tr key={p.id} className="hover:bg-emerald-50/30">
                        <td className="px-3 py-3.5 text-center">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(p.id)}
                            onChange={() => toggleSelectOne(p.id)}
                            className="size-4 accent-[#16A34A]"
                          />
                        </td>
                        <td className="px-3 py-3.5 text-xs font-semibold text-slate-500">{srNo}</td>
                        <td className="px-3 py-3.5 font-mono text-xs font-bold text-slate-900">
                          <Link href={`/admin/master/point-of-sale/${p.id}`} className="hover:text-[#16A34A] hover:underline">
                            {p.proposalNumber}
                          </Link>
                        </td>
                        <td className="px-3 py-3.5">
                          <div className="font-semibold text-slate-900">{p.customerName}</div>
                          <div className="text-xs text-slate-500">
                            {p.customerPhone || '—'} {p.customerEmail ? `• ${p.customerEmail}` : ''}
                          </div>
                        </td>
                        <td className="px-3 py-3.5 text-xs">
                          <div className="font-semibold text-slate-800">{firstPlan}</div>
                          {firstCycle ? <div className="text-slate-600">{firstCycle}</div> : null}
                          <div className="text-slate-500">
                            {itemCount} {itemCount === 1 ? 'item' : 'items'}
                          </div>
                        </td>
                        <td className="px-3 py-3.5 text-right font-bold text-[#15803D]">
                          {formatInr(p.netTotal)}
                        </td>
                        <td className="px-3 py-3.5">
                          <ProposalStatusBadge status={p.status} />
                        </td>
                        <td className="px-3 py-3.5 text-xs text-slate-600">
                          {formatDateTime(p.createdAt)}
                        </td>
                        <td className="px-3 py-3.5 text-xs text-slate-600">
                          {formatDateTime(p.sentOn)}
                        </td>
                        <td className="px-3 py-3.5 text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            <Link href={`/admin/master/point-of-sale/${p.id}`}>
                              <Button
                                type="button"
                                variant="outline"
                                title="View Proposal"
                                className="h-8 rounded-lg border-slate-200 px-2 text-xs"
                              >
                                <Eye className="size-3.5" />
                              </Button>
                            </Link>
                            <Button
                              type="button"
                              variant="outline"
                              title="Send Proposal"
                              onClick={() => openSendDialog(p)}
                              className="h-8 rounded-lg border-emerald-200 bg-emerald-50 px-2 text-xs text-[#15803D] hover:bg-emerald-100"
                            >
                              <Send className="size-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              title="Download PDF"
                              disabled={downloadingId === p.id}
                              onClick={() => handleDownloadPdf(p)}
                              className="h-8 rounded-lg border-slate-200 px-2 text-xs"
                            >
                              <Download className="size-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              title="Delete Proposal"
                              onClick={() => setDeleteTarget(p)}
                              className="h-8 rounded-lg border-rose-200 bg-rose-50 px-2 text-xs text-rose-600 hover:bg-rose-100"
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  type="button"
                                  variant="outline"
                                  className="h-8 rounded-lg border-slate-200 px-1.5"
                                >
                                  <MoreVertical className="size-3.5" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem asChild>
                                  <Link href={`/admin/master/point-of-sale/${p.id}`}>
                                    <Eye className="mr-2 size-3.5" /> View Delivery History
                                  </Link>
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleDuplicate(p)}>
                                  <Copy className="mr-2 size-3.5" /> Duplicate Proposal
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="divide-y divide-slate-100 md:hidden">
              {proposals.map((p) => {
                const firstPlan = p.items?.[0]?.planName || 'Custom';
                const firstCycle = p.items?.[0]?.planType ? billingCycleText(p.items[0].planType) : null;
                const itemCount = p.items?.length || 0;
                return (
                  <div key={p.id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-mono text-xs font-bold text-slate-900">
                          {p.proposalNumber}
                        </div>
                        <div className="truncate text-sm font-semibold text-slate-900">
                          {p.customerName}
                        </div>
                        {p.customerPhone ? (
                          <div className="text-xs text-slate-500">{p.customerPhone}</div>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <ProposalStatusBadge status={p.status} />
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              type="button"
                              variant="outline"
                              className="h-8 w-8 rounded-lg border-slate-200 p-0"
                            >
                              <MoreVertical className="size-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem asChild>
                              <Link href={`/admin/master/point-of-sale/${p.id}`}>
                                <Eye className="mr-2 size-3.5" /> View Details & Delivery
                              </Link>
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => openSendDialog(p)}>
                              <Send className="mr-2 size-3.5" /> Send Proposal
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleDownloadPdf(p)}>
                              <Download className="mr-2 size-3.5" /> Download PDF
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleDuplicate(p)}>
                              <Copy className="mr-2 size-3.5" /> Duplicate Proposal
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="text-rose-600"
                              onClick={() => setDeleteTarget(p)}
                            >
                              <Trash2 className="mr-2 size-3.5" /> Delete Proposal
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs">
                      <span className="text-slate-600">
                        {firstPlan}
                        {firstCycle ? ` · ${firstCycle}` : ''} ({itemCount} {itemCount === 1 ? 'item' : 'items'})
                      </span>
                      <span className="font-bold text-[#15803D]">{formatInr(p.netTotal)}</span>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>Created: {formatDate(p.createdAt)}</span>
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/admin/master/point-of-sale/${p.id}`}
                          className="font-semibold text-[#15803D]"
                        >
                          View
                        </Link>
                        <button
                          type="button"
                          onClick={() => openSendDialog(p)}
                          className="font-semibold text-[#16A34A]"
                        >
                          Send
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pagination */}
            {total > 0 ? (
              <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/50 px-4 py-3 sm:flex-row">
                <p className="text-xs text-slate-600">
                  Page <span className="font-semibold">{page}</span> of{' '}
                  <span className="font-semibold">{totalPages}</span> ({total} total)
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="h-8 rounded-lg px-3 text-xs font-semibold"
                  >
                    Previous
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="h-8 rounded-lg px-3 text-xs font-semibold"
                  >
                    Next
                  </Button>
                </div>
              </div>
            ) : null}
          </>
        )}
      </div>

      {/* Send Proposal Confirmation Dialog */}
      <Dialog open={Boolean(sendTarget)} onOpenChange={(open) => !sending && !open && setSendTarget(null)}>
        <DialogContent className="max-w-lg rounded-2xl border border-emerald-200 bg-white p-6">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#16A34A]">
              <Send className="size-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold text-slate-900">
                Send Proposal PDF
              </DialogTitle>
              <DialogDescription className="mt-1 text-xs text-slate-500">
                Review recipient details and select delivery channels for {sendTarget?.proposalNumber}.
              </DialogDescription>
            </div>
          </div>

          {sendTarget ? (
            <>
              <div className="mt-4 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Customer / Lead:</span>
                  <span className="font-semibold text-slate-900">{sendTarget.customerName}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">WhatsApp Mobile:</span>
                  <span className="font-semibold text-slate-900">{sendTarget.customerPhone || '—'}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Email Address:</span>
                  <span className="font-semibold text-slate-900 break-all">{sendTarget.customerEmail || '—'}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Net Total:</span>
                  <span className="font-bold text-[#15803D]">{formatInr(sendTarget.netTotal)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">PDF Attachment:</span>
                  <span className="font-mono font-semibold text-slate-800">
                    Proposal-{sendTarget.proposalNumber}.pdf
                  </span>
                </div>
              </div>

              <div className="mt-4 space-y-2">
                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 hover:bg-emerald-50/40">
                  <span className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                    <MessageSquare className="size-4 text-[#16A34A]" />
                    WhatsApp ({sendTarget.customerPhone || 'No number'})
                  </span>
                  <input
                    type="checkbox"
                    checked={sendWhatsapp}
                    onChange={(e) => setSendWhatsapp(e.target.checked)}
                    className="size-4 accent-[#16A34A]"
                  />
                </label>
                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 hover:bg-emerald-50/40">
                  <span className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                    <Mail className="size-4 text-[#16A34A]" />
                    Email ({sendTarget.customerEmail || 'No email'})
                  </span>
                  <input
                    type="checkbox"
                    checked={sendEmail}
                    onChange={(e) => setSendEmail(e.target.checked)}
                    className="size-4 accent-[#16A34A]"
                  />
                </label>
              </div>

              <div className="mt-5 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={sending}
                  onClick={() => setSendTarget(null)}
                  className="rounded-xl border-slate-200"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  disabled={sending || (!sendWhatsapp && !sendEmail)}
                  onClick={handleConfirmSend}
                  className="rounded-xl bg-[#16A34A] px-5 font-bold text-white hover:bg-[#15803D]"
                >
                  {sending ? 'Sending...' : 'Confirm & Send'}
                </Button>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !deleting && !open && setDeleteTarget(null)}>
        <DialogContent className="max-w-md rounded-2xl border border-rose-200 bg-white p-6">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <Trash2 className="size-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold text-slate-900">
                Delete Proposal?
              </DialogTitle>
              <DialogDescription className="mt-1 text-xs text-slate-600">
                Archive proposal <span className="font-mono font-bold text-slate-900">{deleteTarget?.proposalNumber}</span> for{' '}
                <span className="font-semibold text-slate-900">{deleteTarget?.customerName}</span>? Audit logs, customer records, and financial history will be preserved.
              </DialogDescription>
            </div>
          </div>

          <div className="mt-5 flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
              className="rounded-xl border-slate-200"
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={deleting}
              onClick={handleConfirmDelete}
              className="rounded-xl bg-rose-600 px-5 font-bold text-white hover:bg-rose-700"
            >
              {deleting ? 'Deleting...' : 'Confirm Delete'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Right-Side Create Proposal Drawer */}
      <FormDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        title="Create New Proposal"
        description="Select an eligible lead, load packages, and calculate proposal totals."
        size="xl"
        onSubmit={handleSubmit}
        submitLabel={submitting ? 'Creating Proposal...' : 'Create Proposal'}
        cancelLabel="Cancel"
        loading={submitting}
        disabled={submitting || Boolean(discountError) || Boolean(dateError)}
      >
        {/* B. Load from Package */}
        <div className="overflow-hidden rounded-xl border border-emerald-200 bg-emerald-50/40">
          <button
            type="button"
            onClick={() => setPackageOpen((o) => !o)}
            className="flex w-full items-center justify-between px-4 py-3 text-left transition hover:bg-emerald-50"
          >
            <div className="flex items-center gap-2.5">
              <Package className="size-4 text-[#16A34A]" />
              <span className="text-sm font-bold text-slate-800">Load from Package</span>
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-[#15803D]">
                {plans.length} Plans
              </span>
            </div>
            {packageOpen ? (
              <ChevronUp className="size-4 text-slate-500" />
            ) : (
              <ChevronDown className="size-4 text-slate-500" />
            )}
          </button>

          {packageOpen ? (
            <div className="border-t border-emerald-100 bg-white p-4">
              {plansLoading ? (
                <p className="text-sm text-slate-500">Loading active subscription plans...</p>
              ) : plansError ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                  <span>{plansError}</span>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={loadPlans}
                    className="h-7 rounded-lg border-rose-200 bg-white px-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    Retry
                  </Button>
                </div>
              ) : plans.length === 0 ? (
                <p className="text-sm text-slate-500">
                  No active subscription plans found. Create plans under Master → Subscription Plans.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {plans.map((plan) => (
                    <div
                      key={plan.id}
                      className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 transition hover:border-emerald-300 hover:bg-emerald-50/30"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-bold text-slate-900">{plan.name}</h3>
                          <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#15803D]">
                            {plan.code}
                          </span>
                        </div>
                        <div className="mt-2 space-y-1 text-xs text-slate-600">
                          {PLAN_TYPES.map((t) => {
                            const cyclePrice = priceForPlanType(plan, t.value);
                            return (
                              <div key={t.value}>
                                {t.label}:{' '}
                                {cyclePrice === null ? (
                                  <span className="text-slate-400">Not configured</span>
                                ) : (
                                  <span className="font-semibold text-slate-900">{formatInr(cyclePrice)}</span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                      <Button
                        type="button"
                        onClick={() => handleLoadPackage(plan)}
                        className="mt-3 h-8 w-full rounded-lg bg-[#16A34A] text-xs font-semibold text-white hover:bg-[#15803D]"
                      >
                        <Plus className="mr-1 size-3.5" />
                        Load Package
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : null}
        </div>

        {/* C & D. Customer Selection & Date Information */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/40 p-4">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
              <User className="size-4 text-[#16A34A]" />
              <span>Customer Selection (DETAILS_SENT+)</span>
            </div>

            <div ref={leadBoxRef} className="relative">
              <Label className="mb-1 block text-xs font-semibold text-slate-700">
                Search Lead / Customer <span className="text-rose-600">*</span>
              </Label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                <Input
                  value={leadQuery}
                  onFocus={() => setLeadDropdownOpen(true)}
                  onChange={(e) => {
                    setLeadQuery(e.target.value);
                    setLeadDropdownOpen(true);
                  }}
                  placeholder="Search by name, mobile, or email..."
                  className="h-9 rounded-xl border-slate-200 bg-white pl-9"
                />
              </div>

              {leadDropdownOpen ? (
                <div className="absolute z-30 mt-1.5 max-h-56 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg">
                  {leadsLoading ? (
                    <div className="p-3 text-xs text-slate-500">Searching eligible leads...</div>
                  ) : leads.length === 0 ? (
                    <div className="p-3 text-xs text-slate-500">
                      No eligible leads found at DETAILS_SENT stage or later.
                    </div>
                  ) : (
                    leads.map((lead) => (
                      <button
                        key={lead.id}
                        type="button"
                        onClick={() => handleSelectLead(lead)}
                        className="flex w-full flex-col gap-0.5 border-b border-slate-100 px-3.5 py-2 text-left transition last:border-b-0 hover:bg-emerald-50"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900">{lead.name}</span>
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-[#15803D]">
                            {lead.stageName || lead.stageKey}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-slate-500">
                          {lead.phone ? (
                            <span className="inline-flex items-center gap-1">
                              <Phone className="size-3" /> {lead.phone}
                            </span>
                          ) : null}
                          {lead.email ? (
                            <span className="inline-flex items-center gap-1">
                              <Mail className="size-3" /> {lead.email}
                            </span>
                          ) : null}
                          {lead.linkedCustomerId ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                              <CheckCircle2 className="size-3" /> Customer #{lead.linkedCustomerId}
                            </span>
                          ) : null}
                        </div>
                      </button>
                    ))
                  )}
                </div>
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label className="mb-1 block text-xs font-semibold text-slate-700">
                  Customer Name <span className="text-rose-600">*</span>
                </Label>
                <Input
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Customer Name"
                  className="h-9 rounded-xl border-slate-200 bg-white"
                />
              </div>
              <div>
                <Label className="mb-1 block text-xs font-semibold text-slate-700">Mobile Number</Label>
                <Input
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="Mobile Number"
                  className="h-9 rounded-xl border-slate-200 bg-white"
                />
              </div>
              <div>
                <Label className="mb-1 block text-xs font-semibold text-slate-700">Email (Optional)</Label>
                <Input
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="Email address"
                  className="h-9 rounded-xl border-slate-200 bg-white"
                />
              </div>
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/40 p-4">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
              <Calendar className="size-4 text-[#16A34A]" />
              <span>Date Information</span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label className="mb-1 block text-xs font-semibold text-slate-700">
                  POS Date <span className="text-rose-600">*</span>
                </Label>
                <Input
                  type="date"
                  value={posDate}
                  onChange={(e) => setPosDate(e.target.value)}
                  className="h-9 rounded-xl border-slate-200 bg-white"
                />
              </div>

              <div>
                <Label className="mb-1 block text-xs font-semibold text-slate-700">
                  Package Start Date
                </Label>
                <Input
                  type="date"
                  value={packageStartDate}
                  onChange={(e) => setPackageStartDate(e.target.value)}
                  className="h-9 rounded-xl border-slate-200 bg-white"
                />
              </div>

              <div>
                <Label className="mb-1 block text-xs font-semibold text-slate-700">
                  Package End Date
                </Label>
                <Input
                  type="date"
                  value={packageEndDate}
                  onChange={(e) => setPackageEndDate(e.target.value)}
                  className="h-9 rounded-xl border-slate-200 bg-white"
                />
              </div>
            </div>

            {dateError ? (
              <p className="text-xs font-semibold text-rose-600">{dateError}</p>
            ) : null}
          </div>
        </div>

        {/* E. Items Table */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
              <ShoppingCart className="size-4 text-[#16A34A]" />
              <span>Items</span>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() => setItems((prev) => [...prev, createEmptyRow()])}
              className="h-8 rounded-xl border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-[#15803D] hover:bg-emerald-100"
            >
              <Plus className="mr-1.5 size-3.5" />
              Add Row
            </Button>
          </div>

          <div className="hidden overflow-x-auto rounded-xl border border-slate-200 md:block">
            <table className="w-full min-w-[640px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-emerald-50/70 font-bold uppercase text-slate-600">
                  <th className="px-3 py-2.5">Plan Name</th>
                  <th className="w-20 px-2 py-2.5">Qty</th>
                  <th className="w-40 px-2 py-2.5">Billing Cycle</th>
                  <th className="w-28 px-2 py-2.5">Unit Price (₹)</th>
                  <th className="w-28 px-3 py-2.5 text-right">Total</th>
                  <th className="w-12 px-2 py-2.5 text-center">Del</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((row) => {
                  const rowTotal = round2(Number(row.quantity || 0) * Number(row.unitPrice || 0));
                  const rowPlan = row.planId ? plans.find((p) => String(p.id) === String(row.planId)) : null;
                  return (
                    <tr key={row.key} className="bg-white">
                      <td className="px-3 py-2">
                        <select
                          value={row.planId}
                          onChange={(e) => updateRow(row.key, { planId: e.target.value })}
                          className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-800"
                        >
                          <option value="">Select plan or custom</option>
                          {plans.map((p) => (
                            <option key={p.id} value={String(p.id)}>
                              {p.name} ({p.code})
                            </option>
                          ))}
                        </select>
                        {!row.planId ? (
                          <Input
                            value={row.planName}
                            onChange={(e) => updateRow(row.key, { planName: e.target.value })}
                            placeholder="Custom plan / service name"
                            className="mt-1 h-8 rounded-lg border-slate-200 text-xs"
                          />
                        ) : null}
                      </td>
                      <td className="px-2 py-2">
                        <Input
                          type="number"
                          min={1}
                          value={row.quantity}
                          onChange={(e) =>
                            updateRow(row.key, { quantity: Math.max(1, parseInt(e.target.value || '1', 10) || 1) })
                          }
                          className="h-8 rounded-lg border-slate-200 text-xs"
                        />
                      </td>
                      <td className="px-2 py-2">
                        <select
                          value={row.planType}
                          onChange={(e) => updateRow(row.key, { planType: e.target.value })}
                          className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-800"
                        >
                          {PLAN_TYPES.map((t) => {
                            const unavailable =
                              Boolean(row.planId) && priceForPlanType(rowPlan, t.value) === null;
                            return (
                              <option key={t.value} value={t.value} disabled={unavailable}>
                                {billingCycleText(t.value)}
                                {unavailable ? ' (not configured)' : ''}
                              </option>
                            );
                          })}
                        </select>
                      </td>
                      <td className="px-2 py-2">
                        <Input
                          type="number"
                          min={0}
                          step="0.01"
                          value={row.unitPrice ?? ''}
                          readOnly={Boolean(row.planId)}
                          title={row.planId ? 'Saved plan price for the selected billing cycle' : undefined}
                          onChange={(e) =>
                            updateRow(row.key, { unitPrice: Math.max(0, Number(e.target.value) || 0) })
                          }
                          className={`h-8 rounded-lg border-slate-200 text-xs ${row.planId ? 'bg-slate-50 text-slate-700' : ''}`}
                        />
                      </td>
                      <td className="px-3 py-2 text-right font-semibold text-slate-900">
                        {formatInr(rowTotal)}
                      </td>
                      <td className="px-2 py-2 text-center">
                        <button
                          type="button"
                          onClick={() => removeRow(row.key)}
                          className="inline-flex size-7 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50"
                          title="Remove row"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="space-y-3 md:hidden">
            {items.map((row, idx) => {
              const rowTotal = round2(Number(row.quantity || 0) * Number(row.unitPrice || 0));
              const rowPlan = row.planId ? plans.find((p) => String(p.id) === String(row.planId)) : null;
              return (
                <div key={row.key} className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/40 p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-600">Item #{idx + 1}</span>
                    <button
                      type="button"
                      onClick={() => removeRow(row.key)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600"
                    >
                      <Trash2 className="size-3.5" /> Remove
                    </button>
                  </div>
                  <div>
                    <Label className="mb-1 block text-xs font-semibold text-slate-600">Plan Name</Label>
                    <select
                      value={row.planId}
                      onChange={(e) => updateRow(row.key, { planId: e.target.value })}
                      className="h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
                    >
                      <option value="">Select plan or custom</option>
                      {plans.map((p) => (
                        <option key={p.id} value={String(p.id)}>
                          {p.name} ({p.code})
                        </option>
                      ))}
                    </select>
                    {!row.planId ? (
                      <Input
                        value={row.planName}
                        onChange={(e) => updateRow(row.key, { planName: e.target.value })}
                        placeholder="Custom plan / service name"
                        className="mt-1.5 h-8 rounded-xl border-slate-200 bg-white text-xs"
                      />
                    ) : null}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label className="mb-1 block text-xs font-semibold text-slate-600">Qty</Label>
                      <Input
                        type="number"
                        min={1}
                        value={row.quantity}
                        onChange={(e) =>
                          updateRow(row.key, { quantity: Math.max(1, parseInt(e.target.value || '1', 10) || 1) })
                        }
                        className="h-8 rounded-xl border-slate-200 bg-white text-xs"
                      />
                    </div>
                    <div>
                      <Label className="mb-1 block text-xs font-semibold text-slate-600">Billing Cycle</Label>
                      <select
                        value={row.planType}
                        onChange={(e) => updateRow(row.key, { planType: e.target.value })}
                        className="h-8 w-full rounded-xl border border-slate-200 bg-white px-2 text-xs"
                      >
                        {PLAN_TYPES.map((t) => {
                          const unavailable =
                            Boolean(row.planId) && priceForPlanType(rowPlan, t.value) === null;
                          return (
                            <option key={t.value} value={t.value} disabled={unavailable}>
                              {billingCycleText(t.value)}
                              {unavailable ? ' (not configured)' : ''}
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 items-end gap-2">
                    <div>
                      <Label className="mb-1 block text-xs font-semibold text-slate-600">Unit Price (₹)</Label>
                      <Input
                        type="number"
                        min={0}
                        step="0.01"
                        value={row.unitPrice ?? ''}
                        readOnly={Boolean(row.planId)}
                        title={row.planId ? 'Saved plan price for the selected billing cycle' : undefined}
                        onChange={(e) =>
                          updateRow(row.key, { unitPrice: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className={`h-8 rounded-xl border-slate-200 text-xs ${row.planId ? 'bg-slate-50 text-slate-700' : 'bg-white'}`}
                      />
                    </div>
                    <div className="rounded-xl bg-emerald-50 px-3 py-1.5 text-right">
                      <div className="text-[10px] font-semibold text-slate-500">Total</div>
                      <div className="text-xs font-bold text-[#15803D]">{formatInr(rowTotal)}</div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Selected Plan Preview (Description, Billing Cycle, Duration & Features) */}
        {items.some((r) => r.planId) ? (
          <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="text-xs font-bold uppercase tracking-wide text-slate-700">
              Proposal Package Preview
            </div>
            <div className="space-y-3">
              {items
                .filter((r) => r.planId)
                .map((row) => {
                  const rowPlan = plans.find((p) => String(p.id) === String(row.planId));
                  if (!rowPlan) return null;
                  const meta = billingCycleMeta(row.planType);
                  const rowTotal = round2(Number(row.quantity || 0) * Number(row.unitPrice || 0));
                  const featureList = Array.isArray(rowPlan.features) ? rowPlan.features : [];
                  return (
                    <div
                      key={`preview-${row.key}`}
                      className="rounded-xl border border-slate-200 bg-white p-3.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold text-slate-900">
                            {rowPlan.name}{' '}
                            <span className="font-mono text-[11px] font-semibold text-slate-500">
                              ({rowPlan.code})
                            </span>
                          </div>
                          <div className="mt-0.5 text-xs font-medium text-[#15803D]">
                            {meta
                              ? `${meta.label} · ${meta.months} ${meta.months === 1 ? 'Month' : 'Months'}`
                              : row.planType}
                            {row.quantity > 1 ? ` × ${row.quantity}` : ''}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-xs text-slate-500">Amount</div>
                          <div className="text-sm font-extrabold text-slate-900">
                            {formatInr(rowTotal)}
                          </div>
                        </div>
                      </div>
                      {rowPlan.description ? (
                        <p className="mt-2 text-xs leading-relaxed text-slate-600">
                          {rowPlan.description}
                        </p>
                      ) : null}
                      {featureList.length > 0 ? (
                        <ul className="mt-2.5 grid grid-cols-1 gap-1 sm:grid-cols-2">
                          {featureList.map((feat, fIdx) => (
                            <li
                              key={fIdx}
                              className="flex items-start gap-1.5 text-[11px] text-slate-700"
                            >
                              <span className="mt-0.5 text-[#16A34A]">•</span>
                              <span>{typeof feat === 'string' ? feat : JSON.stringify(feat)}</span>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  );
                })}
            </div>
          </div>
        ) : null}

        {/* F & G. Notes + Discount & Net Total */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <Label className="mb-1.5 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-700">
              <FileText className="size-4 text-[#16A34A]" />
              Notes (Optional)
            </Label>
            <textarea
              rows={4}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Enter additional proposal or sale information..."
              className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-800 outline-none focus:border-[#16A34A]"
            />
          </div>

          <div className="space-y-2.5 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 lg:col-span-6">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-600">Subtotal</span>
              <span className="font-bold text-slate-900">{formatInr(subtotal)}</span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="mb-1 block text-[11px] font-semibold text-slate-600">Discount Type</Label>
                <select
                  value={discountType}
                  onChange={(e) => setDiscountType(e.target.value)}
                  className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs"
                >
                  <option value="PERCENTAGE">Percentage (%)</option>
                  <option value="FIXED">Fixed Amount (₹)</option>
                </select>
              </div>
              <div>
                <Label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Discount ({discountType === 'PERCENTAGE' ? '%' : '₹'})
                </Label>
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  className="h-8 rounded-lg border-slate-200 bg-white text-xs"
                />
              </div>
            </div>

            {discountError ? (
              <p className="text-[11px] font-semibold text-rose-600">{discountError}</p>
            ) : null}

            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-600">Discount Amount</span>
              <span className="font-semibold text-rose-600">- {formatInr(discountAmount)}</span>
            </div>

            <div className="flex items-center justify-between border-t border-emerald-200 pt-2.5">
              <span className="flex items-center gap-1 text-sm font-extrabold text-slate-900">
                <IndianRupee className="size-4 text-[#16A34A]" />
                Net Total
              </span>
              <span className="text-lg font-extrabold text-[#15803D]">{formatInr(netTotal)}</span>
            </div>
          </div>
        </div>
      </FormDrawer>
    </div>
  );
}
