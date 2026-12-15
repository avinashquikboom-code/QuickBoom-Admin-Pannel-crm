'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  CreditCard,
  FileText,
  LayoutDashboard,
  Menu,
  Package,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { PosFullScreenLoader } from '@/components/pos/PosFullScreenLoader';
import { toast } from '@/hooks/use-toast';
import { readSession } from '@/lib/auth/admin-session';
import { crmError } from '@/modules/crm/crm-api';
import { fetchPosEligibleLeads, fetchPosPlans } from '@/modules/pos/pos-api';
import api from '../../../../lib/api';

const POS_STATE = {
  INITIALIZING: 'POS_INITIALIZING',
  READY: 'POS_READY',
  ERROR: 'POS_ERROR',
};

const PLAN_TYPES = [
  { value: 'MONTHLY', label: 'Monthly', priceKey: 'monthlyPrice' },
  { value: 'QUARTERLY', label: 'Quarterly', priceKey: 'quarterlyPrice' },
  { value: 'HALF_YEARLY', label: 'Half-Yearly', priceKey: 'halfYearlyPrice' },
  { value: 'YEARLY', label: 'Yearly', priceKey: 'yearlyPrice' },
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

function priceForCycle(plan, cycle) {
  const meta = PLAN_TYPES.find((t) => t.value === cycle);
  if (!plan || !meta) return 0;
  const raw = plan[meta.priceKey];
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? round2(n) : 0;
}

function firstCycle(plan) {
  const found = PLAN_TYPES.find(
    (t) => plan?.[t.priceKey] !== null && plan?.[t.priceKey] !== undefined,
  );
  return found ? found.value : 'MONTHLY';
}

function createEmptyBillRow() {
  return {
    key: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    planId: '',
    name: '',
    cycle: 'MONTHLY',
    qty: 1,
    price: 0,
    discount: 0,
    taxPct: 0,
  };
}

export default function PosTerminalPage() {
  const [posState, setPosState] = React.useState(POS_STATE.INITIALIZING);
  const [progress, setProgress] = React.useState(0);
  const [stepLabel, setStepLabel] = React.useState('Validating session...');
  const [initError, setInitError] = React.useState('');
  const [loaderDismissed, setLoaderDismissed] = React.useState(false);

  // Track completed steps so Retry only re-runs failed steps
  const completedStepsRef = React.useRef({
    auth: false,
    store: false,
    salesperson: false,
    products: false,
    customers: false,
    payment: false,
  });
  const initInFlightRef = React.useRef(false);

  // Initialized POS Data
  const [storeInfo, setStoreInfo] = React.useState({
    name: 'QB Suite Store',
    branch: 'Main Branch',
  });
  const [salesperson, setSalesperson] = React.useState('Admin');
  const [products, setProducts] = React.useState([]);
  const [customers, setCustomers] = React.useState([]);
  const [paymentMethods, setPaymentMethods] = React.useState([
    'Cash',
    'UPI',
    'Card',
    'Bank Transfer',
  ]);

  // Billing State (POS_READY)
  const [customerQuery, setCustomerQuery] = React.useState('');
  const [customerDropdownOpen, setCustomerDropdownOpen] = React.useState(false);
  const [selectedCustomer, setSelectedCustomer] = React.useState(null);
  const customerBoxRef = React.useRef(null);

  const [productQuery, setProductQuery] = React.useState('');
  const [productDropdownOpen, setProductDropdownOpen] = React.useState(false);
  const productBoxRef = React.useRef(null);

  const [rows, setRows] = React.useState([createEmptyBillRow()]);
  const [discountType, setDiscountType] = React.useState('PERCENTAGE');
  const [discountValue, setDiscountValue] = React.useState('0');
  const [extraCharges, setExtraCharges] = React.useState('0');
  const [paymentMode, setPaymentMode] = React.useState('UPI');
  const [heldBills, setHeldBills] = React.useState([]);
  const [menuOpen, setMenuOpen] = React.useState(false);

  const runInitialization = React.useCallback(async () => {
    if (initInFlightRef.current) return;
    initInFlightRef.current = true;
    setLoaderDismissed(false);
    setPosState(POS_STATE.INITIALIZING);
    setInitError('');

    const done = completedStepsRef.current;
    const totalSteps = 6;
    const updateProgress = () => {
      const count = Object.values(done).filter(Boolean).length;
      setProgress(Math.round((count / totalSteps) * 100));
    };
    updateProgress();

    try {
      // 1. Authentication & Permission Validation
      if (!done.auth) {
        setStepLabel('Validating authentication & permissions...');
        const session = readSession();
        if (!session?.user) {
          const authRes = await api.get('/auth/profile').catch(() => null);
          if (!authRes?.data) {
            throw new Error('Authentication session invalid or expired. Please sign in again.');
          }
        }
        done.auth = true;
        updateProgress();
      }

      // 2. Store & Branch Configuration
      if (!done.store) {
        setStepLabel('Loading store & branch configuration...');
        const settingsRes = await api
          .get('/settings/general')
          .catch(() => null);
        const cfg = settingsRes?.data?.data || settingsRes?.data || {};
        setStoreInfo({
          name: cfg.companyName || cfg.businessName || 'QB Suite Store',
          branch: cfg.branchName || cfg.city || 'Main Branch',
        });
        done.store = true;
        updateProgress();
      }

      // 3. Salesperson Information
      if (!done.salesperson) {
        setStepLabel('Loading salesperson profile...');
        const user = readSession()?.user;
        const name =
          [user?.firstName, user?.lastName].filter(Boolean).join(' ').trim() ||
          user?.name ||
          user?.email ||
          'Cashier';
        setSalesperson(name);
        done.salesperson = true;
        updateProgress();
      }

      // 4. Product & Inventory Data
      if (!done.products) {
        setStepLabel('Loading products & packages...');
        const plansList = await fetchPosPlans();
        setProducts(plansList);
        done.products = true;
        updateProgress();
      }

      // 5. Customer Data
      if (!done.customers) {
        setStepLabel('Loading customer directory...');
        const leadsList = await fetchPosEligibleLeads('');
        setCustomers(leadsList);
        done.customers = true;
        updateProgress();
      }

      // 6. POS Settings & Payment Configuration
      if (!done.payment) {
        setStepLabel('Loading payment configuration...');
        const payRes = await api.get('/payment-settings').catch(() => null);
        const payData = payRes?.data?.data || payRes?.data || null;
        if (payData?.razorpayEnabled) {
          setPaymentMethods(['UPI', 'Card', 'Razorpay', 'Cash', 'Bank Transfer']);
        }
        done.payment = true;
        updateProgress();
      }

      setProgress(100);
      setStepLabel('POS Ready');
      setPosState(POS_STATE.READY);
    } catch (err) {
      setInitError(crmError(err) || err?.message || 'Failed to initialize POS terminal.');
      setPosState(POS_STATE.ERROR);
    } finally {
      initInFlightRef.current = false;
    }
  }, []);

  React.useEffect(() => {
    runInitialization();
  }, [runInitialization]);

  React.useEffect(() => {
    const onDocClick = (e) => {
      if (customerBoxRef.current && !customerBoxRef.current.contains(e.target)) {
        setCustomerDropdownOpen(false);
      }
      if (productBoxRef.current && !productBoxRef.current.contains(e.target)) {
        setProductDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const filteredCustomers = React.useMemo(() => {
    const q = customerQuery.trim().toLowerCase();
    if (!q) return customers.slice(0, 20);
    return customers
      .filter(
        (c) =>
          String(c.name || '').toLowerCase().includes(q) ||
          String(c.phone || '').toLowerCase().includes(q) ||
          String(c.email || '').toLowerCase().includes(q),
      )
      .slice(0, 20);
  }, [customers, customerQuery]);

  const filteredProducts = React.useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        String(p.name || '').toLowerCase().includes(q) ||
        String(p.code || '').toLowerCase().includes(q),
    );
  }, [products, productQuery]);

  const addProductRow = (plan) => {
    const cycle = firstCycle(plan);
    const price = priceForCycle(plan, cycle);
    const newRow = {
      key: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      planId: String(plan.id),
      name: plan.name,
      cycle,
      qty: 1,
      price,
      discount: 0,
      taxPct: 0,
    };
    setRows((prev) => {
      if (prev.length === 1 && !prev[0].name.trim() && Number(prev[0].price) === 0) {
        return [newRow];
      }
      return [...prev, newRow];
    });
    setProductQuery('');
    setProductDropdownOpen(false);
  };

  const updateRow = (key, patch) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.key !== key) return row;
        const next = { ...row, ...patch };
        if (patch.planId !== undefined) {
          const found = products.find((p) => String(p.id) === String(patch.planId));
          if (found) {
            next.name = found.name;
            next.cycle = firstCycle(found);
            next.price = priceForCycle(found, next.cycle);
          }
        } else if (patch.cycle !== undefined && next.planId) {
          const found = products.find((p) => String(p.id) === String(next.planId));
          if (found) next.price = priceForCycle(found, patch.cycle);
        }
        return next;
      }),
    );
  };

  const lineCalc = React.useMemo(
    () =>
      rows.map((r) => {
        const qty = Math.max(0, Number(r.qty || 0));
        const price = Math.max(0, Number(r.price || 0));
        const disc = Math.max(0, Number(r.discount || 0));
        const taxPct = Math.max(0, Number(r.taxPct || 0));
        const base = round2(qty * price);
        const afterDisc = Math.max(0, round2(base - disc));
        const tax = round2((afterDisc * taxPct) / 100);
        return { base, disc, tax, total: round2(afterDisc + tax) };
      }),
    [rows],
  );

  const subtotal = round2(lineCalc.reduce((s, l) => s + l.base, 0));
  const lineDiscTotal = round2(lineCalc.reduce((s, l) => s + l.disc, 0));
  const taxTotal = round2(lineCalc.reduce((s, l) => s + l.tax, 0));
  const numDisc = Math.max(0, Number(discountValue || 0));
  const globalDisc =
    discountType === 'PERCENTAGE'
      ? round2((Math.max(0, subtotal - lineDiscTotal) * Math.min(100, numDisc)) / 100)
      : Math.min(Math.max(0, subtotal - lineDiscTotal), round2(numDisc));
  const totalDiscount = round2(lineDiscTotal + globalDisc);
  const extra = Math.max(0, round2(Number(extraCharges || 0)));
  const rawTotal = round2(Math.max(0, subtotal - totalDiscount) + taxTotal + extra);
  const grandTotal = Math.round(rawTotal);
  const roundOff = round2(grandTotal - rawTotal);

  const handleLoaderFadeComplete = React.useCallback(() => {
    setLoaderDismissed(true);
  }, []);

  // ── STATE 1 & ERROR: POS_INITIALIZING / POS_ERROR ──────────────────────────
  if (posState === POS_STATE.INITIALIZING || posState === POS_STATE.ERROR) {
    return (
      <PosFullScreenLoader
        progress={progress}
        stepLabel={stepLabel}
        isReady={false}
        error={posState === POS_STATE.ERROR ? initError : ''}
        onRetry={runInitialization}
      />
    );
  }

  // ── STATE 2: POS_READY (Full-Screen Vasy POS Billing Workspace) ─────────────
  return (
    <>
      {!loaderDismissed && (
        <PosFullScreenLoader
          progress={100}
          stepLabel="POS Ready"
          isReady
          onFadeComplete={handleLoaderFadeComplete}
        />
      )}
      <div className="fixed inset-0 z-40 flex flex-col bg-[#F3F6F4] text-slate-900">
        {/* Slide-over POS Menu Drawer */}
        {menuOpen && (
          <div className="fixed inset-0 z-50 flex">
            <div
              onClick={() => setMenuOpen(false)}
              className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            />
            <aside className="relative z-10 flex h-full w-64 flex-col bg-[#163A2E] text-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
                <span className="text-sm font-bold tracking-tight">QB Suite POS</span>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="inline-flex size-7 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20"
                >
                  <X className="size-4" />
                </button>
              </div>
              <nav className="flex-1 space-y-1 p-3 text-xs font-medium">
                <Link
                  href="/admin/dashboard"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-emerald-50 hover:bg-white/10"
                >
                  <LayoutDashboard className="size-4 text-emerald-300" />
                  <span>Admin Dashboard</span>
                </Link>
                <Link
                  href="/admin/master/point-of-sale"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-emerald-50 hover:bg-white/10"
                >
                  <FileText className="size-4 text-emerald-300" />
                  <span>POS Proposals</span>
                </Link>
                <Link
                  href="/admin/crm/leads"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-emerald-50 hover:bg-white/10"
                >
                  <UserPlus className="size-4 text-emerald-300" />
                  <span>CRM Leads</span>
                </Link>
                <Link
                  href="/admin/crm/customers"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-emerald-50 hover:bg-white/10"
                >
                  <User className="size-4 text-emerald-300" />
                  <span>Customers</span>
                </Link>
                <Link
                  href="/admin/customer/invoices"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-emerald-50 hover:bg-white/10"
                >
                  <CreditCard className="size-4 text-emerald-300" />
                  <span>Invoices</span>
                </Link>
              </nav>
            </aside>
          </div>
        )}

      {/* Top POS Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-[#163A2E] px-4 py-2.5 text-white">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open navigation menu"
            className="inline-flex size-8 items-center justify-center rounded-lg bg-white/10 text-white transition-colors hover:bg-white/20"
          >
            <Menu className="size-4" />
          </button>
          <div className="flex items-center gap-2">
            <Image
              src="/app_logo.png"
              alt="QB Suite POS"
              width={28}
              height={28}
              className="size-7 rounded-lg bg-white object-contain p-0.5"
            />
            <div>
              <h1 className="text-sm font-bold leading-tight">
                {storeInfo.name} — POS Terminal
              </h1>
              <p className="text-[11px] text-emerald-200">
                {storeInfo.branch} • Cashier: {salesperson}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/admin/master/point-of-sale"
            className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-emerald-100 hover:bg-white/20"
          >
            <FileText className="size-3.5" />
            <span>Proposals</span>
          </Link>
        </div>
      </header>

      {/* Search Bar Row */}
      <div className="border-b border-slate-200 bg-white px-4 py-2.5">
        <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-12">
          <div ref={customerBoxRef} className="relative lg:col-span-5">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                <Input
                  value={customerQuery}
                  onFocus={() => setCustomerDropdownOpen(true)}
                  onChange={(e) => {
                    setCustomerQuery(e.target.value);
                    setCustomerDropdownOpen(true);
                  }}
                  placeholder="Search Customer by name, mobile, or email..."
                  className="h-9 rounded-lg border-slate-200 bg-slate-50 pl-9 text-xs focus-visible:bg-white"
                />
              </div>
              <Link
                href="/admin/crm/leads"
                className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-emerald-50"
              >
                <UserPlus className="size-3.5 text-emerald-600" />
                <span className="hidden sm:inline">Add</span>
              </Link>
            </div>
            {customerDropdownOpen && (
              <div className="absolute z-40 mt-1 max-h-56 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
                {filteredCustomers.length === 0 ? (
                  <div className="p-3 text-xs text-slate-500">No customers found.</div>
                ) : (
                  filteredCustomers.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setSelectedCustomer(c);
                        setCustomerQuery(c.name || '');
                        setCustomerDropdownOpen(false);
                      }}
                      className="flex w-full items-center justify-between border-b border-slate-100 px-3 py-2 text-left text-xs last:border-b-0 hover:bg-emerald-50"
                    >
                      <div>
                        <div className="font-semibold text-slate-900">{c.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {[c.phone, c.email].filter(Boolean).join(' • ') || '—'}
                        </div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          <div ref={productBoxRef} className="relative lg:col-span-7">
            <div className="relative">
              <Package className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-emerald-600" />
              <Input
                value={productQuery}
                onFocus={() => setProductDropdownOpen(true)}
                onChange={(e) => {
                  setProductQuery(e.target.value);
                  setProductDropdownOpen(true);
                }}
                placeholder="Scan or search product / subscription plan..."
                className="h-9 rounded-lg border-slate-200 bg-slate-50 pl-9 text-xs focus-visible:bg-white"
              />
            </div>
            {productDropdownOpen && (
              <div className="absolute z-40 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
                {filteredProducts.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => addProductRow(p)}
                    className="flex w-full items-center justify-between border-b border-slate-100 px-3 py-2 text-left text-xs last:border-b-0 hover:bg-emerald-50"
                  >
                    <div>
                      <div className="font-semibold text-slate-900">{p.name}</div>
                      <div className="text-[11px] text-slate-500">{p.code}</div>
                    </div>
                    <span className="font-bold text-[#163A2E]">
                      {formatInr(priceForCycle(p, firstCycle(p)))}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Grid: Billing Table + Right Sidebar */}
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 lg:flex-row lg:overflow-hidden">
        <div className="flex min-h-0 flex-1 flex-col rounded-xl border border-slate-200 bg-white shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
            <div className="flex items-center gap-2">
              <ShoppingCart className="size-4 text-[#16A34A]" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Billing Items ({rows.filter((r) => r.name.trim()).length})
              </h2>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={() => setRows((prev) => [...prev, createEmptyBillRow()])}
              className="h-8 rounded-lg bg-[#163A2E] px-3 text-xs font-semibold text-white hover:bg-[#204C3D]"
            >
              <Plus className="mr-1 size-3.5" />
              Add Row
            </Button>
          </div>

          <div className="flex-1 overflow-auto">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-3 py-2.5 w-10">#</th>
                  <th className="px-3 py-2.5">Item / Plan</th>
                  <th className="px-3 py-2.5 w-20">Qty</th>
                  <th className="px-3 py-2.5 w-32">Cycle</th>
                  <th className="px-3 py-2.5 w-28">Unit Price</th>
                  <th className="px-3 py-2.5 w-24">Discount</th>
                  <th className="px-3 py-2.5 w-20">Tax %</th>
                  <th className="px-3 py-2.5 w-28 text-right">Total</th>
                  <th className="px-3 py-2.5 w-12 text-center">Del</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r, i) => {
                  const calc = lineCalc[i] || { total: 0 };
                  return (
                    <tr key={r.key} className="hover:bg-emerald-50/30">
                      <td className="px-3 py-2 font-mono text-slate-400">{i + 1}</td>
                      <td className="px-3 py-2">
                        <input
                          type="text"
                          value={r.name}
                          onChange={(e) => updateRow(r.key, { name: e.target.value })}
                          placeholder="Item or service name..."
                          className="h-8 w-full rounded-lg border border-slate-200 px-2.5 text-xs"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          min={1}
                          value={r.qty}
                          onChange={(e) => updateRow(r.key, { qty: e.target.value })}
                          className="h-8 w-full rounded-lg border border-slate-200 px-2 text-xs"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <select
                          value={r.cycle}
                          onChange={(e) => updateRow(r.key, { cycle: e.target.value })}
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
                          value={r.price}
                          onChange={(e) => updateRow(r.key, { price: e.target.value })}
                          className="h-8 w-full rounded-lg border border-slate-200 px-2 text-xs font-semibold"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          min={0}
                          value={r.discount}
                          onChange={(e) => updateRow(r.key, { discount: e.target.value })}
                          className="h-8 w-full rounded-lg border border-slate-200 px-2 text-xs"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={r.taxPct}
                          onChange={(e) => updateRow(r.key, { taxPct: e.target.value })}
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
                            setRows((prev) =>
                              prev.length > 1
                                ? prev.filter((item) => item.key !== r.key)
                                : [createEmptyBillRow()],
                            )
                          }
                          className="rounded-lg p-1 text-rose-500 hover:bg-rose-50"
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
        </div>

        {/* Right Sidebar */}
        <aside className="flex w-full shrink-0 flex-col gap-3 lg:w-[320px]">
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-2">
            <h3 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <User className="size-3.5 text-emerald-600" />
              Customer Info
            </h3>
            {selectedCustomer ? (
              <div className="rounded-lg bg-slate-50 p-2.5 text-xs space-y-1">
                <div className="font-bold text-slate-900">{selectedCustomer.name}</div>
                <div className="text-slate-600">{selectedCustomer.phone || '—'}</div>
                <div className="text-slate-600">{selectedCustomer.email || '—'}</div>
              </div>
            ) : (
              <p className="text-xs text-slate-400">Walk-in / Select customer above</p>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-2">
            <h3 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <CreditCard className="size-3.5 text-emerald-600" />
              Payment Mode
            </h3>
            <div className="grid grid-cols-2 gap-1.5">
              {paymentMethods.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPaymentMode(m)}
                  className={`rounded-lg border px-2.5 py-2 text-xs font-semibold transition ${
                    paymentMode === m
                      ? 'border-[#16A34A] bg-emerald-50 text-[#163A2E]'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {heldBills.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5 text-xs space-y-2">
              <div className="font-bold text-amber-900">
                Held Bills ({heldBills.length})
              </div>
              {heldBills.map((hb) => (
                <button
                  key={hb.id}
                  type="button"
                  onClick={() => {
                    setRows(hb.rows);
                    setSelectedCustomer(hb.customer);
                    setHeldBills((prev) => prev.filter((x) => x.id !== hb.id));
                  }}
                  className="flex w-full items-center justify-between rounded-lg bg-white px-2.5 py-1.5 text-left font-semibold text-slate-800 shadow-2xs"
                >
                  <span>{hb.customer?.name || 'Walk-in'}</span>
                  <span>{formatInr(hb.total)}</span>
                </button>
              ))}
            </div>
          )}
        </aside>
      </div>

      {/* Bottom Summary & Payment Controls */}
      <footer className="border-t border-slate-200 bg-white px-4 py-3 shadow-lg">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-6 text-xs">
            <div className="rounded-lg bg-slate-50 px-2.5 py-1.5">
              <span className="text-[10px] text-slate-500 block">Subtotal</span>
              <span className="font-bold text-slate-900">{formatInr(subtotal)}</span>
            </div>
            <div className="rounded-lg bg-slate-50 px-2.5 py-1.5">
              <span className="text-[10px] text-slate-500 block">Discount Type</span>
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value)}
                className="w-full bg-transparent text-xs font-bold outline-none"
              >
                <option value="PERCENTAGE">%</option>
                <option value="FLAT">₹</option>
              </select>
            </div>
            <div className="rounded-lg bg-slate-50 px-2.5 py-1.5">
              <span className="text-[10px] text-slate-500 block">Discount</span>
              <input
                type="number"
                min={0}
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                className="w-full bg-transparent text-xs font-bold outline-none"
              />
            </div>
            <div className="rounded-lg bg-slate-50 px-2.5 py-1.5">
              <span className="text-[10px] text-slate-500 block">Tax</span>
              <span className="font-bold text-slate-900">{formatInr(taxTotal)}</span>
            </div>
            <div className="rounded-lg bg-slate-50 px-2.5 py-1.5">
              <span className="text-[10px] text-slate-500 block">Extra Charges</span>
              <input
                type="number"
                min={0}
                value={extraCharges}
                onChange={(e) => setExtraCharges(e.target.value)}
                className="w-full bg-transparent text-xs font-bold outline-none"
              />
            </div>
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5">
              <span className="text-[10px] font-semibold text-emerald-700 block">
                Net Payable ({roundOff >= 0 ? `+${roundOff}` : roundOff})
              </span>
              <span className="text-base font-extrabold text-[#163A2E]">
                {formatInr(grandTotal)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setRows([createEmptyBillRow()]);
                setSelectedCustomer(null);
                setCustomerQuery('');
                setDiscountValue('0');
                setExtraCharges('0');
              }}
              className="h-9 rounded-lg border-slate-200 text-xs font-semibold"
            >
              Clear
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setHeldBills((prev) => [
                  ...prev,
                  {
                    id: Date.now(),
                    rows,
                    customer: selectedCustomer,
                    total: grandTotal,
                  },
                ]);
                setRows([createEmptyBillRow()]);
                setSelectedCustomer(null);
                setCustomerQuery('');
                toast.success('Bill placed on hold');
              }}
              className="h-9 rounded-lg border-amber-200 bg-amber-50 text-xs font-semibold text-amber-800"
            >
              Hold Bill
            </Button>
            <Button
              type="button"
              onClick={() => {
                if (grandTotal <= 0) {
                  toast.error('Add at least one item before completing billing.');
                  return;
                }
                toast.success(
                  `POS Bill (${formatInr(grandTotal)}) recorded via ${paymentMode}`,
                );
              }}
              className="h-9 rounded-lg bg-[#16A34A] px-4 text-xs font-bold text-white hover:bg-[#15803D]"
            >
              Complete ({paymentMode})
            </Button>
          </div>
        </div>
      </footer>
    </div>
    </>
  );
}
