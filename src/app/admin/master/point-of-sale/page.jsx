'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  FileText,
  IndianRupee,
  Mail,
  Package,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShoppingCart,
  Trash2,
  User,
} from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { Label } from '@/components/common/Label';
import { PageTitleCard } from '@/components/common/PageTitleCard';
import { FormDrawer } from '@/components/common/drawers/FormDrawer';
import { toast } from '@/hooks/use-toast';
import { crmError } from '@/modules/crm/crm-api';
import {
  createPosProposal,
  fetchPosEligibleLeads,
  fetchPosPlans,
  listPosProposals,
} from '@/modules/pos/pos-api';

const PLAN_TYPES = [
  { value: 'MONTHLY', label: 'Monthly', months: 1 },
  { value: 'QUARTERLY', label: 'Quarterly', months: 3 },
  { value: 'YEARLY', label: 'Yearly', months: 12 },
];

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

function priceForPlanType(plan, planType) {
  if (!plan) return 0;
  if (planType === 'YEARLY') return round2(plan.yearlyPrice ?? plan.monthlyPrice * 12);
  if (planType === 'QUARTERLY') return round2(plan.quarterlyPrice ?? plan.monthlyPrice * 3);
  return round2(plan.monthlyPrice ?? 0);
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

export default function PointOfSalePage() {
  const router = useRouter();

  // Proposals List State
  const [proposals, setProposals] = React.useState([]);
  const [proposalsLoading, setProposalsLoading] = React.useState(true);
  const [proposalsError, setProposalsError] = React.useState('');
  const [searchInput, setSearchInput] = React.useState('');
  const [search, setSearch] = React.useState('');
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [total, setTotal] = React.useState(0);

  // Right-side Drawer State
  const [drawerOpen, setDrawerOpen] = React.useState(false);

  // Plans & Load from Package
  const [plans, setPlans] = React.useState([]);
  const [plansLoading, setPlansLoading] = React.useState(true);
  const [plansError, setPlansError] = React.useState('');
  const [packageOpen, setPackageOpen] = React.useState(false);

  // Lead Autocomplete
  const [leadQuery, setLeadQuery] = React.useState('');
  const [leads, setLeads] = React.useState([]);
  const [leadsLoading, setLeadsLoading] = React.useState(false);
  const [leadDropdownOpen, setLeadDropdownOpen] = React.useState(false);
  const [selectedLead, setSelectedLead] = React.useState(null);
  const leadBoxRef = React.useRef(null);

  // Customer Details
  const [customerName, setCustomerName] = React.useState('');
  const [customerPhone, setCustomerPhone] = React.useState('');
  const [customerEmail, setCustomerEmail] = React.useState('');

  // Dates
  const [posDate, setPosDate] = React.useState(todayIso);
  const [packageStartDate, setPackageStartDate] = React.useState(todayIso);
  const [packageEndDate, setPackageEndDate] = React.useState(() => addMonthsIso(todayIso(), 1));

  // Items
  const [items, setItems] = React.useState([createEmptyRow()]);

  // Discount & Notes
  const [discountType, setDiscountType] = React.useState('PERCENTAGE');
  const [discountValue, setDiscountValue] = React.useState('0');
  const [notes, setNotes] = React.useState('');

  // Submission & Idempotency
  const [submitting, setSubmitting] = React.useState(false);
  const [idempotencyKey, setIdempotencyKey] = React.useState(
    () => `pos-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  );

  const loadProposalsList = React.useCallback(async () => {
    setProposalsLoading(true);
    setProposalsError('');
    try {
      const res = await listPosProposals({
        page,
        limit: 15,
        search: search || undefined,
      });
      const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      setProposals(list);
      setTotal(Number(res?.total ?? list.length));
      setTotalPages(Math.max(1, Number(res?.totalPages ?? 1)));
    } catch (err) {
      setProposalsError(crmError(err));
      setProposals([]);
    } finally {
      setProposalsLoading(false);
    }
  }, [page, search]);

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
      .catch((err) => {
        const msg = crmError(err);
        setPlansError(msg);
      })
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

  // Totals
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

  const handleSelectLead = (lead) => {
    setSelectedLead(lead);
    setCustomerName(lead.name || '');
    setCustomerPhone(lead.phone || '');
    setCustomerEmail(lead.email || '');
    setLeadQuery(lead.name || '');
    setLeadDropdownOpen(false);
  };

  const handleLoadPackage = (plan) => {
    const price = priceForPlanType(plan, 'MONTHLY');
    const newRow = {
      key: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      planId: String(plan.id),
      planName: plan.name,
      planType: 'MONTHLY',
      quantity: 1,
      unitPrice: price,
    };
    setItems((prev) => {
      const hasOnlyBlank = prev.length === 1 && !prev[0].planName.trim() && Number(prev[0].unitPrice) === 0;
      return hasOnlyBlank ? [newRow] : [...prev, newRow];
    });
    if (packageStartDate) {
      setPackageEndDate(addMonthsIso(packageStartDate, 1));
    }
    toast.success(`Added "${plan.name}" to POS items`);
  };

  const updateRow = (key, patch) => {
    setItems((prev) =>
      prev.map((row) => {
        if (row.key !== key) return row;
        const next = { ...row, ...patch };
        if (patch.planId !== undefined) {
          const found = plans.find((p) => String(p.id) === String(patch.planId));
          if (found) {
            next.planName = found.name;
            next.unitPrice = priceForPlanType(found, next.planType);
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
    for (let i = 0; i < validItems.length; i++) {
      if (!Number.isInteger(Number(validItems[i].quantity)) || Number(validItems[i].quantity) <= 0) {
        toast.error(`Row ${i + 1}: Quantity must be at least 1.`);
        return;
      }
      if (Number(validItems[i].unitPrice) < 0 || Number.isNaN(Number(validItems[i].unitPrice))) {
        toast.error(`Row ${i + 1}: Unit Price must be 0 or greater.`);
        return;
      }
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
      loadProposalsList();
      if (created?.id) {
        router.push(`/admin/master/point-of-sale/${created.id}`);
      }
    } catch (err) {
      toast.error(crmError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageTitleCard
        moduleName="MASTER MANAGEMENT"
        title="Point of Sale"
        description="Select an eligible CRM lead (DETAILS_SENT or later), load subscription packages, and generate a commercial proposal."
        icon={ShoppingCart}
        badge={`${total} Proposals`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={loadProposalsList}
              disabled={proposalsLoading}
              className="h-10 rounded-xl border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 hover:border-emerald-200 hover:bg-emerald-50"
            >
              <RefreshCw className={`mr-2 size-4 ${proposalsLoading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button
              type="button"
              onClick={openCreateDrawer}
              className="h-10 rounded-xl bg-[#16A34A] px-4 text-sm font-bold text-white hover:bg-[#15803D]"
            >
              <Plus className="mr-2 size-4" />
              Create Proposal
            </Button>
          </div>
        }
      />

      {/* Search Bar */}
      <div className="rounded-2xl border border-[#E2E8E5] bg-white p-4 shadow-xs">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search POS proposals by number, customer, phone, or email..."
              className="h-10 rounded-xl border-slate-200 pl-9"
            />
          </div>
          <Link
            href="/admin/crm/proposals"
            className="text-xs font-semibold text-[#15803D] hover:underline"
          >
            View CRM Proposal History →
          </Link>
        </div>
      </div>

      {/* Proposals List */}
      <div className="overflow-hidden rounded-2xl border border-[#E2E8E5] bg-white shadow-xs">
        {proposalsError ? (
          <div className="p-8 text-center">
            <p className="text-sm font-semibold text-rose-600">{proposalsError}</p>
            <Button
              type="button"
              onClick={loadProposalsList}
              className="mt-3 rounded-xl bg-[#16A34A] text-white hover:bg-[#15803D]"
            >
              Retry
            </Button>
          </div>
        ) : proposalsLoading ? (
          <div className="p-12 text-center text-sm text-slate-500">Loading POS proposals...</div>
        ) : proposals.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-12 text-center">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-emerald-50 text-[#16A34A]">
              <ShoppingCart className="size-7" />
            </div>
            <h2 className="mt-4 text-base font-bold text-slate-900">No POS proposals yet</h2>
            <p className="mt-1 max-w-md text-sm text-slate-500">
              Click Create Proposal to select an eligible lead and generate a new POS proposal.
            </p>
            <Button
              type="button"
              onClick={openCreateDrawer}
              className="mt-4 h-10 rounded-xl bg-[#16A34A] px-5 text-sm font-bold text-white hover:bg-[#15803D]"
            >
              <Plus className="mr-2 size-4" />
              Create Proposal
            </Button>
          </div>
        ) : (
          <>
            {/* Desktop / Tablet Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[780px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-emerald-50/60 text-xs font-bold uppercase text-slate-600">
                    <th className="px-4 py-3.5">Proposal #</th>
                    <th className="px-4 py-3.5">Customer</th>
                    <th className="px-4 py-3.5">Contact</th>
                    <th className="px-4 py-3.5">POS Date</th>
                    <th className="px-4 py-3.5 text-center">Items</th>
                    <th className="px-4 py-3.5 text-right">Net Total</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {proposals.map((p) => (
                    <tr key={p.id} className="hover:bg-emerald-50/30">
                      <td className="px-4 py-3.5 font-mono text-xs font-bold text-slate-900">
                        {p.proposalNumber}
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-slate-900">{p.customerName}</td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        <div>{p.customerPhone || '—'}</div>
                        <div className="text-slate-400">{p.customerEmail || ''}</div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">{formatDate(p.posDate)}</td>
                      <td className="px-4 py-3.5 text-center text-xs font-semibold text-slate-700">
                        {p.items?.length || 0}
                      </td>
                      <td className="px-4 py-3.5 text-right font-bold text-[#15803D]">
                        {formatInr(p.netTotal)}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-[#15803D]">
                          {p.status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <Link href={`/admin/master/point-of-sale/${p.id}`}>
                          <Button
                            type="button"
                            variant="outline"
                            className="h-8 rounded-lg border-slate-200 px-2.5 text-xs font-semibold"
                          >
                            <Eye className="mr-1 size-3.5" /> View
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="divide-y divide-slate-100 md:hidden">
              {proposals.map((p) => (
                <div key={p.id} className="space-y-2 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-mono text-xs font-bold text-slate-900">{p.proposalNumber}</div>
                      <div className="text-sm font-semibold text-slate-900">{p.customerName}</div>
                    </div>
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-[#15803D]">
                      {p.status}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-600">
                    <span>{formatDate(p.posDate)} • {p.items?.length || 0} item(s)</span>
                    <span className="text-sm font-bold text-[#15803D]">{formatInr(p.netTotal)}</span>
                  </div>
                  <Link href={`/admin/master/point-of-sale/${p.id}`} className="block">
                    <Button variant="outline" className="h-8 w-full rounded-lg text-xs font-semibold">
                      <Eye className="mr-1.5 size-3.5" /> View Details
                    </Button>
                  </Link>
                </div>
              ))}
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

      {/* Right-Side Create Proposal Drawer */}
      <FormDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        title="Create POS Proposal"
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
                          <div>Monthly: <span className="font-semibold text-slate-900">{formatInr(plan.monthlyPrice)}</span></div>
                          <div>Quarterly: <span className="font-semibold text-slate-900">{formatInr(plan.quarterlyPrice)}</span></div>
                          <div>Yearly: <span className="font-semibold text-slate-900">{formatInr(plan.yearlyPrice)}</span></div>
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
          {/* Customer Selection */}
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

          {/* Date Information */}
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

          {/* Desktop / Tablet Table */}
          <div className="hidden overflow-x-auto rounded-xl border border-slate-200 md:block">
            <table className="w-full min-w-[640px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-emerald-50/70 font-bold uppercase text-slate-600">
                  <th className="px-3 py-2.5">Plan Name</th>
                  <th className="w-20 px-2 py-2.5">Qty</th>
                  <th className="w-32 px-2 py-2.5">Plan Type</th>
                  <th className="w-28 px-2 py-2.5">Unit Price (₹)</th>
                  <th className="w-28 px-3 py-2.5 text-right">Total</th>
                  <th className="w-12 px-2 py-2.5 text-center">Del</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((row) => {
                  const rowTotal = round2(Number(row.quantity || 0) * Number(row.unitPrice || 0));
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
                          {PLAN_TYPES.map((t) => (
                            <option key={t.value} value={t.value}>
                              {t.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-2 py-2">
                        <Input
                          type="number"
                          min={0}
                          step="0.01"
                          value={row.unitPrice}
                          onChange={(e) =>
                            updateRow(row.key, { unitPrice: Math.max(0, Number(e.target.value) || 0) })
                          }
                          className="h-8 rounded-lg border-slate-200 text-xs"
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

          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {items.map((row, idx) => {
              const rowTotal = round2(Number(row.quantity || 0) * Number(row.unitPrice || 0));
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
                      <Label className="mb-1 block text-xs font-semibold text-slate-600">Plan Type</Label>
                      <select
                        value={row.planType}
                        onChange={(e) => updateRow(row.key, { planType: e.target.value })}
                        className="h-8 w-full rounded-xl border border-slate-200 bg-white px-2 text-xs"
                      >
                        {PLAN_TYPES.map((t) => (
                          <option key={t.value} value={t.value}>
                            {t.label}
                          </option>
                        ))}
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
                        value={row.unitPrice}
                        onChange={(e) =>
                          updateRow(row.key, { unitPrice: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="h-8 rounded-xl border-slate-200 bg-white text-xs"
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
