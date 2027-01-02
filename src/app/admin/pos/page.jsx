'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  CheckCircle2,
  Download,
  FileText,
  History,
  Home,
  LogOut,
  Package,
  Plus,
  Receipt,
  Search,
  ShoppingCart,
  Sparkles,
  Trash2,
  User,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { PosFullScreenLoader } from '@/components/pos/PosFullScreenLoader';
import { PosCustomerPaymentHistoryModal } from '@/components/pos/PosCustomerPaymentHistoryModal';
import { PosGstinVerificationBox } from '@/components/pos/PosGstinVerificationBox';
import { LastBillInfoCard } from '@/components/pos/LastBillInfoCard';
import { PosTelecallerCard } from '@/components/pos/PosTelecallerCard';
import { PosProposalHistoryDrawer } from '@/components/pos/PosProposalHistoryDrawer';
import { PosProposalListModal } from '@/components/pos/PosProposalListModal';
import { PosInvoiceListModal } from '@/components/pos/PosInvoiceListModal';
import { toast } from '@/hooks/use-toast';
import { readSession } from '@/lib/auth/admin-session';
import { getStoredPosContext, logoutPos } from '@/lib/auth/pos-login';
import { crmError } from '@/modules/crm/crm-api';
import {
  createPosBill,
  createPosHoldBill,
  downloadSalesInvoicePdf,
  fetchPosCatalog,
  fetchPosCustomerGstProfiles,
  fetchPosCustomerPaymentHistory,
  fetchPosCustomerProposals,
  fetchPosEligibleLeads,
  fetchPosPlans,
  fetchPosTaxConfig,
  fetchPosTelecallers,
  generateInvoiceFromPosProposal,
  generatePosProposal,
  listPosHoldBills,
  listPosOrders,
  listPosProposals,
  previewPosBilling,
  previewPosTax,
  resumePosHoldBill,
} from '@/modules/pos/pos-api';
import { calculateBillingSummary } from '@/modules/pos/pos-billing-engine';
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
  { value: 'ADD_ON', label: 'Add-on', priceKey: null },
  { value: 'ONE_TIME', label: 'One-Time', priceKey: null },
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
    description: '',
    cycle: 'MONTHLY',
    qty: 1,
    price: 0,
    discount: 0,
    taxClassification: 'TAXABLE',
    taxPct: 0,
    isCustom: false,
  };
}

function createCustomBillRow() {
  return {
    ...createEmptyBillRow(),
    isCustom: true,
    cycle: 'ONE_TIME',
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

const POS_SELECTED_CUSTOMER_KEY = 'qb_pos_selected_customer';

const normalizeSelectedCustomer = (raw) => {
  if (!raw || typeof raw !== 'object') return null;
  const rawKind = String(raw.kind || raw.customerType || 'CUSTOMER').toUpperCase();
  const explicitCustomerId = Number(
    raw.customerId ?? raw.linkedCustomerId ?? (rawKind !== 'LEAD' ? raw.id : 0),
  );
  const explicitLeadId = Number(
    raw.leadId ?? (rawKind === 'LEAD' ? raw.id : 0),
  );
  const customerId =
    Number.isInteger(explicitCustomerId) && explicitCustomerId > 0
      ? explicitCustomerId
      : null;
  const leadId =
    Number.isInteger(explicitLeadId) && explicitLeadId > 0 ? explicitLeadId : null;
  const id = customerId ?? leadId ?? (Number(raw.id) > 0 ? Number(raw.id) : null);
  if (!id) return null;
  const kind = customerId ? 'CUSTOMER' : 'LEAD';
  return {
    ...raw,
    id,
    customerId,
    leadId,
    kind,
    customerType: kind,
    name: raw.companyName || raw.name || 'Customer',
    companyName: raw.companyName || null,
    phone: raw.phone || '',
    email: raw.email || '',
  };
};

function PosTerminalInner() {
  const searchParams = useSearchParams();
  const resumeHoldIdParam = searchParams.get('resumeHoldId');
  const [posState, setPosState] = React.useState(POS_STATE.INITIALIZING);
  const [progress, setProgress] = React.useState(0);
  const [stepLabel, setStepLabel] = React.useState('Validating session...');
  const [initError, setInitError] = React.useState('');
  const [loaderDismissed, setLoaderDismissed] = React.useState(false);
  const [proposalHistoryOpen, setProposalHistoryOpen] = React.useState(false);
  const [proposalListModalOpen, setProposalListModalOpen] = React.useState(false);
  const [invoiceListModalOpen, setInvoiceListModalOpen] = React.useState(false);
  const [proposalHistoryRefreshKey, setProposalHistoryRefreshKey] = React.useState(0);
  const [selectedProposalIdForDrawer, setSelectedProposalIdForDrawer] = React.useState(null);
  const [recentProposals, setRecentProposals] = React.useState([]);
  const [recentProposalsLoading, setRecentProposalsLoading] = React.useState(false);
  const [recentInvoices, setRecentInvoices] = React.useState([]);
  const [recentInvoicesLoading, setRecentInvoicesLoading] = React.useState(false);
  const [paymentHistoryModalOpen, setPaymentHistoryModalOpen] = React.useState(false);
  const [verifyingGstin, setVerifyingGstin] = React.useState(false);
  const [gstinVerification, setGstinVerification] = React.useState(null);
  const [gstinVerifyError, setGstinVerifyError] = React.useState('');

  const selectCustomer = React.useCallback((raw) => {
    const normalized = normalizeSelectedCustomer(raw);
    setSelectedCustomer(normalized);
    if (typeof window !== 'undefined') {
      try {
        if (normalized) {
          window.sessionStorage.setItem(
            POS_SELECTED_CUSTOMER_KEY,
            JSON.stringify(normalized),
          );
        } else {
          window.sessionStorage.removeItem(POS_SELECTED_CUSTOMER_KEY);
        }
      } catch (_) {}
    }
    if (process.env.NODE_ENV !== 'production') {
      console.info('[POS][CustomerSelection]', {
        customerId: normalized?.customerId ?? null,
        leadId: normalized?.leadId ?? null,
        customerType: normalized?.customerType ?? null,
        name: normalized?.name ?? null,
      });
    }
    return normalized;
  }, []);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const saved = window.sessionStorage.getItem(POS_SELECTED_CUSTOMER_KEY);
      if (saved) {
        const parsed = normalizeSelectedCustomer(JSON.parse(saved));
        if (parsed) {
          setSelectedCustomer(parsed);
          setCustomerQuery(parsed.companyName || parsed.name || '');
        }
      }
    } catch (_) {}
  }, []);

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
  const router = useRouter();
  const [salesperson, setSalesperson] = React.useState('Admin');
  const [posSessionCtx, setPosSessionCtx] = React.useState(null);
  const [products, setProducts] = React.useState([]);
  const [customers, setCustomers] = React.useState([]);
  const [telecallers, setTelecallers] = React.useState([]);
  const [telecallerRequired, setTelecallerRequired] = React.useState(true);
  const [telecallersLoading, setTelecallersLoading] = React.useState(false);
  const [selectedTelecaller, setSelectedTelecaller] = React.useState(null);

  React.useEffect(() => {
    let alive = true;
    setTelecallersLoading(true);
    fetchPosTelecallers()
      .then((res) => {
        if (!alive) return;
        setTelecallers(Array.isArray(res?.telecallers) ? res.telecallers : []);
        setTelecallerRequired(Boolean(res?.telecallerSelectionRequired));
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setTelecallersLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  // Billing State (POS_READY)
  const [customerQuery, setCustomerQuery] = React.useState('');
  const [customerDropdownOpen, setCustomerDropdownOpen] = React.useState(false);
  const [selectedCustomer, setSelectedCustomer] = React.useState(null);
  const [lastBillRefreshKey, setLastBillRefreshKey] = React.useState(0);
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

  // GST Configuration & Customer GST Profile State
  const [taxConfig, setTaxConfig] = React.useState(null);
  const [gstEnabled, setGstEnabled] = React.useState(true);
  const [taxType, setTaxType] = React.useState('CGST_SGST');
  const [gstRateOverride, setGstRateOverride] = React.useState('');
  const [taxInclusive, setTaxInclusive] = React.useState(false);
  const [customerGstProfiles, setCustomerGstProfiles] = React.useState([]);
  const [selectedGstProfileId, setSelectedGstProfileId] = React.useState('');
  const [customGstin, setCustomGstin] = React.useState('');
  const [placeOfSupply, setPlaceOfSupply] = React.useState('');
  const [placeOfSupplyCode, setPlaceOfSupplyCode] = React.useState('');
  const [customerFallbackBilling, setCustomerFallbackBilling] = React.useState(null);
  const [taxPreview, setTaxPreview] = React.useState(null);
  const [heldBills, setHeldBills] = React.useState([]);
  const [activeHoldBillId, setActiveHoldBillId] = React.useState(null);
  const [submittingBill, setSubmittingBill] = React.useState(false);
  const [holdingBill, setHoldingBill] = React.useState(false);
  const [completedInvoice, setCompletedInvoice] = React.useState(null);
  const billIdempotencyRef = React.useRef(
    `pos-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  );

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
      let resolvedPosCtx = null;
      if (!done.auth) {
        setStepLabel('Validating authentication & permissions...');
        const session = readSession();
        if (!session?.user) {
          const posSessRes = await fetch('/api/auth/pos/session', { cache: 'no-store' }).catch(() => null);
          const posSess = posSessRes ? await posSessRes.json().catch(() => null) : null;
          if (posSess?.authenticated && posSess?.posContext) {
            resolvedPosCtx = posSess.posContext;
            if (posSess.token) {
              try {
                window.sessionStorage.setItem('qb_pos_access_token', posSess.token);
                window.sessionStorage.setItem('qb_pos_context', JSON.stringify(posSess.posContext));
              } catch {}
            }
            setPosSessionCtx(posSess.posContext);
          } else {
            const authRes = await api.get('/auth/profile');
            if (!authRes?.data) {
              throw new Error('Session expired. Please sign in again.');
            }
          }
        }
        done.auth = true;
        updateProgress();
      }

      // 2. Store & Branch Configuration (optional graceful fallback)
      if (!done.store) {
        setStepLabel('Loading store & branch configuration...');
        const activePosCtx = resolvedPosCtx || getStoredPosContext();
        if (activePosCtx && !activePosCtx.isAdmin) {
          setStoreInfo({
            name: 'QB Suite Store',
            branch: activePosCtx.assignedBranch || 'Main Branch',
          });
        } else {
          const settingsRes = await api
            .get('/admin/settings/general')
            .catch(() => null);
          const cfg = settingsRes?.data?.data || settingsRes?.data || {};
          setStoreInfo({
            name: cfg.companyName || cfg.businessName || cfg.companyLegalName || 'QB Suite Store',
            branch: cfg.branchName || cfg.city || cfg.companyState || 'Main Branch',
          });
        }
        done.store = true;
        updateProgress();
      }

      // 3. Salesperson Information
      if (!done.salesperson) {
        setStepLabel('Loading salesperson profile...');
        const activePosCtx = resolvedPosCtx || getStoredPosContext();
        const user = readSession()?.user;
        const name =
          activePosCtx?.employeeName ||
          [user?.firstName, user?.lastName].filter(Boolean).join(' ').trim() ||
          user?.name ||
          user?.email ||
          'Cashier';
        setSalesperson(name);
        done.salesperson = true;
        updateProgress();
      }

      // 4. Product & Inventory Data (mandatory for POS checkout)
      let sharedCatalog = null;
      if (!done.products) {
        setStepLabel('Loading products & inventory...');
        sharedCatalog = await fetchPosCatalog();
        const plansList = sharedCatalog?.plans?.length
          ? sharedCatalog.plans
          : await fetchPosPlans();
        const invProducts = Array.isArray(sharedCatalog?.products)
          ? sharedCatalog.products.map((p) => ({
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
          sharedCatalog ? Promise.resolve(sharedCatalog) : fetchPosCatalog().catch(() => ({ customers: [] })),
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

      // 6. POS Settings & Payment Configuration (optional graceful fallback)
      if (!done.payment) {
        setStepLabel('Loading tax config & held bills...');
        const [holds, tConfig] = await Promise.all([
          listPosHoldBills({ status: 'HELD' }).catch(() => []),
          fetchPosTaxConfig().catch(() => null),
        ]);
        setHeldBills(Array.isArray(holds) ? holds : []);
        if (tConfig) {
          setTaxConfig(tConfig);
          if (tConfig.supplier?.companyState) {
            setPlaceOfSupply((prev) => prev || tConfig.supplier.companyState);
          }
          if (tConfig.supplier?.companyStateCode) {
            setPlaceOfSupplyCode((prev) => prev || tConfig.supplier.companyStateCode);
          }
        }
        done.payment = true;
        updateProgress();
      }

      setProgress(100);
      setStepLabel('POS Ready');
      setPosState(POS_STATE.READY);
    } catch (err) {
      const status = err?.response?.status;
      const isNetworkError = !err?.response && Boolean(err?.request || err?.code === 'ERR_NETWORK' || /network|reach|econnrefused|timeout/i.test(err?.message || ''));
      let friendlyMsg = crmError(err) || err?.message || 'Failed to initialize POS terminal.';
      if (status === 401) {
        friendlyMsg = 'Session expired. Please sign in again to access POS.';
      } else if (status === 403) {
        friendlyMsg = 'Permission denied. Your account does not have POS access.';
      } else if (isNetworkError) {
        friendlyMsg = 'Backend server unavailable. Ensure the local API server is running on port 3000 and retry.';
      }
      setInitError(friendlyMsg);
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
      const norm = selectCustomer(hb.customerSnapshot);
      setCustomerQuery(norm?.name || hb.customerSnapshot.name || '');
    } else {
      selectCustomer(null);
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
          String(c.companyName || '').toLowerCase().includes(q) ||
          String(c.phone || '').toLowerCase().includes(q) ||
          String(c.email || '').toLowerCase().includes(q),
      )
      .slice(0, 20);
  }, [customers, customerQuery]);

  React.useEffect(() => {
    if (posState !== POS_STATE.READY || !customerDropdownOpen) return undefined;
    const timer = setTimeout(async () => {
      try {
        const [catalog, leadsList] = await Promise.all([
          fetchPosCatalog().catch(() => null),
          fetchPosEligibleLeads(customerQuery.trim()).catch(() => null),
        ]);
        if (catalog || leadsList) {
          setCustomers((prev) => {
            const registered = Array.isArray(catalog?.customers)
              ? catalog.customers.map((c) => ({ ...c, kind: 'CUSTOMER' }))
              : prev.filter((x) => x.kind === 'CUSTOMER');
            const leads = Array.isArray(leadsList)
              ? leadsList.map((l) => ({ ...l, kind: 'LEAD' }))
              : prev.filter((x) => x.kind === 'LEAD');
            return [...registered, ...leads];
          });
        }
      } catch (_) {}
    }, 250);
    return () => clearTimeout(timer);
  }, [posState, customerDropdownOpen, customerQuery]);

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
    const taxClassification = String(item?.taxClassification || 'TAXABLE').toUpperCase();
    const taxPct = taxClassification === 'TAXABLE' ? Number(item?.taxRate || 0) : 0;

    // Evaluate active automatic discount from backend catalog fields
    let autoDiscAmt = 0;
    let discSource = 'NONE';
    const now = new Date();
    const startsOk = !item?.discountStartsAt || new Date(item.discountStartsAt) <= now;
    const endsOk = !item?.discountEndsAt || new Date(item.discountEndsAt) >= now;
    if (item?.discountIsActive && Number(item?.discountValue || 0) > 0 && startsOk && endsOk) {
      const dType = String(item.discountType || 'PERCENTAGE').toUpperCase();
      const dVal = Number(item.discountValue);
      autoDiscAmt = dType === 'FLAT' ? Math.min(price, round2(dVal)) : round2((price * Math.min(100, dVal)) / 100);
      if (item.maxDiscountAmount && Number(item.maxDiscountAmount) > 0) {
        autoDiscAmt = Math.min(autoDiscAmt, round2(item.maxDiscountAmount));
      }
      if (autoDiscAmt > 0) {
        discSource = isProd ? 'PRODUCT_AUTO' : 'PLAN_AUTO';
      }
    }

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
      discount: autoDiscAmt,
      discountType: discSource !== 'NONE' ? 'FLAT' : undefined,
      discountSource: discSource,
      taxClassification,
      taxInclusive: Boolean(item?.taxInclusive),
      sacHsnCode: item?.sacHsnCode || '',
      taxPct,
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
          const found = products.find(
            (p) => !p.isInventoryProduct && String(p.id) === String(patch.planId),
          );
          if (found) {
            next.name = found.name;
            next.cycle = firstCycle(found);
            next.price = priceForCycle(found, next.cycle);
          }
        } else if (patch.cycle !== undefined && next.planId) {
          const found = products.find(
            (p) => !p.isInventoryProduct && String(p.id) === String(next.planId),
          );
          if (found) next.price = priceForCycle(found, patch.cycle);
        }
        return next;
      }),
    );
  };

  const billingSummary = React.useMemo(
    () =>
      calculateBillingSummary(rows, {
        gstEnabled,
        taxType,
        gstRateOverride,
        taxInclusive,
        discountType,
        discountValue,
        extraCharges,
      }),
    [
      rows,
      gstEnabled,
      taxType,
      gstRateOverride,
      taxInclusive,
      discountType,
      discountValue,
      extraCharges,
    ],
  );

  const lineCalc = billingSummary.items;
  const subtotal = billingSummary.subtotal;
  const lineDiscTotal = billingSummary.itemDiscountTotal;
  const taxTotal = billingSummary.totalTax;
  const totalDiscount = billingSummary.totalDiscount;
  const extra = billingSummary.extraCharges;
  const grandTotal = billingSummary.grandTotal;
  const roundOff = billingSummary.roundOff;

  const hasSubscriptionPlan = React.useMemo(
    () => rows.some((r) => Boolean(r.planId) && String(r.name || '').trim()),
    [rows],
  );

  // Load customer GST profiles when selectedCustomer changes
  React.useEffect(() => {
    if (!selectedCustomer?.id) {
      setCustomerGstProfiles([]);
      setSelectedGstProfileId('');
      setCustomGstin('');
      setCustomerFallbackBilling(null);
      if (taxConfig?.supplier?.companyState) {
        setPlaceOfSupply(taxConfig.supplier.companyState);
      }
      if (taxConfig?.supplier?.companyStateCode) {
        setPlaceOfSupplyCode(taxConfig.supplier.companyStateCode);
      }
      setTaxType('CGST_SGST');
      return;
    }

    let cancelled = false;
    fetchPosCustomerGstProfiles(selectedCustomer.id, selectedCustomer.kind || 'CUSTOMER')
      .then((res) => {
        if (cancelled) return;
        const profiles = Array.isArray(res?.profiles) ? res.profiles : [];
        setCustomerGstProfiles(profiles);
        setCustomerFallbackBilling(res?.fallbackBilling || null);

        const def = profiles.find((p) => p.isDefault) || profiles[0];
        if (def) {
          setSelectedGstProfileId(String(def.id));
          setCustomGstin(def.gstin || '');
          const posState = def.state || taxConfig?.supplier?.companyState || '';
          const posCode = def.stateCode || taxConfig?.supplier?.companyStateCode || '';
          setPlaceOfSupply(posState);
          setPlaceOfSupplyCode(posCode);
          if (taxConfig?.supplier?.companyStateCode && posCode) {
            setTaxType(posCode === taxConfig.supplier.companyStateCode ? 'CGST_SGST' : 'IGST');
          }
        } else {
          setSelectedGstProfileId('');
          const fb = res?.fallbackBilling || {};
          setCustomGstin(fb.gstin || '');
          const posState = fb.state || taxConfig?.supplier?.companyState || '';
          const posCode = fb.stateCode || taxConfig?.supplier?.companyStateCode || '';
          setPlaceOfSupply(posState);
          setPlaceOfSupplyCode(posCode);
          if (taxConfig?.supplier?.companyStateCode && posCode) {
            setTaxType(posCode === taxConfig.supplier.companyStateCode ? 'CGST_SGST' : 'IGST');
          }
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCustomerGstProfiles([]);
          setSelectedGstProfileId('');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedCustomer?.id, selectedCustomer?.kind, taxConfig?.supplier?.companyState, taxConfig?.supplier?.companyStateCode]);

  // Backend-verified live GST preview
  React.useEffect(() => {
    const validItems = rows.filter((r) => String(r.name || '').trim() && Number(r.qty || 0) > 0);
    if (validItems.length === 0) {
      setTaxPreview(null);
      return;
    }

    const timer = setTimeout(() => {
      previewPosBilling({
        customerId: selectedCustomer?.kind === 'CUSTOMER' ? selectedCustomer.id : undefined,
        leadId: selectedCustomer?.kind === 'LEAD' ? selectedCustomer.id : undefined,
        gstProfileId: selectedGstProfileId ? Number(selectedGstProfileId) : undefined,
        customerGstin: customGstin.trim() || undefined,
        placeOfSupply: placeOfSupply || undefined,
        placeOfSupplyCode: placeOfSupplyCode || undefined,
        gstEnabled,
        taxType: gstEnabled ? taxType : 'EXEMPT',
        gstRate: gstRateOverride !== '' ? Number(gstRateOverride) : undefined,
        taxInclusive,
        discountType,
        discountValue: Number(discountValue || 0),
        extraCharges: Number(extraCharges || 0),
        items: validItems.map((r) => ({
          productId: r.productId ? Number(r.productId) : undefined,
          planId: r.planId ? Number(r.planId) : undefined,
          name: r.name,
          qty: Number(r.qty || 1),
          price: Number(r.price || 0),
          discount: Number(r.discount || 0),
          discountType: r.discountType || discountType,
          manualOverride: r.discountSource === 'MANUAL',
          taxClassification: r.taxClassification || 'TAXABLE',
          taxInclusive: Boolean(r.taxInclusive),
          taxPct: Number(r.taxPct || 0),
        })),
      })
        .then((res) => setTaxPreview(res || null))
        .catch(() => {});
    }, 180);

    return () => clearTimeout(timer);
  }, [
    rows,
    selectedCustomer?.id,
    selectedCustomer?.kind,
    selectedGstProfileId,
    customGstin,
    placeOfSupply,
    placeOfSupplyCode,
    gstEnabled,
    taxType,
    gstRateOverride,
    taxInclusive,
    discountType,
    discountValue,
    extraCharges,
  ]);

  const effectiveSubtotal = billingSummary.subtotal;
  const effectiveTaxable = billingSummary.taxableAmount;
  const effectiveTaxTotal = billingSummary.totalTax;
  const effectiveCgst = billingSummary.cgstAmount;
  const effectiveSgst = billingSummary.sgstAmount;
  const effectiveIgst = billingSummary.igstAmount;
  const effectiveGrandTotal = billingSummary.grandTotal;
  const effectiveRoundOff = billingSummary.roundOff;

  React.useEffect(() => {
    if (posState !== POS_STATE.READY) return;
    let cancelled = false;

    const loadSidebarHistory = async () => {
      setRecentProposalsLoading(true);
      setRecentInvoicesLoading(true);

      const targetId =
        selectedCustomer?.customerId ||
        (selectedCustomer?.kind === 'LEAD' ? selectedCustomer?.leadId : null) ||
        selectedCustomer?.id ||
        null;
      const targetKind = selectedCustomer?.customerId
        ? 'CUSTOMER'
        : selectedCustomer?.kind || 'CUSTOMER';

      try {
        const propRes = targetId
          ? await fetchPosCustomerProposals(targetId, {
              kind: targetKind,
              limit: 3,
              page: 1,
            })
          : await listPosProposals({ limit: 3, page: 1 });
        if (!cancelled) {
          const list = Array.isArray(propRes?.items)
            ? propRes.items
            : Array.isArray(propRes?.data)
              ? propRes.data
              : Array.isArray(propRes)
                ? propRes
                : [];
          setRecentProposals(list.slice(0, 3));
        }
      } catch {
        if (!cancelled) setRecentProposals([]);
      } finally {
        if (!cancelled) setRecentProposalsLoading(false);
      }

      try {
        const invRes = targetId
          ? await fetchPosCustomerPaymentHistory(targetId, {
              kind: targetKind,
              limit: 3,
              page: 1,
            })
          : await listPosOrders({ limit: 3, page: 1 });
        if (!cancelled) {
          const list = Array.isArray(invRes?.items)
            ? invRes.items
            : Array.isArray(invRes?.invoices)
              ? invRes.invoices
              : Array.isArray(invRes?.data)
                ? invRes.data
                : Array.isArray(invRes)
                  ? invRes
                  : [];
          setRecentInvoices(list.slice(0, 3));
        }
      } catch {
        if (!cancelled) setRecentInvoices([]);
      } finally {
        if (!cancelled) setRecentInvoicesLoading(false);
      }
    };

    loadSidebarHistory();
    return () => {
      cancelled = true;
    };
  }, [
    posState,
    selectedCustomer?.id,
    selectedCustomer?.customerId,
    selectedCustomer?.leadId,
    selectedCustomer?.kind,
    lastBillRefreshKey,
    proposalHistoryRefreshKey,
  ]);

  const handleLoaderFadeComplete = React.useCallback(() => {
    setLoaderDismissed(true);
  }, []);

  const buildSubmissionPayload = React.useCallback(
    (validItems) => ({
      idempotencyKey: billIdempotencyRef.current,
      holdBillId: activeHoldBillId || undefined,
      customerId:
        selectedCustomer?.kind === 'CUSTOMER' ? selectedCustomer.id : undefined,
      leadId:
        selectedCustomer?.kind === 'LEAD' ? selectedCustomer.id : undefined,
      walkInName: !selectedCustomer ? walkInName || undefined : undefined,
      walkInPhone: !selectedCustomer ? walkInPhone || undefined : undefined,
      storeName: storeInfo.name,
      branchName: storeInfo.branch,
      salespersonName: salesperson,
      assignedEmployeeId: selectedTelecaller?.id || undefined,
      discountType,
      discountValue: Number(discountValue || 0),
      extraCharges: Number(extraCharges || 0),
      gstEnabled,
      taxType: gstEnabled ? taxType : 'EXEMPT',
      gstRate: gstRateOverride !== '' ? Number(gstRateOverride) : undefined,
      taxInclusive,
      gstProfileId: selectedGstProfileId ? Number(selectedGstProfileId) : undefined,
      customerGstin: customGstin.trim() || undefined,
      placeOfSupply: placeOfSupply || undefined,
      placeOfSupplyCode: placeOfSupplyCode || undefined,
      paymentMethod: 'PAY_LATER',
      paidAmount: 0,
      items: validItems.map((r) => ({
        productId: r.productId ? Number(r.productId) : undefined,
        planId: r.planId ? Number(r.planId) : undefined,
        itemCode: r.itemCode || undefined,
        mrp: Number(r.mrp || r.price || 0),
        name: r.name,
        description: r.description || undefined,
        cycle: r.cycle,
        qty: Number(r.qty || 1),
        price: Number(r.price || 0),
        discount: Number(r.discount || 0),
        discountType: r.discountType || discountType,
        manualOverride: r.discountSource === 'MANUAL',
        taxClassification: r.taxClassification || 'TAXABLE',
        taxInclusive: Boolean(r.taxInclusive),
        taxPct: Number(r.taxPct || 0),
      })),
    }),
    [
      activeHoldBillId,
      selectedCustomer,
      walkInName,
      walkInPhone,
      storeInfo,
      salesperson,
      selectedTelecaller,
      discountType,
      discountValue,
      extraCharges,
      gstEnabled,
      taxType,
      gstRateOverride,
      taxInclusive,
      selectedGstProfileId,
      customGstin,
      placeOfSupply,
      placeOfSupplyCode,
    ],
  );

  const resetPosAfterSuccess = React.useCallback(() => {
    setRows([createEmptyBillRow()]);
    setDiscountType('PERCENTAGE');
    setDiscountValue('0');
    setExtraCharges('0');
    setTaxPreview(null);
    setActiveHoldBillId(null);

    selectCustomer(null);
    setSelectedTelecaller(null);
    setCustomerQuery('');
    setCustomerDropdownOpen(false);
    setWalkInName('');
    setWalkInPhone('');

    setCustomerGstProfiles([]);
    setSelectedGstProfileId('');
    setCustomerFallbackBilling(null);
    setCustomGstin('');
    setGstinVerification(null);
    setGstinVerifyError('');
    setVerifyingGstin(false);
    setPlaceOfSupply(taxConfig?.supplier?.companyState || '');
    setPlaceOfSupplyCode(taxConfig?.supplier?.companyStateCode || '');
    setTaxType('CGST_SGST');
    setGstRateOverride('');
    setTaxInclusive(Boolean(taxConfig?.gstDefaults?.taxInclusive));

    billIdempotencyRef.current = `pos-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setLastBillRefreshKey((k) => k + 1);
  }, [selectCustomer, taxConfig]);

  const handleHeaderGenerateProposal = async () => {
    if (submittingBill) return;
    const validItems = rows.filter(
      (r) => String(r.name || '').trim() && Number(r.qty || 0) > 0,
    );
    if (validItems.length === 0 || effectiveGrandTotal <= 0) {
      toast.error('Add at least one valid item before generating a proposal.');
      return;
    }
    if (!selectedCustomer) {
      toast.error('Select a customer or lead before generating a proposal.');
      return;
    }
    if (telecallerRequired && !selectedTelecaller?.id) {
      toast.error('Please select a telecaller before generating the proposal.');
      return;
    }
    setSubmittingBill(true);
    try {
      const payload = buildSubmissionPayload(validItems);
      const res = await generatePosProposal(payload);
      const prop = res?.proposal;
      resetPosAfterSuccess();
      setProposalHistoryRefreshKey((k) => k + 1);
      toast.success(
        `Proposal ${prop?.proposalNumber || ''} generated (${formatInr(prop?.netTotal ?? effectiveGrandTotal)})`,
      );
    } catch (err) {
      toast.error(crmError(err) || 'Failed to generate proposal.');
    } finally {
      setSubmittingBill(false);
    }
  };

  const handleHeaderGenerateInvoice = async () => {
    if (submittingBill) return;
    const validItems = rows.filter(
      (r) => String(r.name || '').trim() && Number(r.qty || 0) > 0,
    );
    if (validItems.length === 0 || effectiveGrandTotal <= 0) {
      toast.error('Add at least one valid item before generating an invoice.');
      return;
    }
    if (telecallerRequired && !selectedTelecaller?.id) {
      toast.error('Please select a telecaller before generating the invoice.');
      return;
    }
    setSubmittingBill(true);
    try {
      const payload = { ...buildSubmissionPayload(validItems), skipProposal: true };
      const res = await createPosBill(payload);
      const inv = res?.invoice;
      setCompletedInvoice(inv);
      resetPosAfterSuccess();
      toast.success(`Invoice ${inv?.invoiceNo || ''} generated (${formatInr(inv?.totalAmount ?? effectiveGrandTotal)})`);
    } catch (err) {
      toast.error(crmError(err) || 'Failed to generate invoice.');
    } finally {
      setSubmittingBill(false);
    }
  };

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
      {/* Top POS Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-[#22c55e] px-4 py-2.5 text-white">
        <div className="flex items-center gap-3">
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
              <p className="text-[11px] text-white">
                {storeInfo.branch} • Cashier: {salesperson}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {posSessionCtx && !posSessionCtx.isAdmin ? (
            <button
              type="button"
              onClick={async () => {
                await logoutPos();
                router.push('/login?mode=pos');
                router.refresh();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/25"
            >
              <LogOut className="size-3.5" />
              <span>POS Logout</span>
            </button>
          ) : (
            <Link
              href="/admin/dashboard"
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/20"
            >
              <Home className="size-3.5" />
              <span>Home</span>
            </Link>
          )}
        </div>
      </header>

      {/* Search Bar Row */}
      <div className="border-b border-slate-200 bg-white px-4 py-2.5">
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12 md:items-center">
          <div ref={customerBoxRef} className="relative md:col-span-4">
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
                      key={`${c.kind || 'CUST'}-${c.id}`}
                      type="button"
                      onClick={() => {
                        const norm = selectCustomer(c);
                        setCustomerQuery(norm?.companyName || norm?.name || '');
                        setCustomerDropdownOpen(false);
                      }}
                      className="flex w-full items-center justify-between border-b border-slate-100 px-3 py-2 text-left text-xs last:border-b-0 hover:bg-emerald-50"
                    >
                      <div>
                        <div className="font-semibold text-slate-900">{c.companyName || c.name}</div>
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

          <div ref={productBoxRef} className="relative md:col-span-5">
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
                {filteredProducts.length === 0 ? (
                  <div className="px-3 py-3 text-xs text-slate-500">
                    No matching products or subscription plans found.
                  </div>
                ) : (
                  filteredProducts.map((p) => (
                    <button
                      key={`${p.isInventoryProduct ? 'prod' : 'plan'}-${p.id}`}
                      type="button"
                      onClick={() => addProductRow(p)}
                      className="flex w-full items-center justify-between border-b border-slate-100 px-3 py-2 text-left text-xs last:border-b-0 hover:bg-emerald-50"
                    >
                      <div>
                        <div className="font-semibold text-slate-900">{p.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {p.isInventoryProduct ? p.code : `Plan · ${p.code || ''}`}
                        </div>
                      </div>
                      <span className="font-bold text-[#163A2E]">
                        {formatInr(priceForCycle(p, firstCycle(p)))}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          <div className="md:col-span-3">
            <PosTelecallerCard
              variant="inline"
              telecallers={telecallers}
              selectedTelecaller={selectedTelecaller}
              onSelectTelecaller={setSelectedTelecaller}
              required={telecallerRequired}
              loading={telecallersLoading}
            />
          </div>
        </div>
      </div>

      {/* Main Grid: 72% Billing Table + 28% Right Sidebar */}
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 md:flex-row md:overflow-hidden">
        <div className="flex min-h-[340px] min-w-0 flex-1 flex-col rounded-xl border border-slate-200 bg-white shadow-2xs md:w-[66%] lg:w-[72%]">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
            <div className="flex items-center gap-2">
              <ShoppingCart className="size-4 text-[#22c55e]" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Billing Items ({rows.filter((r) => r.name.trim()).length})
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setRows((prev) => [...prev, createCustomBillRow()])}
                className="h-8 rounded-lg border-emerald-200 bg-emerald-50/50 px-3 text-xs font-semibold text-[#163A2E] hover:bg-emerald-100"
              >
                <Plus className="mr-1 size-3.5" />
                Add Custom Item
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => setRows((prev) => [...prev, createEmptyBillRow()])}
                className="h-8 rounded-lg bg-[#22c55e] px-3 text-xs font-semibold text-white hover:bg-[#16a34a]"
              >
                <Plus className="mr-1 size-3.5" />
                Add Row
              </Button>
            </div>
          </div>

          {/* Mobile Card List for Billing Items */}
          <div className="space-y-2.5 p-3 md:hidden">
            {rows.map((r, i) => {
              const calc = lineCalc[i] || { finalTotal: 0 };
              return (
                <div key={r.key} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-bold text-slate-500">Item #{i + 1}</span>
                    <div className="flex items-center gap-2">
                      {calc.totalDiscount > 0 && (
                        <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                          -{formatInr(calc.totalDiscount)}
                        </span>
                      )}
                      <span className="font-extrabold text-[#163A2E]">{formatInr(calc.finalTotal)}</span>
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
                    placeholder={r.isCustom ? 'Custom item or service name *' : 'Item or service name...'}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  />
                  {r.isCustom && (
                    <input
                      type="text"
                      value={r.description || ''}
                      onChange={(e) => updateRow(r.key, { description: e.target.value })}
                      placeholder="Description (optional)..."
                      className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-[11px]"
                    />
                  )}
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
                      <label className="text-[10px] font-semibold text-slate-500">Cycle</label>
                      <select
                        value={r.cycle}
                        onChange={(e) => updateRow(r.key, { cycle: e.target.value })}
                        className="mt-0.5 h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs"
                      >
                        {PLAN_TYPES.map((t) => (
                          <option key={t.value} value={t.value}>
                            {t.label}
                          </option>
                        ))}
                      </select>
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
                    {r.isCustom && (
                      <>
                        <div>
                          <label className="text-[10px] font-semibold text-slate-500">Discount</label>
                          <input
                            type="number"
                            min={0}
                            value={r.discount || 0}
                            onChange={(e) =>
                              updateRow(r.key, {
                                discount: e.target.value,
                                discountSource: Number(e.target.value || 0) > 0 ? 'MANUAL' : 'NONE',
                              })
                            }
                            className="mt-0.5 h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-semibold text-slate-500">GST %</label>
                          <select
                            value={r.taxClassification === 'EXEMPT' ? 'EXEMPT' : String(r.taxPct || 0)}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val === 'EXEMPT') {
                                updateRow(r.key, { taxClassification: 'EXEMPT', taxPct: 0 });
                              } else {
                                updateRow(r.key, { taxClassification: 'TAXABLE', taxPct: Number(val) });
                              }
                            }}
                            className="mt-0.5 h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs"
                          >
                            <option value="0">0% (No GST)</option>
                            <option value="5">5% GST</option>
                            <option value="12">12% GST</option>
                            <option value="18">18% GST</option>
                            <option value="28">28% GST</option>
                            <option value="EXEMPT">Exempt</option>
                          </select>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden flex-1 overflow-auto md:block">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-3 py-2.5 w-14">Sr. No.</th>
                  <th className="px-3 py-2.5 min-w-[200px]">Item / Plan</th>
                  <th className="px-3 py-2.5 w-24">Quantity</th>
                  <th className="px-3 py-2.5 w-32">Billing Cycle</th>
                  <th className="px-3 py-2.5 w-32">Unit Price</th>
                  <th className="px-3 py-2.5 w-32 text-right">Final Total</th>
                  <th className="px-3 py-2.5 w-14 text-center">Delete</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r, i) => {
                  const calc = billingSummary.items[i] || {
                    finalTotal: 0,
                  };
                  const itemTotal = calc.finalTotal;

                  return (
                    <tr key={r.key} className="hover:bg-emerald-50/30">
                      <td className="px-3 py-2 font-mono text-slate-400">{i + 1}</td>
                      <td className="px-3 py-2 space-y-1">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={r.name}
                            onChange={(e) => updateRow(r.key, { name: e.target.value })}
                            placeholder={r.isCustom ? 'Custom item / service name *' : 'Item or service name...'}
                            className="h-8 w-full rounded-lg border border-slate-200 px-2.5 text-xs"
                          />
                          {r.isCustom && (
                            <span className="shrink-0 rounded bg-emerald-50 px-1.5 py-0.5 text-[9.5px] font-bold uppercase text-[#107569] border border-emerald-200">
                              Custom
                            </span>
                          )}
                        </div>
                        {r.isCustom && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <input
                              type="text"
                              value={r.description || ''}
                              onChange={(e) => updateRow(r.key, { description: e.target.value })}
                              placeholder="Description (optional)..."
                              className="h-7 min-w-[140px] flex-1 rounded-md border border-slate-200 px-2 text-[11px] text-slate-600"
                            />
                            <input
                              type="number"
                              min={0}
                              value={r.discount || ''}
                              onChange={(e) =>
                                updateRow(r.key, {
                                  discount: e.target.value,
                                  discountSource: Number(e.target.value || 0) > 0 ? 'MANUAL' : 'NONE',
                                })
                              }
                              placeholder="Disc"
                              title="Item Discount"
                              className="h-7 w-16 rounded-md border border-slate-200 px-1.5 text-[11px]"
                            />
                            <select
                              value={r.taxClassification === 'EXEMPT' ? 'EXEMPT' : String(r.taxPct || 0)}
                              onChange={(e) => {
                                const val = e.target.value;
                                if (val === 'EXEMPT') {
                                  updateRow(r.key, { taxClassification: 'EXEMPT', taxPct: 0 });
                                } else {
                                  updateRow(r.key, { taxClassification: 'TAXABLE', taxPct: Number(val) });
                                }
                              }}
                              title="GST Rate"
                              className="h-7 rounded-md border border-slate-200 bg-white px-1.5 text-[11px]"
                            >
                              <option value="0">GST 0%</option>
                              <option value="5">GST 5%</option>
                              <option value="12">GST 12%</option>
                              <option value="18">GST 18%</option>
                              <option value="28">GST 28%</option>
                              <option value="EXEMPT">Exempt</option>
                            </select>
                          </div>
                        )}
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
                      <td className="px-3 py-2 text-right font-bold text-slate-900 tabular-nums">
                        {formatInr(itemTotal)}
                      </td>
                      <td className="px-2.5 py-2 text-center">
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

        {/* Right Sidebar (28% on desktop, 34% on tablet, stacked on mobile) */}
        <aside className="flex w-full shrink-0 flex-col gap-3 md:w-[34%] md:overflow-y-auto lg:w-[28%] lg:min-w-[300px]">
          {/* A. Action Buttons */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={submittingBill}
              onClick={handleHeaderGenerateProposal}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50/80 px-2.5 text-xs font-bold text-[#163A2E] shadow-2xs transition-colors hover:bg-emerald-100 disabled:opacity-60"
            >
              <FileText className="size-3.5 shrink-0 text-emerald-700" />
              <span className="truncate">Generate Proposal</span>
            </button>
            <button
              type="button"
              disabled={submittingBill}
              onClick={handleHeaderGenerateInvoice}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50/80 px-2.5 text-xs font-bold text-[#163A2E] shadow-2xs transition-colors hover:bg-emerald-100 disabled:opacity-60"
            >
              <Receipt className="size-3.5 shrink-0 text-emerald-700" />
              <span className="truncate">Generate Invoice</span>
            </button>
          </div>

          {/* B. Proposal History (Latest 3) */}
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                <History className="size-3.5 text-emerald-600" />
                Proposal History
              </h3>
              <button
                type="button"
                onClick={() => setProposalListModalOpen(true)}
                className="text-[11px] font-semibold text-emerald-700 hover:underline"
              >
                View All
              </button>
            </div>
            {recentProposalsLoading ? (
              <p className="py-2 text-[11px] text-slate-400">Loading proposals...</p>
            ) : recentProposals.length === 0 ? (
              <p className="py-2 text-[11px] text-slate-400">
                {selectedCustomer ? 'No proposals for this customer yet.' : 'No proposals found.'}
              </p>
            ) : (
              <div className="space-y-1.5">
                {recentProposals.map((p) => {
                  const dt = p.createdAt || p.posDate;
                  const dtLabel = dt
                    ? new Date(dt).toLocaleString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : '—';
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setSelectedProposalIdForDrawer(p.id);
                        setProposalHistoryOpen(true);
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-2.5 py-2 text-left text-xs transition-colors hover:border-emerald-200 hover:bg-emerald-50/40"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-bold text-slate-900">
                          {p.proposalNumber || `#${p.id}`}
                        </div>
                        <div className="text-[10.5px] text-slate-500">{dtLabel}</div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="font-bold text-[#163A2E] tabular-nums">
                          {formatInr(p.netTotal ?? p.totalAmount ?? 0)}
                        </div>
                        <span className="inline-block rounded bg-emerald-100/80 px-1.5 py-0.5 text-[9.5px] font-semibold uppercase text-emerald-800">
                          {String(p.status || 'DRAFT').replace(/_/g, ' ')}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* C. Invoice History (Latest 3) */}
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                <Wallet className="size-3.5 text-emerald-600" />
                Invoice History
              </h3>
              <button
                type="button"
                onClick={() => setInvoiceListModalOpen(true)}
                className="text-[11px] font-semibold text-emerald-700 hover:underline"
              >
                View All
              </button>
            </div>
            {recentInvoicesLoading ? (
              <p className="py-2 text-[11px] text-slate-400">Loading invoices...</p>
            ) : recentInvoices.length === 0 ? (
              <p className="py-2 text-[11px] text-slate-400">
                {selectedCustomer ? 'No invoices for this customer yet.' : 'No invoices found.'}
              </p>
            ) : (
              <div className="space-y-1.5">
                {recentInvoices.map((inv) => {
                  const invId = inv.invoiceId || inv.id;
                  const invNo = inv.invoiceNo || inv.invoiceNumber || `INV-${invId}`;
                  const dt = inv.issueDate || inv.invoiceDate || inv.createdAt;
                  const dtLabel = dt
                    ? new Date(dt).toLocaleString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : '—';
                  const payStatus = String(inv.paymentStatus || inv.status || 'UNPAID');
                  const totalAmt = inv.totalAmount ?? inv.invoiceTotal ?? 0;
                  return (
                    <button
                      key={invId}
                      type="button"
                      onClick={() => {
                        if (selectedCustomer) {
                          setPaymentHistoryModalOpen(true);
                        } else {
                          setCompletedInvoice({
                            id: invId,
                            invoiceNo: invNo,
                            status: payStatus,
                            totalAmount: totalAmt,
                            paidAmount: inv.paidAmount ?? 0,
                            balanceAmount:
                              inv.balanceAmount ?? inv.outstandingAmount ?? totalAmt,
                            paymentMode: inv.paymentMode || inv.paymentMethod || '—',
                            customer: inv.customer || { name: inv.customerName || 'Customer' },
                            isWalkIn: inv.isWalkIn,
                            walkInName: inv.walkInName,
                          });
                        }
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-2.5 py-2 text-left text-xs transition-colors hover:border-emerald-200 hover:bg-emerald-50/40"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-bold text-slate-900">{invNo}</div>
                        <div className="text-[10.5px] text-slate-500">{dtLabel}</div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="font-bold text-[#163A2E] tabular-nums">
                          {formatInr(totalAmt)}
                        </div>
                        <span
                          className={`inline-block rounded px-1.5 py-0.5 text-[9.5px] font-semibold uppercase ${
                            payStatus === 'PAID'
                              ? 'bg-emerald-100 text-emerald-800'
                              : payStatus === 'PARTIALLY_PAID'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {payStatus.replace(/_/g, ' ')}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-2">
            <h3 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <User className="size-3.5 text-emerald-600" />
              Customer Info
            </h3>
            {selectedCustomer ? (
              <div className="rounded-lg bg-slate-50 p-2.5 text-xs space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900">{selectedCustomer.name}</span>
                  <button
                    type="button"
                    onClick={() => {
                      selectCustomer(null);
                      setCustomerQuery('');
                    }}
                    className="text-[11px] font-semibold text-rose-600 hover:underline"
                  >
                    Clear
                  </button>
                </div>
                <div className="text-slate-600">{selectedCustomer.phone || '—'}</div>
                <div className="text-slate-600">{selectedCustomer.email || '—'}</div>
                {customerGstProfiles.length > 0 ? (
                  <div className="pt-1.5 border-t border-slate-200/70 space-y-1">
                    <label className="block text-[10px] font-bold uppercase text-slate-500">
                      Customer GST Profile
                    </label>
                    <select
                      value={selectedGstProfileId}
                      onChange={(e) => {
                        const pid = e.target.value;
                        setSelectedGstProfileId(pid);
                        const found = customerGstProfiles.find((p) => String(p.id) === pid);
                        if (found) {
                          setCustomGstin(found.gstin || '');
                          setPlaceOfSupply(found.state || '');
                          setPlaceOfSupplyCode(found.stateCode || '');
                          if (taxConfig?.supplier?.companyStateCode && found.stateCode) {
                            setTaxType(
                              found.stateCode === taxConfig.supplier.companyStateCode
                                ? 'CGST_SGST'
                                : 'IGST',
                            );
                          }
                        }
                      }}
                      className="h-7 w-full rounded border border-emerald-200 bg-white px-2 text-[11px] font-semibold text-slate-800"
                    >
                      <option value="">Custom / Manual GST</option>
                      {customerGstProfiles.map((p) => (
                        <option key={p.id} value={String(p.id)}>
                          {p.legalName} {p.gstin ? `(${p.gstin})` : '(Unregistered)'}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="pt-1 text-[10.5px] font-medium text-amber-700">
                    {customerFallbackBilling?.gstin
                      ? `GSTIN: ${customerFallbackBilling.gstin}`
                      : 'B2C / No GSTIN registered'}
                  </div>
                )}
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

          {/* GST Configuration Card */}
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                GST Configuration
              </h3>
              <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#163A2E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={gstEnabled}
                  onChange={(e) => setGstEnabled(e.target.checked)}
                  className="rounded border-slate-300 accent-[#22c55e]"
                />
                GST Enabled
              </label>
            </div>

            {gstEnabled && (
              <div className="space-y-2 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                      GST Type
                    </label>
                    <select
                      value={taxType}
                      onChange={(e) => setTaxType(e.target.value)}
                      className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 text-[11px] font-semibold"
                    >
                      <option value="CGST_SGST">CGST + SGST</option>
                      <option value="IGST">IGST</option>
                      <option value="EXEMPT">Exempt / Zero</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                      GST Rate (%)
                    </label>
                    <select
                      value={gstRateOverride}
                      onChange={(e) => setGstRateOverride(e.target.value)}
                      className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 text-[11px] font-semibold"
                    >
                      <option value="">Item Default</option>
                      {(taxConfig?.gstRates || [0, 5, 12, 18, 28]).map((r) => (
                        <option key={r} value={String(r)}>
                          {r}%
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {taxConfig && !taxConfig?.supplier?.companyGstin && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-800">
                    Quick Boom Supplier GSTIN is not configured in General Settings. Final Tax Invoices will display <span className="font-bold">—</span> until configured.
                  </div>
                )}

                <PosGstinVerificationBox
                  customGstin={customGstin}
                  setCustomGstin={setCustomGstin}
                  gstinVerification={gstinVerification}
                  setGstinVerification={setGstinVerification}
                  gstinVerifyError={gstinVerifyError}
                  setGstinVerifyError={setGstinVerifyError}
                  verifyingGstin={verifyingGstin}
                  setVerifyingGstin={setVerifyingGstin}
                  selectedCustomer={selectedCustomer}
                  setCustomerGstProfiles={setCustomerGstProfiles}
                  supplierStateCode={taxConfig?.supplier?.companyStateCode}
                  setPlaceOfSupply={setPlaceOfSupply}
                  setPlaceOfSupplyCode={setPlaceOfSupplyCode}
                  setTaxType={setTaxType}
                  placeOfSupply={placeOfSupply}
                />

                <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={taxInclusive}
                    onChange={(e) => setTaxInclusive(e.target.checked)}
                    className="rounded border-slate-300 accent-[#22c55e]"
                  />
                  Prices include GST (Tax-Inclusive)
                </label>
              </div>
            )}
          </div>

          <LastBillInfoCard
            selectedCustomer={selectedCustomer}
            refreshTrigger={lastBillRefreshKey}
          />

          {hasSubscriptionPlan && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 shadow-2xs space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#163A2E]">
                <Sparkles className="size-3.5 text-emerald-600" />
                Subscription Plan → Customer App
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">
                Subscription plans are sent to the customer&apos;s app as a pending plan. Payment is collected exclusively in the Customer App via <strong>Pay Now</strong>.
              </p>
            </div>
          )}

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
          <div className="grid flex-1 min-w-0 grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7 text-xs">
            <div className="rounded-lg bg-slate-50 px-2.5 py-1.5">
              <span className="text-[10px] text-slate-500 block">Subtotal</span>
              <span className="font-bold text-slate-900">{formatInr(effectiveSubtotal)}</span>
            </div>
            <div className="rounded-lg bg-slate-50 px-2.5 py-1.5">
              <span className="text-[10px] text-slate-500 block">Discount Type</span>
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value)}
                className="w-full bg-transparent text-xs font-bold outline-none"
              >
                <option value="PERCENTAGE">Percentage (%)</option>
                <option value="FLAT">Fixed (₹)</option>
              </select>
            </div>
            <div className="rounded-lg bg-slate-50 px-2.5 py-1.5">
              <span className="text-[10px] text-slate-500 block">
                Discount ({discountType === 'PERCENTAGE' ? `${Number(discountValue || 0)}% = ` : ''}
                {formatInr(billingSummary.totalDiscount)})
              </span>
              <input
                type="number"
                min={0}
                max={discountType === 'PERCENTAGE' ? 100 : undefined}
                value={discountValue}
                onChange={(e) => {
                  let val = e.target.value;
                  if (discountType === 'PERCENTAGE' && val !== '' && Number(val) > 100) {
                    val = '100';
                  }
                  setDiscountValue(val);
                }}
                className="w-full bg-transparent text-xs font-bold outline-none"
              />
            </div>
            <div className="rounded-lg bg-slate-50 px-2.5 py-1.5">
              <span className="text-[10px] text-slate-500 block">Taxable</span>
              <span className="font-bold text-slate-900">{formatInr(effectiveTaxable)}</span>
            </div>
            <div className="rounded-lg bg-slate-50 px-2.5 py-1.5">
              <span className="text-[10px] text-slate-500 block">Total GST</span>
              <span className="font-bold text-slate-900">{formatInr(effectiveTaxTotal)}</span>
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
                Net Payable
                {effectiveRoundOff !== 0
                  ? ` (${effectiveRoundOff >= 0 ? `+${effectiveRoundOff}` : effectiveRoundOff})`
                  : ''}
              </span>
              <span className="text-base font-extrabold text-[#163A2E]">
                {formatInr(effectiveGrandTotal)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 shrink-0 overflow-x-auto pb-0.5 sm:pb-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setRows([createEmptyBillRow()]);
                selectCustomer(null);
                setCustomerQuery('');
                setWalkInName('');
                setWalkInPhone('');
                setDiscountValue('0');
                setExtraCharges('0');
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
                  selectCustomer(null);
                  setSelectedTelecaller(null);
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
                if (hasSubscriptionPlan && !selectedCustomer) {
                  toast.error('Select a customer to send a subscription plan.');
                  return;
                }
                if (telecallerRequired && !selectedTelecaller?.id) {
                  toast.error('Please select a telecaller before sending the proposal.');
                  return;
                }
                setSubmittingBill(true);
                try {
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
                    assignedEmployeeId: selectedTelecaller?.id || undefined,
                    discountType,
                    discountValue: Number(discountValue || 0),
                    extraCharges: Number(extraCharges || 0),
                    gstEnabled,
                    taxType: gstEnabled ? taxType : 'EXEMPT',
                    gstRate: gstRateOverride !== '' ? Number(gstRateOverride) : undefined,
                    taxInclusive,
                    gstProfileId: selectedGstProfileId ? Number(selectedGstProfileId) : undefined,
                    customerGstin: customGstin.trim() || undefined,
                    placeOfSupply: placeOfSupply || undefined,
                    placeOfSupplyCode: placeOfSupplyCode || undefined,
                    paymentMethod: 'PAY_LATER',
                    paidAmount: 0,
                    items: validItems.map((r) => ({
                      productId: r.productId ? Number(r.productId) : undefined,
                      planId: r.planId ? Number(r.planId) : undefined,
                      itemCode: r.itemCode || undefined,
                      mrp: Number(r.mrp || r.price || 0),
                      name: r.name,
                      description: r.description || undefined,
                      cycle: r.cycle,
                      qty: Number(r.qty || 1),
                      price: Number(r.price || 0),
                      discount: Number(r.discount || 0),
                      discountType: r.discountType || discountType,
                      manualOverride: r.discountSource === 'MANUAL',
                      taxClassification: r.taxClassification || 'TAXABLE',
                      taxInclusive: Boolean(r.taxInclusive),
                      taxPct: Number(r.taxPct || 0),
                    })),
                  };

                  const wasSubscriptionOrder = hasSubscriptionPlan;
                  const res = await createPosBill(payload);
                  const inv = res?.invoice;
                  setCompletedInvoice(inv);

                  // Reset billing items & proposal calculations
                  setRows([createEmptyBillRow()]);
                  setDiscountType('PERCENTAGE');
                  setDiscountValue('0');
                  setExtraCharges('0');
                  setTaxPreview(null);
                  setActiveHoldBillId(null);

                  // Reset Customer Info & Telecaller Assignment
                  selectCustomer(null);
                  setSelectedTelecaller(null);
                  setCustomerQuery('');
                  setCustomerDropdownOpen(false);
                  setWalkInName('');
                  setWalkInPhone('');

                  // Reset customer-specific GST Configuration & verification state (preserving company defaults)
                  setCustomerGstProfiles([]);
                  setSelectedGstProfileId('');
                  setCustomerFallbackBilling(null);
                  setCustomGstin('');
                  setGstinVerification(null);
                  setGstinVerifyError('');
                  setVerifyingGstin(false);
                  setPlaceOfSupply(taxConfig?.supplier?.companyState || '');
                  setPlaceOfSupplyCode(taxConfig?.supplier?.companyStateCode || '');
                  setTaxType('CGST_SGST');
                  setGstRateOverride('');
                  setTaxInclusive(Boolean(taxConfig?.gstDefaults?.taxInclusive));

                  billIdempotencyRef.current = `pos-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
                  setLastBillRefreshKey((k) => k + 1);
                  toast.success(
                    wasSubscriptionOrder
                      ? `Plan sent to customer (${inv?.invoiceNo || ''}) — awaiting payment in Customer App`
                      : `Invoice ${inv?.invoiceNo || ''} created (${formatInr(inv?.totalAmount ?? grandTotal)})`,
                  );
                } catch (err) {
                  toast.error(crmError(err) || 'Failed to complete POS bill.');
                } finally {
                  setSubmittingBill(false);
                }
              }}
              className="h-9 shrink-0 whitespace-nowrap rounded-lg bg-[#22c55e] px-4 text-xs font-bold text-white shadow-sm hover:bg-[#16a34a] disabled:opacity-60"
            >
              {submittingBill
                ? 'Processing...'
                : hasSubscriptionPlan
                  ? 'Send Plan to Customer'
                  : 'Complete Sale'}
            </Button>
          </div>
        </div>
      </footer>

      <PosProposalHistoryDrawer
        open={proposalHistoryOpen}
        onClose={() => {
          setProposalHistoryOpen(false);
          setSelectedProposalIdForDrawer(null);
        }}
        refreshKey={proposalHistoryRefreshKey}
        initialExpandedId={selectedProposalIdForDrawer}
      />

      <PosProposalListModal
        open={proposalListModalOpen}
        onClose={() => setProposalListModalOpen(false)}
        refreshKey={proposalHistoryRefreshKey}
        telecallers={telecallers}
        defaultBranch={storeInfo?.branch || ''}
        onEditProposal={(prop) => {
          const loadedRows = (prop.items || []).map((it) => ({
            key: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            productId: it.planSnapshot?.productId ? String(it.planSnapshot.productId) : '',
            planId: it.planId ? String(it.planId) : '',
            itemCode: it.planSnapshot?.code || '',
            mrp: Number(it.unitPrice || 0),
            name: it.planName || '',
            description: it.planSnapshot?.description || '',
            cycle: it.planType || 'MONTHLY',
            qty: Number(it.quantity || 1),
            price: Number(it.unitPrice || 0),
            discount: Number(it.planSnapshot?.discount || 0),
            taxClassification: it.planSnapshot?.taxClassification || 'TAXABLE',
            taxPct: Number(it.planSnapshot?.taxPct || 0),
            isCustom: !it.planId && !it.planSnapshot?.productId,
          }));
          if (loadedRows.length > 0) setRows(loadedRows);
          if (prop.linkedCustomer?.id || prop.leadId) {
            selectCustomer({
              id: prop.linkedCustomer?.id || prop.leadId,
              kind: prop.linkedCustomer?.id ? 'CUSTOMER' : 'LEAD',
              name: prop.customerName,
              phone: prop.customerPhone,
              email: prop.customerEmail,
            });
            setCustomerQuery(prop.customerName || '');
          }
          if (prop.assignedEmployee?.id) {
            const matchedTc = telecallers.find((t) => t.id === prop.assignedEmployee.id);
            if (matchedTc) setSelectedTelecaller(matchedTc);
          }
          toast.info(`Loaded ${prop.proposalNumber} into POS for editing.`);
        }}
        onGenerateInvoice={async (prop) => {
          if (
            !prop.invoiceId &&
            !window.confirm(
              `Generate an invoice for proposal ${prop.proposalNumber} (${prop.customerName}, ${formatInr(prop.netTotal)})?`,
            )
          ) {
            return false;
          }
          try {
            const res = await generateInvoiceFromPosProposal(prop.id);
            const inv = res?.invoice;
            if (inv) setCompletedInvoice(inv);
            setLastBillRefreshKey((k) => k + 1);
            setProposalHistoryRefreshKey((k) => k + 1);
            toast.success(
              res?.alreadyExists || res?.deduplicated
                ? `Invoice ${inv?.invoiceNo || ''} already exists for ${prop.proposalNumber}.`
                : `Invoice ${inv?.invoiceNo || ''} generated from ${prop.proposalNumber}.`,
            );
            return true;
          } catch (err) {
            toast.error(crmError(err) || 'Failed to generate invoice from proposal.');
            return false;
          }
        }}
      />

      <PosInvoiceListModal
        open={invoiceListModalOpen}
        onClose={() => setInvoiceListModalOpen(false)}
        refreshKey={lastBillRefreshKey}
        telecallers={telecallers}
        defaultBranch={storeInfo?.branch || ''}
        onViewInvoice={(inv) => {
          setInvoiceListModalOpen(false);
          setCompletedInvoice(inv);
        }}
      />

      <PosCustomerPaymentHistoryModal
        open={paymentHistoryModalOpen}
        onClose={() => setPaymentHistoryModalOpen(false)}
        selectedCustomer={selectedCustomer}
        refreshTrigger={lastBillRefreshKey}
      />

      {/* Completed Invoice Modal */}
      {completedInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-emerald-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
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
              <button
                type="button"
                onClick={() => setCompletedInvoice(null)}
                aria-label="Close invoice modal"
                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="size-4" />
              </button>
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
              {String(completedInvoice.status || '').toUpperCase() === 'PAID' &&
              Number(completedInvoice.balanceAmount ?? 0) <= 0.01 ? (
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
                  Download Tax Invoice PDF
                </Button>
              ) : (
                <span className="mr-auto text-[11px] font-medium text-amber-700">
                  Tax Invoice unlocks after full payment.
                </span>
              )}
              {!(posSessionCtx && !posSessionCtx.isAdmin) && (
                <Link
                  href="/admin/pos/orders"
                  className="inline-flex h-9 items-center rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  View POS Orders
                </Link>
              )}
              <Button
                type="button"
                onClick={() => setCompletedInvoice(null)}
                className="h-9 rounded-lg bg-[#22c55e] px-4 text-xs font-semibold text-white hover:bg-[#16a34a]"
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
