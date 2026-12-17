'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  CheckCircle2,
  CreditCard,
  Download,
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
import {
  createPosBill,
  createPosHoldBill,
  downloadSalesInvoicePdf,
  fetchPosCatalog,
  fetchPosEligibleLeads,
  fetchPosPlans,
  listPosHoldBills,
  resumePosHoldBill,
} from '@/modules/pos/pos-api';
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
    productId: '',
    planId: '',
    itemCode: '',
    mrp: 0,
    name: '',
    cycle: 'MONTHLY',
    qty: 1,
    price: 0,
    discount: 0,
    taxPct: 0,
  };
}

export default function PosTerminalPage() {
  return (
    <React.Suspense
      fallback={
        <PosFullScreenLoader progress={10} stepLabel="Loading POS Terminal..." />
      }
    >
      <PosTerminalInner />
    </React.Suspense>
  );
}

function PosTerminalInner() {
  const searchParams = useSearchParams();
  const resumeHoldIdParam = searchParams.get('resumeHoldId');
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
    'Pay Later',
    'Multiple',
  ]);

  // Billing State (POS_READY)
  const [customerQuery, setCustomerQuery] = React.useState('');
  const [customerDropdownOpen, setCustomerDropdownOpen] = React.useState(false);
  const [selectedCustomer, setSelectedCustomer] = React.useState(null);
  const [walkInName, setWalkInName] = React.useState('');
  const [walkInPhone, setWalkInPhone] = React.useState('');
  const customerBoxRef = React.useRef(null);

  const [productQuery, setProductQuery] = React.useState('');
  const [productDropdownOpen, setProductDropdownOpen] = React.useState(false);
  const productBoxRef = React.useRef(null);

  const [rows, setRows] = React.useState([createEmptyBillRow()]);
  const [discountType, setDiscountType] = React.useState('PERCENTAGE');
  const [discountValue, setDiscountValue] = React.useState('0');
  const [extraCharges, setExtraCharges] = React.useState('0');
  const [paymentMode, setPaymentMode] = React.useState('UPI');
  const [paymentStatusChoice, setPaymentStatusChoice] = React.useState('FULL_PAID');
  const [customPaidAmount, setCustomPaidAmount] = React.useState('');
  const [partialManuallyEdited, setPartialManuallyEdited] = React.useState(false);
  const [splitManuallyEdited, setSplitManuallyEdited] = React.useState(false);
  const [nextInstallmentDate, setNextInstallmentDate] = React.useState('');
  const [transactionRef, setTransactionRef] = React.useState('');
  const [splitPayments, setSplitPayments] = React.useState([
    { paymentMethod: 'CASH', amount: '', transactionRef: '' },
    { paymentMethod: 'UPI', amount: '', transactionRef: '' },
  ]);
  const [heldBills, setHeldBills] = React.useState([]);
  const [activeHoldBillId, setActiveHoldBillId] = React.useState(null);
  const [submittingBill, setSubmittingBill] = React.useState(false);
  const [holdingBill, setHoldingBill] = React.useState(false);
  const [completedInvoice, setCompletedInvoice] = React.useState(null);
  const billIdempotencyRef = React.useRef(
    `pos-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  );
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
        setStepLabel('Loading products & inventory...');
        const catalog = await fetchPosCatalog().catch(() => null);
        const plansList = catalog?.plans?.length ? catalog.plans : await fetchPosPlans();
        const invProducts = Array.isArray(catalog?.products)
          ? catalog.products.map((p) => ({
              ...p,
              isInventoryProduct: true,
              code: p.sku,
              monthlyPrice: p.unitPrice,
            }))
          : [];
        const planItems = (Array.isArray(plansList) ? plansList : []).map((p) => ({
          ...p,
          isInventoryProduct: false,
        }));
        setProducts([...invProducts, ...planItems]);
        done.products = true;
        updateProgress();
      }

      // 5. Customer Data
      if (!done.customers) {
        setStepLabel('Loading customer directory...');
        const [catalog, leadsList] = await Promise.all([
          fetchPosCatalog().catch(() => ({ customers: [] })),
          fetchPosEligibleLeads('').catch(() => []),
        ]);
        const registered = (Array.isArray(catalog?.customers) ? catalog.customers : []).map(
          (c) => ({ ...c, kind: 'CUSTOMER' }),
        );
        const leads = (Array.isArray(leadsList) ? leadsList : []).map((l) => ({
          ...l,
          kind: 'LEAD',
        }));
        setCustomers([...registered, ...leads]);
        done.customers = true;
        updateProgress();
      }

      // 6. POS Settings & Payment Configuration
      if (!done.payment) {
        setStepLabel('Loading payment configuration & held bills...');
        const [payRes, holds] = await Promise.all([
          api.get('/payment-settings').catch(() => null),
          listPosHoldBills({ status: 'HELD' }).catch(() => []),
        ]);
        const payData = payRes?.data?.data || payRes?.data || null;
        if (payData?.razorpayEnabled) {
          setPaymentMethods([
            'UPI',
            'Card',
            'Razorpay',
            'Cash',
            'Bank Transfer',
            'Pay Later',
            'Multiple',
          ]);
        }
        setHeldBills(Array.isArray(holds) ? holds : []);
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

  const applyHeldBillToCart = React.useCallback((hb) => {
    if (!hb) return;
    const restoredRows = Array.isArray(hb.items) && hb.items.length > 0
      ? hb.items.map((it, idx) => ({
          ...createEmptyBillRow(),
          ...it,
          key: it.key || `${Date.now()}-${idx}`,
        }))
      : [createEmptyBillRow()];
    setRows(restoredRows);
    if (hb.customerSnapshot) {
      setSelectedCustomer(hb.customerSnapshot);
      setCustomerQuery(hb.customerSnapshot.name || '');
    } else {
      setSelectedCustomer(null);
      setCustomerQuery('');
    }
    setDiscountType(hb.discountType || 'PERCENTAGE');
    setDiscountValue(String(hb.discountValue ?? 0));
    setExtraCharges(String(hb.extraCharges ?? 0));
    setActiveHoldBillId(hb.id);
    setHeldBills((prev) => prev.filter((x) => x.id !== hb.id));
  }, []);

  React.useEffect(() => {
    if (posState !== POS_STATE.READY || !resumeHoldIdParam) return;
    const holdId = Number(resumeHoldIdParam);
    if (!Number.isInteger(holdId) || holdId <= 0) return;
    resumePosHoldBill(holdId)
      .then((hb) => {
        applyHeldBillToCart(hb);
        toast.success(`Resumed held bill ${hb.holdNo || `#${holdId}`}`);
      })
      .catch((err) => {
        toast.error(crmError(err) || 'Failed to resume held bill.');
      });
  }, [posState, resumeHoldIdParam, applyHeldBillToCart]);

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

  const addProductRow = (item) => {
    const isProd = Boolean(item?.isInventoryProduct);
    const cycle = isProd ? 'ONE_TIME' : firstCycle(item);
    const price = isProd ? round2(item.unitPrice) : priceForCycle(item, cycle);
    const newRow = {
      key: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      productId: isProd ? String(item.id) : '',
      planId: isProd ? '' : String(item.id),
      itemCode: item.sku || item.code || '',
      mrp: price,
      name: item.name,
      cycle,
      qty: 1,
      price,
      discount: 0,
      taxPct: isProd ? Number(item.taxRate || 0) : 0,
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

  React.useEffect(() => {
    if (paymentMode === 'Pay Later') return;
    if (paymentStatusChoice === 'PARTIALLY_PAID') {
      const half = grandTotal > 0 ? round2(grandTotal / 2) : 0;
      if (!partialManuallyEdited) {
        setCustomPaidAmount(grandTotal > 0 ? String(half) : '');
      }
      if (paymentMode === 'Multiple' && !splitManuallyEdited) {
        setSplitPayments((prev) =>
          prev.map((leg, idx) =>
            idx === 0
              ? { ...leg, amount: grandTotal > 0 ? String(half) : '' }
              : { ...leg, amount: '' },
          ),
        );
      }
    } else if (paymentStatusChoice === 'FULL_PAID') {
      setCustomPaidAmount(grandTotal > 0 ? String(grandTotal) : '');
    }
  }, [grandTotal, paymentStatusChoice, paymentMode, partialManuallyEdited, splitManuallyEdited]);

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
      <div className="fixed inset-0 z-40 flex h-dvh w-screen flex-col overflow-hidden bg-[#F3F6F4] text-slate-900">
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
              <nav className="flex-1 space-y-1 overflow-y-auto p-3 text-xs font-medium">
                <Link
                  href="/admin/pos/orders"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-emerald-50 hover:bg-white/10"
                >
                  <ShoppingCart className="size-4 text-emerald-300" />
                  <span>Orders</span>
                </Link>
                <Link
                  href="/admin/pos/returns"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-emerald-50 hover:bg-white/10"
                >
                  <FileText className="size-4 text-emerald-300" />
                  <span>Credit Note / Returns</span>
                </Link>
                <Link
                  href="/admin/pos/registers"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-emerald-50 hover:bg-white/10"
                >
                  <Package className="size-4 text-emerald-300" />
                  <span>All Registers</span>
                </Link>
                <Link
                  href="/admin/pos/hold-bills"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-emerald-50 hover:bg-white/10"
                >
                  <FileText className="size-4 text-emerald-300" />
                  <span>Hold Bills</span>
                </Link>
                <Link
                  href="/admin/pos/payments"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-emerald-50 hover:bg-white/10"
                >
                  <CreditCard className="size-4 text-emerald-300" />
                  <span>Payment Transactions</span>
                </Link>
                <Link
                  href="/admin/pos/reports"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-emerald-50 hover:bg-white/10"
                >
                  <LayoutDashboard className="size-4 text-emerald-300" />
                  <span>POS Reports</span>
                </Link>
                <div className="my-2 border-t border-white/10" />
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

          {/* Mobile Card List for Billing Items */}
          <div className="space-y-2.5 p-3 md:hidden">
            {rows.map((r, i) => {
              const calc = lineCalc[i] || { total: 0 };
              return (
                <div key={r.key} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-bold text-slate-500">Item #{i + 1}</span>
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-[#163A2E]">{formatInr(calc.total)}</span>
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
                    </div>
                  </div>
                  <input
                    type="text"
                    value={r.name}
                    onChange={(e) => updateRow(r.key, { name: e.target.value })}
                    placeholder="Item or service name..."
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-semibold text-slate-500">Qty</label>
                      <input
                        type="number"
                        min={1}
                        value={r.qty}
                        onChange={(e) => updateRow(r.key, { qty: e.target.value })}
                        className="mt-0.5 h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold text-slate-500">Unit Price</label>
                      <input
                        type="number"
                        min={0}
                        value={r.price}
                        onChange={(e) => updateRow(r.key, { price: e.target.value })}
                        className="mt-0.5 h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold text-slate-500">Discount</label>
                      <input
                        type="number"
                        min={0}
                        value={r.discount}
                        onChange={(e) => updateRow(r.key, { discount: e.target.value })}
                        className="mt-0.5 h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold text-slate-500">Tax %</label>
                      <input
                        type="number"
                        min={0}
                        value={r.taxPct}
                        onChange={(e) => updateRow(r.key, { taxPct: e.target.value })}
                        className="mt-0.5 h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden flex-1 overflow-auto md:block">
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
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900">{selectedCustomer.name}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCustomer(null);
                      setCustomerQuery('');
                    }}
                    className="text-[11px] font-semibold text-rose-600 hover:underline"
                  >
                    Clear
                  </button>
                </div>
                <div className="text-slate-600">{selectedCustomer.phone || '—'}</div>
                <div className="text-slate-600">{selectedCustomer.email || '—'}</div>
              </div>
            ) : (
              <div className="space-y-1.5">
                <p className="text-[11px] text-slate-500">Walk-in customer (optional details):</p>
                <Input
                  value={walkInName}
                  onChange={(e) => setWalkInName(e.target.value)}
                  placeholder="Walk-in customer name"
                  className="h-8 rounded-lg border-slate-200 text-xs"
                />
                <Input
                  value={walkInPhone}
                  onChange={(e) => setWalkInPhone(e.target.value)}
                  placeholder="Mobile number"
                  className="h-8 rounded-lg border-slate-200 text-xs"
                />
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-2.5">
            {paymentMode !== 'Pay Later' && (
              <div className="space-y-1.5">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Payment Status
                </h3>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { key: 'FULL_PAID', label: 'Full Paid' },
                    { key: 'PARTIALLY_PAID', label: 'Partially Paid' },
                  ].map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => {
                        setPaymentStatusChoice(opt.key);
                        if (opt.key === 'FULL_PAID') {
                          setPartialManuallyEdited(false);
                          setSplitManuallyEdited(false);
                          setCustomPaidAmount(grandTotal > 0 ? String(grandTotal) : '');
                          setNextInstallmentDate('');
                        } else if (opt.key === 'PARTIALLY_PAID' && !partialManuallyEdited) {
                          const half = grandTotal > 0 ? round2(grandTotal / 2) : 0;
                          setCustomPaidAmount(grandTotal > 0 ? String(half) : '');
                        }
                      }}
                      className={`rounded-lg border px-2.5 py-2 text-xs font-semibold transition ${
                        paymentStatusChoice === opt.key
                          ? 'border-[#163A2E] bg-[#163A2E] text-white'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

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

            {paymentMode === 'Multiple' ? (
              <div className="mt-2 space-y-2 border-t border-slate-100 pt-2">
                {splitPayments.map((leg, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-1.5">
                    <select
                      value={leg.paymentMethod}
                      onChange={(e) =>
                        setSplitPayments((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, paymentMethod: e.target.value } : x,
                          ),
                        )
                      }
                      className="col-span-4 h-8 rounded-lg border border-slate-200 bg-slate-50 px-1.5 text-[11px] font-semibold"
                    >
                      <option value="CASH">Cash</option>
                      <option value="UPI">UPI</option>
                      <option value="CARD">Card</option>
                      <option value="BANK_TRANSFER">Bank</option>
                    </select>
                    <input
                      type="number"
                      min={0}
                      placeholder="Amount"
                      value={leg.amount}
                      onChange={(e) => {
                        setSplitManuallyEdited(true);
                        setSplitPayments((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, amount: e.target.value } : x,
                          ),
                        );
                      }}
                      className="col-span-4 h-8 rounded-lg border border-slate-200 px-2 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Ref"
                      value={leg.transactionRef || ''}
                      onChange={(e) =>
                        setSplitPayments((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, transactionRef: e.target.value } : x,
                          ),
                        )
                      }
                      className="col-span-4 h-8 rounded-lg border border-slate-200 px-2 text-xs"
                    />
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setSplitPayments((prev) => [
                      ...prev,
                      { paymentMethod: 'CARD', amount: '', transactionRef: '' },
                    ])
                  }
                  className="text-[11px] font-semibold text-[#163A2E] hover:underline"
                >
                  + Add Split Method
                </button>
                {(() => {
                  const splitSum = round2(
                    splitPayments.reduce((s, l) => s + Math.max(0, Number(l.amount || 0)), 0),
                  );
                  const due = Math.max(0, round2(grandTotal - splitSum));
                  return (
                    <div className="flex justify-between rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px]">
                      <span className="text-slate-600">
                        Received: <strong>{formatInr(splitSum)}</strong>
                      </span>
                      <span className={due > 0 ? 'font-bold text-amber-700' : 'font-bold text-emerald-700'}>
                        Due: {formatInr(due)}
                      </span>
                    </div>
                  );
                })()}
              </div>
            ) : paymentMode !== 'Pay Later' ? (
              <div className="mt-2 space-y-2 border-t border-slate-100 pt-2">
                {paymentStatusChoice === 'PARTIALLY_PAID' ? (
                  <>
                    <div className="grid grid-cols-2 gap-1.5">
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-500">
                          Amount Received *
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0.01"
                          max={grandTotal > 0 ? round2(grandTotal - 0.01) : 0}
                          placeholder="50% default"
                          value={customPaidAmount}
                          onChange={(e) => {
                            setPartialManuallyEdited(true);
                            setCustomPaidAmount(e.target.value);
                          }}
                          className="mt-0.5 h-8 w-full rounded-lg border border-amber-300 bg-amber-50/40 px-2 text-xs font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-500">
                          Txn Reference
                        </label>
                        <input
                          type="text"
                          placeholder="UTR / Ref"
                          value={transactionRef}
                          onChange={(e) => setTransactionRef(e.target.value)}
                          className="mt-0.5 h-8 w-full rounded-lg border border-slate-200 px-2 text-xs"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500">
                        Next Installment Due Date (Optional)
                      </label>
                      <input
                        type="date"
                        value={nextInstallmentDate}
                        onChange={(e) => setNextInstallmentDate(e.target.value)}
                        className="mt-0.5 h-8 w-full rounded-lg border border-slate-200 px-2 text-xs"
                      />
                    </div>
                    <div className="flex justify-between rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-900">
                      <span>Outstanding Balance</span>
                      <span>
                        {formatInr(Math.max(0, round2(grandTotal - Math.max(0, Number(customPaidAmount || 0)))))}
                      </span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-1.5">
                      <div className="rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[11px]">
                        <span className="block text-[10px] text-emerald-700">Paid (Full)</span>
                        <span className="font-bold text-[#163A2E]">{formatInr(grandTotal)}</span>
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-500">
                          Txn Reference
                        </label>
                        <input
                          type="text"
                          placeholder="UTR / Ref"
                          value={transactionRef}
                          onChange={(e) => setTransactionRef(e.target.value)}
                          className="mt-0.5 h-8 w-full rounded-lg border border-slate-200 px-2 text-xs"
                        />
                      </div>
                    </div>
                    <div className="flex justify-between rounded-lg bg-slate-50 px-2.5 py-1 text-[11px] text-slate-600">
                      <span>Outstanding Balance</span>
                      <span className="font-bold text-emerald-700">₹0</span>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="mt-1.5 rounded-lg bg-amber-50 px-2.5 py-2 text-[11px] text-amber-800 space-y-0.5">
                <div className="font-semibold">Pay Later (Pending / Unpaid)</div>
                <div>Paid: ₹0 • Outstanding: {formatInr(grandTotal)}</div>
              </div>
            )}
          </div>

          {heldBills.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5 text-xs space-y-2">
              <div className="flex items-center justify-between font-bold text-amber-900">
                <span>Held Bills ({heldBills.length})</span>
                <Link href="/admin/pos/hold-bills" className="text-[11px] underline">
                  View All
                </Link>
              </div>
              {heldBills.slice(0, 5).map((hb) => (
                <button
                  key={hb.id}
                  type="button"
                  onClick={async () => {
                    try {
                      const resumed = await resumePosHoldBill(hb.id);
                      applyHeldBillToCart(resumed);
                      toast.success(`Resumed ${hb.holdNo || 'held bill'}`);
                    } catch (err) {
                      toast.error(crmError(err) || 'Failed to resume bill.');
                    }
                  }}
                  className="flex w-full items-center justify-between rounded-lg bg-white px-2.5 py-1.5 text-left font-semibold text-slate-800 shadow-2xs hover:bg-amber-100/40"
                >
                  <span className="truncate">
                    {hb.customerSnapshot?.name || 'Walk-in'}
                  </span>
                  <span>{formatInr(hb.estimatedTotal ?? hb.total ?? 0)}</span>
                </button>
              ))}
            </div>
          )}
        </aside>
      </div>

      {/* Bottom Summary & Payment Controls */}
      <footer className="relative z-20 shrink-0 border-t border-slate-200 bg-white px-4 py-3 shadow-lg">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="grid flex-1 min-w-0 grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6 text-xs">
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

          <div className="flex flex-wrap items-center justify-end gap-2 shrink-0 overflow-x-auto pb-0.5 sm:pb-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setRows([createEmptyBillRow()]);
                setSelectedCustomer(null);
                setCustomerQuery('');
                setWalkInName('');
                setWalkInPhone('');
                setDiscountValue('0');
                setExtraCharges('0');
                setCustomPaidAmount('');
                setPartialManuallyEdited(false);
                setSplitManuallyEdited(false);
                setPaymentStatusChoice('FULL_PAID');
                setNextInstallmentDate('');
                setTransactionRef('');
                setActiveHoldBillId(null);
                billIdempotencyRef.current = `pos-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
              }}
              className="h-9 shrink-0 whitespace-nowrap rounded-lg border-slate-200 px-3 text-xs font-semibold"
            >
              Clear
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={holdingBill || submittingBill}
              onClick={async () => {
                const valid = rows.filter((r) => String(r.name || '').trim());
                if (valid.length === 0) {
                  toast.error('Add at least one item to place a bill on hold.');
                  return;
                }
                setHoldingBill(true);
                try {
                  const createdHold = await createPosHoldBill({
                    customerId:
                      selectedCustomer?.kind === 'CUSTOMER'
                        ? selectedCustomer.id
                        : undefined,
                    leadId:
                      selectedCustomer?.kind === 'LEAD'
                        ? selectedCustomer.id
                        : undefined,
                    customerSnapshot: selectedCustomer || (walkInName || walkInPhone ? { name: walkInName || 'Walk-In Customer', phone: walkInPhone } : null),
                    storeName: storeInfo.name,
                    branchName: storeInfo.branch,
                    items: valid,
                    discountType,
                    discountValue: Number(discountValue || 0),
                    extraCharges: Number(extraCharges || 0),
                    estimatedTotal: grandTotal,
                  });
                  setHeldBills((prev) => [createdHold, ...prev]);
                  setRows([createEmptyBillRow()]);
                  setSelectedCustomer(null);
                  setCustomerQuery('');
                  setWalkInName('');
                  setWalkInPhone('');
                  setDiscountValue('0');
                  setExtraCharges('0');
                  setActiveHoldBillId(null);
                  toast.success(`Bill held (${createdHold.holdNo})`);
                } catch (err) {
                  toast.error(crmError(err) || 'Failed to hold bill.');
                } finally {
                  setHoldingBill(false);
                }
              }}
              className="h-9 shrink-0 whitespace-nowrap rounded-lg border-amber-200 bg-amber-50 px-3 text-xs font-semibold text-amber-800"
            >
              {holdingBill ? 'Holding...' : 'Hold Bill'}
            </Button>
            <Button
              type="button"
              disabled={submittingBill || holdingBill}
              onClick={async () => {
                const validItems = rows.filter(
                  (r) => String(r.name || '').trim() && Number(r.qty || 0) > 0,
                );
                if (validItems.length === 0 || grandTotal <= 0) {
                  toast.error('Add at least one valid item before completing billing.');
                  return;
                }
                setSubmittingBill(true);
                try {
                  const methodKey = paymentMode
                    .toUpperCase()
                    .replace(/\s+/g, '_');
                  const payload = {
                    idempotencyKey: billIdempotencyRef.current,
                    holdBillId: activeHoldBillId || undefined,
                    customerId:
                      selectedCustomer?.kind === 'CUSTOMER'
                        ? selectedCustomer.id
                        : undefined,
                    leadId:
                      selectedCustomer?.kind === 'LEAD'
                        ? selectedCustomer.id
                        : undefined,
                    walkInName: !selectedCustomer ? walkInName || undefined : undefined,
                    walkInPhone: !selectedCustomer ? walkInPhone || undefined : undefined,
                    storeName: storeInfo.name,
                    branchName: storeInfo.branch,
                    salespersonName: salesperson,
                    discountType,
                    discountValue: Number(discountValue || 0),
                    extraCharges: Number(extraCharges || 0),
                    items: validItems.map((r) => ({
                      productId: r.productId ? Number(r.productId) : undefined,
                      planId: r.planId ? Number(r.planId) : undefined,
                      itemCode: r.itemCode || undefined,
                      mrp: Number(r.mrp || r.price || 0),
                      name: r.name,
                      cycle: r.cycle,
                      qty: Number(r.qty || 1),
                      price: Number(r.price || 0),
                      discount: Number(r.discount || 0),
                      taxPct: Number(r.taxPct || 0),
                    })),
                  };

                    payload.paymentStatusIntent =
                      methodKey === 'PAY_LATER' ? 'PAY_LATER' : paymentStatusChoice;
                    if (nextInstallmentDate) {
                      payload.nextInstallmentDate = nextInstallmentDate;
                    }
                    if (methodKey === 'MULTIPLE') {
                      const legs = splitPayments
                        .filter((l) => Number(l.amount || 0) > 0)
                        .map((l) => ({
                          paymentMethod: l.paymentMethod,
                          amount: Number(l.amount),
                          transactionRef: l.transactionRef || undefined,
                        }));
                      const legSum = round2(legs.reduce((s, l) => s + l.amount, 0));
                      if (legs.length === 0) {
                        toast.error('Enter at least one split payment amount.');
                        setSubmittingBill(false);
                        return;
                      }
                      if (legSum > grandTotal + 0.01) {
                        toast.error('Total split payments cannot exceed net payable.');
                        setSubmittingBill(false);
                        return;
                      }
                      if (paymentStatusChoice === 'FULL_PAID' && Math.abs(legSum - grandTotal) > 0.01) {
                        toast.error('Full Paid split payments must equal the net payable amount.');
                        setSubmittingBill(false);
                        return;
                      }
                      if (paymentStatusChoice === 'PARTIALLY_PAID' && (legSum <= 0 || legSum >= grandTotal - 0.01)) {
                        toast.error('Partially Paid amount must be greater than ₹0 and less than net payable.');
                        setSubmittingBill(false);
                        return;
                      }
                      payload.payments = legs;
                    } else if (methodKey === 'PAY_LATER') {
                      payload.paymentMethod = 'PAY_LATER';
                      payload.paidAmount = 0;
                    } else {
                      payload.paymentMethod = methodKey;
                      if (paymentStatusChoice === 'PARTIALLY_PAID') {
                        const entered = Number(customPaidAmount || 0);
                        if (!Number.isFinite(entered) || entered <= 0 || entered >= grandTotal) {
                          toast.error('Enter a partial amount greater than ₹0 and less than net payable.');
                          setSubmittingBill(false);
                          return;
                        }
                        payload.paidAmount = round2(entered);
                      } else {
                        payload.paidAmount = grandTotal;
                      }
                      payload.transactionRef = transactionRef || undefined;
                    }

                    const res = await createPosBill(payload);
                    const inv = res?.invoice;
                    setCompletedInvoice(inv);
                    setRows([createEmptyBillRow()]);
                    setSelectedCustomer(null);
                    setCustomerQuery('');
                    setWalkInName('');
                    setWalkInPhone('');
                    setDiscountValue('0');
                    setExtraCharges('0');
                    setCustomPaidAmount('');
                    setPartialManuallyEdited(false);
                    setSplitManuallyEdited(false);
                    setNextInstallmentDate('');
                    setPaymentStatusChoice('FULL_PAID');
                    setTransactionRef('');
                    setSplitPayments([
                      { paymentMethod: 'CASH', amount: '', transactionRef: '' },
                      { paymentMethod: 'UPI', amount: '', transactionRef: '' },
                    ]);
                    setActiveHoldBillId(null);
                  billIdempotencyRef.current = `pos-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
                  toast.success(
                    `Invoice ${inv?.invoiceNo || ''} created (${formatInr(inv?.totalAmount ?? grandTotal)})`,
                  );
                } catch (err) {
                  toast.error(crmError(err) || 'Failed to complete POS bill.');
                } finally {
                  setSubmittingBill(false);
                }
              }}
              className="h-9 shrink-0 whitespace-nowrap rounded-lg bg-[#16A34A] px-4 text-xs font-bold text-white shadow-sm hover:bg-[#15803D] disabled:opacity-60"
            >
              {submittingBill ? 'Processing...' : `Complete Sale (${paymentMode})`}
            </Button>
          </div>
        </div>
      </footer>

      {/* Completed Invoice Modal */}
      {completedInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-emerald-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="flex size-11 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="size-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  POS Invoice Generated
                </h3>
                <p className="text-xs font-semibold text-emerald-700">
                  {completedInvoice.invoiceNo}
                </p>
              </div>
            </div>
            <div className="mt-4 space-y-2 rounded-xl bg-slate-50 p-3.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Customer</span>
                <span className="font-semibold text-slate-900">
                  {completedInvoice.isWalkIn
                    ? completedInvoice.walkInName || 'Walk-In Customer'
                    : completedInvoice.customer?.name || 'Customer'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Payment Mode</span>
                <span className="font-semibold text-slate-900">
                  {completedInvoice.paymentMode || '—'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Payment Status</span>
                <span className="font-bold text-[#163A2E]">
                  {String(completedInvoice.status || '').replace(/_/g, ' ')}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Grand Total</span>
                <span className="font-bold text-slate-900">
                  {formatInr(completedInvoice.totalAmount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Paid Amount</span>
                <span className="font-semibold text-emerald-700">
                  {formatInr(completedInvoice.paidAmount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Balance Due</span>
                <span className="font-semibold text-amber-700">
                  {formatInr(completedInvoice.balanceAmount)}
                </span>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  downloadSalesInvoicePdf(
                    completedInvoice.id,
                    `${completedInvoice.invoiceNo}.pdf`,
                  ).catch((e) => toast.error(e.message))
                }
                className="h-9 rounded-lg text-xs font-semibold"
              >
                <Download className="mr-1.5 size-3.5" />
                Download PDF
              </Button>
              <Link
                href="/admin/pos/orders"
                className="inline-flex h-9 items-center rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                View POS Orders
              </Link>
              <Button
                type="button"
                onClick={() => setCompletedInvoice(null)}
                className="h-9 rounded-lg bg-[#163A2E] px-4 text-xs font-semibold text-white hover:bg-[#204C3D]"
              >
                New Bill
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
    </>
  );
}
