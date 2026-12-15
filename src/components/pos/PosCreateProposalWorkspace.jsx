'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileText,
  History,
  Mail,
  MessageSquare,
  Package,
  Phone,
  Plus,
  Search,
  Send,
  ShoppingCart,
  Trash2,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { toast } from '@/hooks/use-toast';
import { readSession } from '@/lib/auth/admin-session';
import { crmError } from '@/modules/crm/crm-api';
import {
  createPosProposal,
  downloadPosProposalPdf,
  fetchPosEligibleLeads,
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
    customServiceName: '',
    planType: 'MONTHLY',
    quantity: 1,
    unitPrice: 0,
    lineDiscount: 0,
    taxPercent: 0,
  };
}

export function PosCreateProposalWorkspace({
  open,
  onClose,
  plans = [],
  plansLoading = false,
  onCreated,
}) {
  const sessionUser = React.useMemo(() => readSession()?.user ?? null, []);
  const salespersonName =
    [sessionUser?.firstName, sessionUser?.lastName].filter(Boolean).join(' ').trim() ||
    sessionUser?.name ||
    sessionUser?.email ||
    'Admin';

  const [leadQuery, setLeadQuery] = React.useState('');
  const [leads, setLeads] = React.useState([]);
  const [leadsLoading, setLeadsLoading] = React.useState(false);
  const [leadDropdownOpen, setLeadDropdownOpen] = React.useState(false);
  const [selectedLead, setSelectedLead] = React.useState(null);
  const leadBoxRef = React.useRef(null);

  const [packageQuery, setPackageQuery] = React.useState('');
  const [packageDropdownOpen, setPackageDropdownOpen] = React.useState(false);
  const packageBoxRef = React.useRef(null);

  const [customerName, setCustomerName] = React.useState('');
  const [customerPhone, setCustomerPhone] = React.useState('');
  const [customerEmail, setCustomerEmail] = React.useState('');

  const today = React.useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [posDate, setPosDate] = React.useState(today);
  const [packageStartDate, setPackageStartDate] = React.useState(today);
  const [packageEndDate, setPackageEndDate] = React.useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 1);
    return d.toISOString().slice(0, 10);
  });

  const [items, setItems] = React.useState([createEmptyRow()]);
  const [discountType, setDiscountType] = React.useState('PERCENTAGE');
  const [discountValue, setDiscountValue] = React.useState('0');
  const [additionalCharges, setAdditionalCharges] = React.useState('0');
  const [notes, setNotes] = React.useState('');

  const [previousProposal, setPreviousProposal] = React.useState(null);
  const [prevLoading, setPrevLoading] = React.useState(false);

  const [savedProposal, setSavedProposal] = React.useState(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [sendingChannel, setSendingChannel] = React.useState('');
  const [idempotencyKey, setIdempotencyKey] = React.useState(
    () => `pos-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  );

  React.useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => {
      setLeadsLoading(true);
      fetchPosEligibleLeads(leadQuery)
        .then((list) => setLeads(list))
        .catch(() => setLeads([]))
        .finally(() => setLeadsLoading(false));
    }, 250);
    return () => clearTimeout(t);
  }, [leadQuery, open]);

  React.useEffect(() => {
    const onDocClick = (e) => {
      if (leadBoxRef.current && !leadBoxRef.current.contains(e.target)) {
        setLeadDropdownOpen(false);
      }
      if (packageBoxRef.current && !packageBoxRef.current.contains(e.target)) {
        setPackageDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  React.useEffect(() => {
    if (!selectedLead) {
      setPreviousProposal(null);
      return;
    }
    const q = selectedLead.email || selectedLead.phone || selectedLead.name;
    if (!q) return;
    setPrevLoading(true);
    listPosProposals({ page: 1, limit: 5, search: q })
      .then((res) => {
        const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
        const match =
          list.find((p) => Number(p.leadId) === Number(selectedLead.id)) || list[0] || null;
        setPreviousProposal(match);
      })
      .catch(() => setPreviousProposal(null))
      .finally(() => setPrevLoading(false));
  }, [selectedLead]);

  const filteredPlans = React.useMemo(() => {
    const q = packageQuery.trim().toLowerCase();
    if (!q) return plans;
    return plans.filter(
      (p) =>
        String(p.name || '').toLowerCase().includes(q) ||
        String(p.code || '').toLowerCase().includes(q),
    );
  }, [plans, packageQuery]);

  const handleSelectLead = (lead) => {
    setSelectedLead(lead);
    setLeadQuery(lead.name || '');
    setCustomerName(lead.name || '');
    setCustomerPhone(lead.phone || '');
    setCustomerEmail(lead.email || '');
    setLeadDropdownOpen(false);
  };

  const handleAddPackage = (plan) => {
    const cycle = firstAvailablePlanType(plan, 'MONTHLY');
    const price = priceForPlanType(plan, cycle) ?? 0;
    const newRow = {
      key: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      planId: String(plan.id),
      planName: plan.name,
      customServiceName: '',
      planType: cycle,
      quantity: 1,
      unitPrice: price,
      lineDiscount: 0,
      taxPercent: 0,
    };
    setItems((prev) => {
      if (prev.length === 1 && !prev[0].planName.trim() && !prev[0].customServiceName.trim()) {
        return [newRow];
      }
      return [...prev, newRow];
    });
    setPackageDropdownOpen(false);
    setPackageQuery('');
  };

  const updateRow = (key, patch) => {
    setItems((prev) =>
      prev.map((row) => {
        if (row.key !== key) return row;
        const next = { ...row, ...patch };
        if (patch.planId !== undefined) {
          const matched = plans.find((p) => String(p.id) === String(patch.planId));
          if (matched) {
            next.planName = matched.name;
            next.planType = firstAvailablePlanType(matched, next.planType);
            next.unitPrice = priceForPlanType(matched, next.planType) ?? 0;
          } else if (!patch.planId) {
            next.planId = '';
          }
        } else if (patch.planType !== undefined && next.planId) {
          const matched = plans.find((p) => String(p.id) === String(next.planId));
          if (matched) {
            const p = priceForPlanType(matched, patch.planType);
            if (p !== null) next.unitPrice = p;
          }
        }
        return next;
      }),
    );
  };

  const lineBreakdown = React.useMemo(() => {
    return items.map((row) => {
      const qty = Math.max(0, Number(row.quantity || 0));
      const unit = Math.max(0, Number(row.unitPrice || 0));
      const disc = Math.max(0, Number(row.lineDiscount || 0));
      const taxPct = Math.max(0, Number(row.taxPercent || 0));
      const base = round2(qty * unit);
      const afterDisc = Math.max(0, round2(base - disc));
      const taxAmt = round2((afterDisc * taxPct) / 100);
      const total = round2(afterDisc + taxAmt);
      return { base, disc, taxAmt, total };
    });
  }, [items]);

  const subtotal = React.useMemo(
    () => round2(lineBreakdown.reduce((s, l) => s + l.base, 0)),
    [lineBreakdown],
  );
  const lineTaxTotal = React.useMemo(
    () => round2(lineBreakdown.reduce((s, l) => s + l.taxAmt, 0)),
    [lineBreakdown],
  );
  const lineDiscountTotal = React.useMemo(
    () => round2(lineBreakdown.reduce((s, l) => s + l.disc, 0)),
    [lineBreakdown],
  );

  const numericDiscount = Math.max(0, Number(discountValue || 0));
  const globalDiscountAmount = React.useMemo(() => {
    const afterLine = Math.max(0, round2(subtotal - lineDiscountTotal));
    if (discountType === 'PERCENTAGE') {
      return round2((afterLine * Math.min(100, numericDiscount)) / 100);
    }
    return Math.min(afterLine, round2(numericDiscount));
  }, [subtotal, lineDiscountTotal, discountType, numericDiscount]);

  const totalDiscountAmount = round2(lineDiscountTotal + globalDiscountAmount);
  const extraCharges = Math.max(0, round2(Number(additionalCharges || 0)));
  const rawTotal = round2(
    Math.max(0, subtotal - totalDiscountAmount) + lineTaxTotal + extraCharges,
  );
  const grandTotal = Math.round(rawTotal);
  const roundOff = round2(grandTotal - rawTotal);

  const validItems = items.filter(
    (r) => r.planName.trim() || r.customServiceName.trim(),
  );

  const persistProposal = async ({ silent = false } = {}) => {
    if (savedProposal?.id) return savedProposal;
    if (!selectedLead?.id) {
      toast.error('Please search and select a CRM Lead / Customer.');
      return null;
    }
    if (!customerName.trim()) {
      toast.error('Customer Name is required.');
      return null;
    }
    if (validItems.length === 0) {
      toast.error('Please add at least one package or service row.');
      return null;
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
        items: validItems.map((r, idx) => {
          const bd = lineBreakdown[items.indexOf(r)] || { total: r.unitPrice };
          const effectiveUnit =
            Number(r.quantity || 1) > 0
              ? round2(bd.total / Number(r.quantity || 1))
              : round2(r.unitPrice);
          return {
            planId: r.planId ? Number(r.planId) : null,
            planName: (r.customServiceName || r.planName).trim(),
            planType: r.planType,
            quantity: Math.max(1, Number(r.quantity || 1)),
            unitPrice: effectiveUnit,
          };
        }),
      });
      setSavedProposal(created);
      if (!silent) {
        toast.success(`Proposal ${created?.proposalNumber || ''} saved successfully`);
      }
      if (onCreated) onCreated(created);
      return created;
    } catch (err) {
      toast.error(crmError(err));
      return null;
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendChannel = async (channel) => {
    if (sendingChannel || submitting) return;
    setSendingChannel(channel);
    try {
      const prop = await persistProposal({ silent: true });
      if (!prop?.id) return;
      await sendPosProposal(prop.id, { channels: [channel] });
      toast.success(`Proposal ${prop.proposalNumber || ''} sent via ${channel}`);
    } catch (err) {
      toast.error(crmError(err));
    } finally {
      setSendingChannel('');
    }
  };

  const handleDownloadPdf = async () => {
    const prop = await persistProposal({ silent: true });
    if (!prop?.id) return;
    try {
      await downloadPosProposalPdf(
        prop.id,
        `${prop.proposalNumber || `Proposal-${prop.id}`}.pdf`,
      );
      toast.success('Proposal PDF downloaded');
    } catch (err) {
      toast.error(err?.message || 'Failed to download PDF');
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#F3F6F4] text-slate-900">
      {/* 1. POS Top Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-[#163A2E] px-4 py-2.5 text-white shadow-xs">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-semibold hover:bg-white/20"
          >
            <ArrowLeft className="size-3.5" />
            <span>Back</span>
          </button>
          <div className="flex items-center gap-2">
            <Image
              src="/app_logo.png"
              alt="QB Suite"
              width={28}
              height={28}
              className="size-7 rounded-lg bg-white object-contain p-0.5"
            />
            <div>
              <h1 className="text-sm font-bold leading-tight">Create New Proposal</h1>
              <p className="text-[11px] text-emerald-200">
                {savedProposal?.proposalNumber
                  ? `Proposal #${savedProposal.proposalNumber}`
                  : 'New Proposal Draft'}{' '}
                • Owner: {salespersonName}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1">
            <Calendar className="size-3.5 text-emerald-300" />
            <span className="text-emerald-100">Date:</span>
            <input
              type="date"
              value={posDate}
              onChange={(e) => setPosDate(e.target.value)}
              className="bg-transparent text-xs font-semibold text-white outline-none"
            />
          </div>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${
              savedProposal
                ? 'bg-emerald-500/20 text-emerald-200'
                : 'bg-amber-500/20 text-amber-200'
            }`}
          >
            <CheckCircle2 className="size-3" />
            {submitting
              ? 'Saving...'
              : savedProposal
                ? `Saved (${savedProposal.proposalNumber || 'Created'})`
                : 'Unsaved Draft'}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-emerald-100 hover:bg-white/10"
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        </div>
      </header>

      {/* 2. Top Search Row */}
      <div className="border-b border-slate-200 bg-white px-4 py-2.5 shadow-2xs">
        <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-12">
          {/* Search CRM Lead / Customer */}
          <div ref={leadBoxRef} className="relative lg:col-span-5">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                <Input
                  value={leadQuery}
                  onFocus={() => setLeadDropdownOpen(true)}
                  onChange={(e) => {
                    setLeadQuery(e.target.value);
                    setLeadDropdownOpen(true);
                  }}
                  placeholder="Search CRM Lead / Customer by name, mobile or email..."
                  className="h-9 rounded-lg border-slate-200 bg-slate-50 pl-9 text-xs focus-visible:bg-white"
                />
              </div>
              <Link
                href="/admin/crm/leads"
                className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-emerald-50 hover:text-[#163A2E]"
              >
                <UserPlus className="size-3.5 text-emerald-600" />
                <span className="hidden sm:inline">Add Customer</span>
              </Link>
            </div>

            {leadDropdownOpen && (
              <div className="absolute z-40 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
                {leadsLoading ? (
                  <div className="p-3 text-xs text-slate-500">Searching leads...</div>
                ) : leads.length === 0 ? (
                  <div className="p-3 text-xs text-slate-500">No matching CRM leads found.</div>
                ) : (
                  leads.map((lead) => (
                    <button
                      key={lead.id}
                      type="button"
                      onClick={() => handleSelectLead(lead)}
                      className="flex w-full items-center justify-between gap-2 border-b border-slate-100 px-3 py-2 text-left text-xs last:border-b-0 hover:bg-emerald-50"
                    >
                      <div>
                        <div className="font-semibold text-slate-900">{lead.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {[lead.phone, lead.email].filter(Boolean).join(' • ') || 'No contact'}
                        </div>
                      </div>
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-[#15803D]">
                        {lead.stageName || lead.stageKey || 'LEAD'}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Package / Plan Quick Search */}
          <div ref={packageBoxRef} className="relative lg:col-span-4">
            <div className="relative">
              <Package className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-emerald-600" />
              <Input
                value={packageQuery}
                onFocus={() => setPackageDropdownOpen(true)}
                onChange={(e) => {
                  setPackageQuery(e.target.value);
                  setPackageDropdownOpen(true);
                }}
                placeholder="Search & load Subscription Package..."
                className="h-9 rounded-lg border-slate-200 bg-slate-50 pl-9 text-xs focus-visible:bg-white"
              />
            </div>

            {packageDropdownOpen && (
              <div className="absolute z-40 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
                {plansLoading ? (
                  <div className="p-3 text-xs text-slate-500">Loading plans...</div>
                ) : filteredPlans.length === 0 ? (
                  <div className="p-3 text-xs text-slate-500">No matching packages found.</div>
                ) : (
                  filteredPlans.map((plan) => (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => handleAddPackage(plan)}
                      className="flex w-full items-center justify-between gap-2 border-b border-slate-100 px-3 py-2 text-left text-xs last:border-b-0 hover:bg-emerald-50"
                    >
                      <div>
                        <div className="font-semibold text-slate-900">{plan.name}</div>
                        <div className="text-[11px] text-slate-500">{plan.code}</div>
                      </div>
                      <span className="font-bold text-[#163A2E]">
                        {formatInr(
                          priceForPlanType(plan, firstAvailablePlanType(plan)) ?? 0,
                        )}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Validity Dates */}
          <div className="flex items-center gap-2 lg:col-span-3">
            <div className="flex-1">
              <input
                type="date"
                value={packageStartDate}
                onChange={(e) => setPackageStartDate(e.target.value)}
                title="Valid From"
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs text-slate-700"
              />
            </div>
            <span className="text-xs text-slate-400">to</span>
            <div className="flex-1">
              <input
                type="date"
                value={packageEndDate}
                onChange={(e) => setPackageEndDate(e.target.value)}
                title="Valid Until"
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs text-slate-700"
              />
            </div>
          </div>
        </div>
      </div>

      {/* 3 & 4. Main POS Grid: Central Items Table + Fixed Right Sidebar */}
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 lg:flex-row lg:overflow-hidden">
        {/* Left/Center: Main Proposal Items Table */}
        <div className="flex min-h-0 flex-1 flex-col rounded-xl border border-slate-200 bg-white shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
            <div className="flex items-center gap-2">
              <ShoppingCart className="size-4 text-[#16A34A]" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Proposal Line Items ({validItems.length})
              </h2>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={() => setItems((prev) => [...prev, createEmptyRow()])}
              className="h-8 rounded-lg bg-[#163A2E] px-3 text-xs font-semibold text-white hover:bg-[#204C3D]"
            >
              <Plus className="mr-1 size-3.5" />
              Add Row
            </Button>
          </div>

          <div className="flex-1 overflow-auto">
            <table className="w-full min-w-[880px] text-left text-xs">
              <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-3 py-2.5 w-10">#</th>
                  <th className="px-3 py-2.5 w-48">Plan / Package</th>
                  <th className="px-3 py-2.5">Custom Service Name</th>
                  <th className="px-3 py-2.5 w-20">Qty</th>
                  <th className="px-3 py-2.5 w-32">Billing Cycle</th>
                  <th className="px-3 py-2.5 w-28">Unit Price</th>
                  <th className="px-3 py-2.5 w-24">Discount</th>
                  <th className="px-3 py-2.5 w-20">Tax %</th>
                  <th className="px-3 py-2.5 w-28 text-right">Total</th>
                  <th className="px-3 py-2.5 w-12 text-center">Del</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((row, idx) => {
                  const calc = lineBreakdown[idx] || { total: 0 };
                  return (
                    <tr key={row.key} className="hover:bg-emerald-50/30">
                      <td className="px-3 py-2 font-mono text-slate-400">{idx + 1}</td>
                      <td className="px-3 py-2">
                        <select
                          value={row.planId}
                          onChange={(e) => updateRow(row.key, { planId: e.target.value })}
                          className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-800"
                        >
                          <option value="">Custom Service</option>
                          {plans.map((p) => (
                            <option key={p.id} value={String(p.id)}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="text"
                          value={row.customServiceName || row.planName}
                          onChange={(e) =>
                            updateRow(row.key, {
                              customServiceName: e.target.value,
                              ...(row.planId ? {} : { planName: e.target.value }),
                            })
                          }
                          placeholder="Service or package title..."
                          className="h-8 w-full rounded-lg border border-slate-200 px-2.5 text-xs"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          min={1}
                          value={row.quantity}
                          onChange={(e) => updateRow(row.key, { quantity: e.target.value })}
                          className="h-8 w-full rounded-lg border border-slate-200 px-2 text-xs"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <select
                          value={row.planType}
                          onChange={(e) => updateRow(row.key, { planType: e.target.value })}
                          className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs"
                        >
                          {PLAN_TYPES.map((t) => (
                            <option key={t.value} value={t.value}>
                              {t.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          min={0}
                          value={row.unitPrice}
                          onChange={(e) => updateRow(row.key, { unitPrice: e.target.value })}
                          className="h-8 w-full rounded-lg border border-slate-200 px-2 text-xs font-semibold"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          min={0}
                          value={row.lineDiscount}
                          onChange={(e) =>
                            updateRow(row.key, { lineDiscount: e.target.value })
                          }
                          className="h-8 w-full rounded-lg border border-slate-200 px-2 text-xs"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={row.taxPercent}
                          onChange={(e) => updateRow(row.key, { taxPercent: e.target.value })}
                          className="h-8 w-full rounded-lg border border-slate-200 px-2 text-xs"
                        />
                      </td>
                      <td className="px-3 py-2 text-right font-bold text-slate-900">
                        {formatInr(calc.total)}
                      </td>
                      <td className="px-3 py-2 text-center">
                        <button
                          type="button"
                          onClick={() =>
                            setItems((prev) =>
                              prev.length > 1
                                ? prev.filter((r) => r.key !== row.key)
                                : [createEmptyRow()],
                            )
                          }
                          className="rounded-lg p-1 text-rose-500 hover:bg-rose-50"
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

          <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-2">
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Proposal terms, deliverables note, or special remarks..."
              className="w-full bg-transparent text-xs text-slate-700 outline-none placeholder:text-slate-400"
            />
          </div>
        </div>

        {/* Right Sidebar: Quick Actions, Customer Details, Previous Proposal */}
        <aside className="flex w-full shrink-0 flex-col gap-3 overflow-y-auto lg:w-[340px] xl:w-[360px]">
          {/* Quick Actions */}
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
            <h3 className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Quick Actions
            </h3>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                disabled={submitting}
                onClick={() => persistProposal()}
                className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 font-semibold text-slate-700 hover:bg-emerald-50 hover:text-[#163A2E]"
              >
                <FileText className="size-3.5 text-emerald-600" />
                Save Draft
              </button>
              <button
                type="button"
                onClick={async () => {
                  const p = await persistProposal({ silent: true });
                  if (p?.id) window.open(`/admin/master/point-of-sale/${p.id}`, '_blank');
                }}
                className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 font-semibold text-slate-700 hover:bg-emerald-50 hover:text-[#163A2E]"
              >
                <Eye className="size-3.5 text-blue-600" />
                Preview
              </button>
              <button
                type="button"
                onClick={handleDownloadPdf}
                className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 font-semibold text-slate-700 hover:bg-emerald-50 hover:text-[#163A2E]"
              >
                <Download className="size-3.5 text-teal-600" />
                Download PDF
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 font-semibold text-slate-700 hover:bg-emerald-50 hover:text-[#163A2E]"
              >
                <History className="size-3.5 text-slate-500" />
                All Proposals
              </button>
            </div>
          </div>

          {/* Customer Details */}
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-2.5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <User className="size-3.5 text-emerald-600" />
                Customer Details
              </h3>
              {selectedLead?.stageName && (
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-[#15803D]">
                  {selectedLead.stageName}
                </span>
              )}
            </div>

            <div className="space-y-2 text-xs">
              <Input
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Customer Name *"
                className="h-8 rounded-lg text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <Input
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="Mobile"
                  className="h-8 rounded-lg text-xs"
                />
                <Input
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="Email"
                  className="h-8 rounded-lg text-xs"
                />
              </div>
              {selectedLead && (
                <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-2.5 text-[11px]">
                  <div>
                    <span className="text-slate-400 block">Company</span>
                    <span className="font-semibold text-slate-800">
                      {selectedLead.company || selectedLead.companyName || '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Lead Source</span>
                    <span className="font-semibold text-slate-800">
                      {selectedLead.source || 'Direct'}
                    </span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-slate-400 block">Lead Owner</span>
                    <span className="font-semibold text-slate-800">
                      {selectedLead.assignedToName || salespersonName}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Previous Proposal */}
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
            <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Previous Proposal
            </h3>
            {prevLoading ? (
              <p className="text-xs text-slate-400">Checking previous proposals...</p>
            ) : !previousProposal ? (
              <p className="text-xs text-slate-400">
                {selectedLead
                  ? 'No previous proposals found for this customer.'
                  : 'Select a customer to view previous proposal history.'}
              </p>
            ) : (
              <div className="space-y-2 rounded-lg bg-slate-50 p-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">
                    {previousProposal.proposalNumber}
                  </span>
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-[#15803D]">
                    {previousProposal.status}
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-600">
                  <span>Amount</span>
                  <span className="font-bold text-slate-900">
                    {formatInr(previousProposal.totalAmount || previousProposal.grandTotal || 0)}
                  </span>
                </div>
                <Link
                  href={`/admin/master/point-of-sale/${previousProposal.id}`}
                  target="_blank"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:underline"
                >
                  View Previous Proposal
                  <ExternalLink className="size-3" />
                </Link>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* 5 & 6. Sticky Bottom Summary & Actions */}
      <footer className="border-t border-slate-200 bg-white px-4 py-3 shadow-lg">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          {/* Pricing Summary Strip */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7 items-center text-xs">
            <div className="rounded-lg bg-slate-50 px-2.5 py-1.5">
              <span className="text-[10px] text-slate-500 block">Items / Subtotal</span>
              <span className="font-bold text-slate-900">
                {validItems.length} • {formatInr(subtotal)}
              </span>
            </div>

            <div className="rounded-lg bg-slate-50 px-2.5 py-1.5">
              <span className="text-[10px] text-slate-500 block">Discount Type</span>
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value)}
                className="w-full bg-transparent text-xs font-bold text-slate-900 outline-none"
              >
                <option value="PERCENTAGE">Percent (%)</option>
                <option value="FLAT">Flat (₹)</option>
              </select>
            </div>

            <div className="rounded-lg bg-slate-50 px-2.5 py-1.5">
              <span className="text-[10px] text-slate-500 block">
                Discount ({discountType === 'PERCENTAGE' ? '%' : '₹'})
              </span>
              <input
                type="number"
                min={0}
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                className="w-full bg-transparent text-xs font-bold text-slate-900 outline-none"
              />
            </div>

            <div className="rounded-lg bg-slate-50 px-2.5 py-1.5">
              <span className="text-[10px] text-slate-500 block">Discount Amt</span>
              <span className="font-bold text-rose-600">
                -{formatInr(totalDiscountAmount)}
              </span>
            </div>

            <div className="rounded-lg bg-slate-50 px-2.5 py-1.5">
              <span className="text-[10px] text-slate-500 block">Tax Amt</span>
              <span className="font-bold text-slate-900">{formatInr(lineTaxTotal)}</span>
            </div>

            <div className="rounded-lg bg-slate-50 px-2.5 py-1.5">
              <span className="text-[10px] text-slate-500 block">Extra Charges</span>
              <input
                type="number"
                min={0}
                value={additionalCharges}
                onChange={(e) => setAdditionalCharges(e.target.value)}
                className="w-full bg-transparent text-xs font-bold text-slate-900 outline-none"
              />
            </div>

            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5">
              <span className="text-[10px] font-semibold text-emerald-700 block">
                Grand Total (Round {roundOff >= 0 ? `+${roundOff}` : roundOff})
              </span>
              <span className="text-base font-extrabold text-[#163A2E]">
                {formatInr(grandTotal)}
              </span>
            </div>
          </div>

          {/* POS Action Buttons */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              onClick={() => persistProposal()}
              className="h-9 rounded-lg border-slate-200 text-xs font-semibold"
            >
              Save Draft
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              onClick={handleDownloadPdf}
              className="h-9 rounded-lg border-slate-200 text-xs font-semibold"
            >
              <Download className="mr-1 size-3.5" />
              PDF
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={submitting || Boolean(sendingChannel)}
              onClick={() => handleSendChannel('WHATSAPP')}
              className="h-9 rounded-lg border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
            >
              <MessageSquare className="mr-1 size-3.5" />
              {sendingChannel === 'WHATSAPP' ? 'Sending...' : 'WhatsApp'}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={submitting || Boolean(sendingChannel)}
              onClick={() => handleSendChannel('EMAIL')}
              className="h-9 rounded-lg border-blue-200 bg-blue-50 text-xs font-semibold text-blue-800 hover:bg-blue-100"
            >
              <Mail className="mr-1 size-3.5" />
              {sendingChannel === 'EMAIL' ? 'Sending...' : 'Email'}
            </Button>
            <Button
              type="button"
              disabled={submitting}
              onClick={async () => {
                const created = await persistProposal();
                if (created) onClose();
              }}
              className="h-9 rounded-lg bg-[#16A34A] px-4 text-xs font-bold text-white hover:bg-[#15803D]"
            >
              <Send className="mr-1.5 size-3.5" />
              {submitting ? 'Creating...' : 'Create Proposal'}
            </Button>
          </div>
        </div>
      </footer>
    </div>
  );
}
