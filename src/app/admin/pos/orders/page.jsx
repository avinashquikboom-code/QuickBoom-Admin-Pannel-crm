'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowUpDown,
  Columns3,
  CreditCard,
  Download,
  Eye,
  FileText,
  Printer,
  RotateCcw,
  RotateCw,
  Search,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { toast } from '@/hooks/use-toast';
import { crmError } from '@/modules/crm/crm-api';
import {
  bulkDeletePosOrders,
  createPosReturn,
  deletePosOrder,
  downloadInvoicePaymentReceiptPdf,
  downloadPosProposalPdf,
  downloadSalesInvoicePdf,
  fetchInvoicePaymentReceiptBlob,
  fetchPosCatalog,
  generateInvoiceFromPosProposal,
  getPosOrderById,
  getPosProposalById,
  listPosOrders,
  listPosProposals,
  recordInvoicePayment,
} from '@/modules/pos/pos-api';

const DATE_PRESETS = [
  { value: 'ALL', label: 'All Dates' },
  { value: 'TODAY', label: 'Today' },
  { value: 'YESTERDAY', label: 'Yesterday' },
  { value: 'THIS_WEEK', label: 'This Week' },
  { value: 'THIS_MONTH', label: 'This Month' },
  { value: 'PREVIOUS_MONTH', label: 'Previous Month' },
  { value: 'CUSTOM', label: 'Custom Range' },
];

const PAYMENT_STATUSES = ['ALL', 'PAID', 'PARTIALLY_PAID', 'PENDING', 'CANCELLED'];
const ORDER_STATUSES = ['ALL', 'COMPLETED', 'PARTIALLY_RETURNED', 'RETURNED'];

const ALL_COLUMNS = [
  { key: 'invoiceNo', label: 'Invoice Number' },
  { key: 'date', label: 'Date' },
  { key: 'createdAt', label: 'Created Date' },
  { key: 'dueDate', label: 'Due Date' },
  { key: 'customerName', label: 'Customer Name' },
  { key: 'totalAmount', label: 'Total Amount' },
  { key: 'amountPaid', label: 'Amount Paid' },
  { key: 'remainingAmount', label: 'Remaining Amount' },
  { key: 'paymentMode', label: 'Payment Mode' },
  { key: 'paymentStatus', label: 'Payment Status' },
  { key: 'orderType', label: 'Order Type' },
  { key: 'createdBy', label: 'Created By' },
  { key: 'channel', label: 'Channel' },
  { key: 'status', label: 'Status' },
  { key: 'actions', label: 'Actions' },
];

function formatInr(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(amount || 0));
}

function formatDate(v) {
  if (!v) return '—';
  return new Date(v).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatDateTime(v) {
  if (!v) return '—';
  return new Date(v).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function StatusPill({ value }) {
  const s = String(value || '').toUpperCase();
  const cls =
    s === 'PAID' || s === 'COMPLETED' || s === 'CONFIRMED'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : s === 'PARTIALLY_PAID' || s === 'PARTIALLY_RETURNED'
        ? 'bg-amber-50 text-amber-700 border-amber-200'
        : s === 'CANCELLED' || s === 'RETURNED' || s === 'FAILED'
          ? 'bg-rose-50 text-rose-700 border-rose-200'
          : 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${cls}`}>
      {s.replace(/_/g, ' ') || '—'}
    </span>
  );
}

function resolveOrderCustomerName(o) {
  if (!o) return 'Customer';
  if (o.isWalkIn) return o.walkInName || 'Walk-In Customer';
  if (o.customerDisplayName) return o.customerDisplayName;
  const custName = String(o.customer?.name || '').trim();
  const isGenericLead = /^Lead #\d+$/i.test(custName);
  return (
    String(o.customer?.companyName || '').trim() ||
    String(o.customer?.originLead?.companyName || '').trim() ||
    (!isGenericLead ? custName : '') ||
    [o.customer?.originLead?.firstName, o.customer?.originLead?.lastName]
      .filter(Boolean)
      .join(' ')
      .trim() ||
    custName ||
    'Customer'
  );
}

export default function PosOrdersPage() {
  const [viewMode, setViewMode] = React.useState('ALL');
  const [orders, setOrders] = React.useState([]);
  const [proposalCount, setProposalCount] = React.useState(0);
  const [customers, setCustomers] = React.useState([]);
  const [summary, setSummary] = React.useState({
    totalSales: 0,
    totalPaid: 0,
    totalDue: 0,
    count: 0,
  });
  const [loading, setLoading] = React.useState(true);
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);

  const [search, setSearch] = React.useState('');
  const [datePreset, setDatePreset] = React.useState('THIS_MONTH');
  const [fromDate, setFromDate] = React.useState('');
  const [toDate, setToDate] = React.useState('');
  const [customerId, setCustomerId] = React.useState('ALL');
  const [paymentStatus, setPaymentStatus] = React.useState('ALL');
  const [orderStatus, setOrderStatus] = React.useState('ALL');
  const [sortBy, setSortBy] = React.useState('issueDate');
  const [sortDir, setSortDir] = React.useState('desc');

  // Column visibility
  const [colMenuOpen, setColMenuOpen] = React.useState(false);
  const [visibleCols, setVisibleCols] = React.useState(() =>
    ALL_COLUMNS.reduce((acc, c) => ({ ...acc, [c.key]: true }), {}),
  );

  // Detail Drawer
  const [selectedOrder, setSelectedOrder] = React.useState(null);
  const [detailLoading, setDetailLoading] = React.useState(false);
  const [selectedProposal, setSelectedProposal] = React.useState(null);
  const [proposalDetailLoading, setProposalDetailLoading] = React.useState(false);
  const [convertingProposalId, setConvertingProposalId] = React.useState(null);

  // Record Payment State
  const [payModalOpen, setPayModalOpen] = React.useState(false);
  const [payMode, setPayMode] = React.useState('OFFLINE');
  const [payAmount, setPayAmount] = React.useState('');
  const [payMethod, setPayMethod] = React.useState('UPI');
  const [payRef, setPayRef] = React.useState('');
  const [payDate, setPayDate] = React.useState(() => new Date().toISOString().slice(0, 10));
  const [payBusy, setPayBusy] = React.useState(false);
  const payIdempotencyRef = React.useRef(`ord-pay-${Date.now()}`);

  // Return / Credit Note Modal
  const [returnModalOpen, setReturnModalOpen] = React.useState(false);
  const [returnAmount, setReturnAmount] = React.useState('');
  const [refundMethod, setRefundMethod] = React.useState('CASH');
  const [returnReason, setReturnReason] = React.useState('');
  const [returnBusy, setReturnBusy] = React.useState(false);

  // Selection & Delete state
  const [selectedIds, setSelectedIds] = React.useState([]);
  const [deleting, setDeleting] = React.useState(false);

  React.useEffect(() => {
    fetchPosCatalog()
      .then((cat) => setCustomers(Array.isArray(cat?.customers) ? cat.customers : []))
      .catch(() => {});
  }, []);

  const mapProposalToRow = React.useCallback((p) => {
    const netTotal = Number(p.netTotal || 0);
    const paidAmount = Number(p.paidAmount || 0);
    const remainingAmount =
      p.balanceAmount != null ? Number(p.balanceAmount) : Math.max(0, netTotal - paidAmount);
    return {
      id: `prop-${p.id}`,
      __isProposal: true,
      proposalId: p.id,
      invoiceNo: p.proposalNumber,
      issueDate: p.posDate || p.createdAt,
      createdAt: p.createdAt,
      dueDate: p.validUntil || null,
      customerDisplayName: p.customerName || p.linkedCustomer?.name || 'Customer',
      customerPhone: p.customerPhone || p.linkedCustomer?.phone || null,
      totalAmount: netTotal,
      paidAmount,
      remainingAmount,
      paymentModeDisplay: p.invoiceId ? 'Converted' : '—',
      status: p.paymentStatus || 'UNPAID',
      isWalkIn: false,
      salespersonName: p.createdByName || p.telecallerName || 'Admin',
      telecallerName: p.telecallerName || null,
      branchName: p.branchName || null,
      orderStatus: p.status || 'SENT',
      invoiceId: p.invoiceId || null,
      invoiceNoLinked: p.invoiceNo || null,
      rawProposal: p,
    };
  }, []);

  const fetchOrders = React.useCallback(async () => {
    setLoading(true);
    try {
      const commonParams = {
        page,
        limit: 20,
        search: search.trim() || undefined,
        datePreset: datePreset !== 'ALL' ? datePreset : undefined,
        fromDate: datePreset === 'CUSTOM' && fromDate ? fromDate : undefined,
        toDate: datePreset === 'CUSTOM' && toDate ? toDate : undefined,
        customerId: customerId !== 'ALL' ? customerId : undefined,
      };
      const [ordersRes, proposalsRes] = await Promise.all([
        viewMode === 'PROPOSALS'
          ? Promise.resolve(null)
          : listPosOrders({
              ...commonParams,
              paymentStatus,
              orderStatus,
              sortBy,
              sortDir,
            }),
        viewMode === 'ORDERS'
          ? listPosProposals({ ...commonParams, page: 1, limit: 1 })
          : listPosProposals({
              ...commonParams,
              paymentStatus: paymentStatus !== 'ALL' ? paymentStatus : undefined,
            }),
      ]);

      const orderItems = Array.isArray(ordersRes?.items) ? ordersRes.items : [];
      const proposalItemsRaw = Array.isArray(proposalsRes?.data)
        ? proposalsRes.data
        : Array.isArray(proposalsRes?.items)
          ? proposalsRes.items
          : Array.isArray(proposalsRes)
            ? proposalsRes
            : [];
      setProposalCount(Number(proposalsRes?.total || proposalItemsRaw.length || 0));

      if (ordersRes?.summary) {
        setSummary(ordersRes.summary);
      }

      if (viewMode === 'ORDERS') {
        setOrders(orderItems);
        setTotalPages(Number(ordersRes?.totalPages || 1));
      } else if (viewMode === 'PROPOSALS') {
        setOrders(proposalItemsRaw.map(mapProposalToRow));
        setTotalPages(Number(proposalsRes?.totalPages || 1));
      } else {
        const unconvertedProposals = proposalItemsRaw
          .filter((p) => !p.invoiceId)
          .map(mapProposalToRow);
        const merged = [...orderItems, ...unconvertedProposals].sort((a, b) => {
          const da = new Date(a.createdAt || a.issueDate || 0).getTime();
          const db = new Date(b.createdAt || b.issueDate || 0).getTime();
          return sortDir === 'asc' ? da - db : db - da;
        });
        setOrders(merged);
        setTotalPages(
          Math.max(Number(ordersRes?.totalPages || 1), Number(proposalsRes?.totalPages || 1)),
        );
      }
    } catch (err) {
      toast.error(crmError(err) || 'Failed to load POS orders.');
    } finally {
      setLoading(false);
    }
  }, [viewMode, page, search, datePreset, fromDate, toDate, customerId, paymentStatus, orderStatus, sortBy, sortDir, mapProposalToRow]);

  React.useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const openProposalDetail = async (proposalId) => {
    setProposalDetailLoading(true);
    try {
      const detail = await getPosProposalById(proposalId);
      setSelectedProposal(detail);
    } catch (err) {
      toast.error(crmError(err) || 'Failed to load proposal details.');
    } finally {
      setProposalDetailLoading(false);
    }
  };

  const handleConvertProposalToInvoice = async (proposal) => {
    if (!proposal?.id || convertingProposalId) return;
    setConvertingProposalId(proposal.id);
    try {
      const res = await generateInvoiceFromPosProposal(proposal.id);
      toast.success(`Invoice ${res?.invoice?.invoiceNo || ''} created from proposal.`);
      setSelectedProposal(null);
      await fetchOrders();
      if (res?.invoice?.id) {
        openOrderDetail(res.invoice.id);
      }
    } catch (err) {
      toast.error(crmError(err) || 'Failed to convert proposal to invoice.');
    } finally {
      setConvertingProposalId(null);
    }
  };

  const openOrderDetail = async (id) => {
    setDetailLoading(true);
    try {
      const detail = await getPosOrderById(id);
      setSelectedOrder(detail);
      const rem = Number(detail?.remainingAmount ?? detail?.balanceAmount ?? 0);
      setPayAmount(rem > 0 ? String(rem) : '');
      setPayMode('OFFLINE');
      setPayMethod('UPI');
      setPayRef('');
      setPayDate(new Date().toISOString().slice(0, 10));
      payIdempotencyRef.current = `ord-pay-${id}-${Date.now()}`;
    } catch (err) {
      toast.error(crmError(err) || 'Failed to load invoice details.');
    } finally {
      setDetailLoading(false);
    }
  };

  const toggleSort = (col) => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir('desc');
    }
  };

  const toggleColumn = (key) => {
    setVisibleCols((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const exportCsv = () => {
    const headers = ALL_COLUMNS.filter((c) => c.key !== 'actions' && visibleCols[c.key]).map(
      (c) => c.label,
    );
    const rows = orders.map((o) => {
      const map = {
        invoiceNo: o.invoiceNo,
        date: formatDate(o.issueDate),
        createdAt: formatDateTime(o.createdAt),
        dueDate: formatDate(o.dueDate),
        customerName: resolveOrderCustomerName(o),
        totalAmount: o.totalAmount,
        amountPaid: o.paidAmount ?? 0,
        remainingAmount:
          o.remainingAmount ?? Math.max(0, Number(o.totalAmount || 0) - Number(o.paidAmount || 0)),
        paymentMode: o.paymentModeDisplay || '—',
        paymentStatus: o.status,
        orderType: o.isWalkIn ? 'Walk-In' : 'Registered',
        createdBy: o.salespersonName || 'Admin',
        channel: 'POS Terminal',
        status: o.orderStatus || 'COMPLETED',
      };
      return ALL_COLUMNS.filter((c) => c.key !== 'actions' && visibleCols[c.key]).map(
        (c) => map[c.key],
      );
    });
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pos-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    if (!selectedOrder || payBusy) return;
    const numericAmount = Number(payAmount);
    const maxDue = Number(selectedOrder.remainingAmount ?? selectedOrder.balanceAmount ?? 0);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      toast.error('Enter a valid payment amount greater than zero.');
      return;
    }
    if (numericAmount > maxDue + 0.01) {
      toast.error(`Payment amount cannot exceed remaining due (${formatInr(maxDue)}).`);
      return;
    }
    if (payMode === 'ONLINE' && !payRef.trim()) {
      toast.error('Gateway Payment ID / Transaction Reference is required for Online payments.');
      return;
    }
    setPayBusy(true);
    try {
      const payRes = await recordInvoicePayment(selectedOrder.id, {
        amount: numericAmount,
        paymentMode: payMode,
        paymentMethod: payMethod,
        transactionRef: payRef.trim() || undefined,
        gatewayPaymentId: payMode === 'ONLINE' ? payRef.trim() : undefined,
        paymentDate: payDate ? new Date(`${payDate}T10:00:00.000Z`).toISOString() : undefined,
        idempotencyKey: payIdempotencyRef.current,
      });
      const rcptNo = payRes?.payment?.receiptNo;
      toast.success(
        rcptNo
          ? `Payment recorded • Receipt ${rcptNo} generated.`
          : 'Payment recorded successfully.',
      );
      setPayModalOpen(false);
      setPayAmount('');
      setPayRef('');
      payIdempotencyRef.current = `ord-pay-${selectedOrder.id}-${Date.now()}`;
      await openOrderDetail(selectedOrder.id);
      fetchOrders();
    } catch (err) {
      toast.error(crmError(err) || 'Failed to record payment.');
    } finally {
      setPayBusy(false);
    }
  };

  const handleInitiateReturn = async (e) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setReturnBusy(true);
    try {
      await createPosReturn({
        invoiceId: selectedOrder.id,
        returnAmount: Number(returnAmount),
        refundMethod,
        reason: returnReason,
        items: (selectedOrder.items || []).map((it) => ({
          productId: it.productId,
          itemName: it.itemName || it.product?.name,
          quantity: it.quantity,
          total: it.total,
        })),
      });
      toast.success('Credit note / sales return processed.');
      setReturnModalOpen(false);
      setReturnAmount('');
      setReturnReason('');
      await openOrderDetail(selectedOrder.id);
      fetchOrders();
    } catch (err) {
      toast.error(crmError(err) || 'Failed to initiate return.');
    } finally {
      setReturnBusy(false);
    }
  };

  const visibleCount = Object.values(visibleCols).filter(Boolean).length + 1;

  const allOnPageSelected =
    orders.length > 0 && orders.every((o) => selectedIds.includes(o.id));

  const toggleSelectAll = () => {
    if (allOnPageSelected) {
      setSelectedIds((prev) => prev.filter((id) => !orders.some((o) => o.id === id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...orders.map((o) => o.id)])));
    }
  };

  const toggleSelectOne = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleSingleDelete = async (order) => {
    if (!window.confirm(`Delete POS order ${order.invoiceNo}?`)) return;
    setDeleting(true);
    try {
      await deletePosOrder(order.id);
      toast.success(`Order ${order.invoiceNo} deleted.`);
      setSelectedIds((prev) => prev.filter((x) => x !== order.id));
      if (selectedOrder?.id === order.id) setSelectedOrder(null);
      fetchOrders();
    } catch (err) {
      toast.error(crmError(err) || 'Failed to delete POS order.');
    } finally {
      setDeleting(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    if (!window.confirm(`Delete ${selectedIds.length} selected POS order(s)?`)) return;
    setDeleting(true);
    try {
      await bulkDeletePosOrders(selectedIds);
      toast.success(`${selectedIds.length} POS order(s) deleted.`);
      setSelectedIds([]);
      fetchOrders();
    } catch (err) {
      toast.error(crmError(err) || 'Failed to delete selected orders.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5 p-4 sm:p-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#163A2E]">Orders</h1>
          <p className="text-xs text-slate-500">
            All Point of Sale orders & bills generated from Open Register
          </p>
        </div>
        <div className="relative flex flex-wrap items-center gap-2">
          <div className="relative">
            <Button
              type="button"
              variant="outline"
              onClick={() => setColMenuOpen((v) => !v)}
              className="h-9 text-xs"
            >
              <Columns3 className="mr-1.5 size-3.5" />
              Columns
            </Button>
            {colMenuOpen && (
              <div className="absolute right-0 z-30 mt-1.5 w-52 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
                <div className="mb-1 px-2 text-[11px] font-bold uppercase text-slate-400">
                  Toggle Columns
                </div>
                <div className="max-h-64 space-y-1 overflow-y-auto">
                  {ALL_COLUMNS.map((c) => (
                    <label
                      key={c.key}
                      className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-xs hover:bg-slate-50"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(visibleCols[c.key])}
                        onChange={() => toggleColumn(c.key)}
                      />
                      <span>{c.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>
          <Button variant="outline" onClick={exportCsv} className="h-9 text-xs">
            <Download className="mr-1.5 size-3.5" />
            Export
          </Button>
          <Button variant="outline" onClick={fetchOrders} className="h-9 text-xs">
            <RotateCw className="mr-1.5 size-3.5" />
            Refresh
          </Button>
          <Link
            href="/admin/pos"
            className="inline-flex h-9 items-center rounded-lg bg-[#163A2E] px-3.5 text-xs font-semibold text-white hover:bg-[#204C3D]"
          >
            Open Register
          </Link>
        </div>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] font-semibold text-slate-500">Total Orders</p>
          <p className="mt-1 text-lg font-bold text-slate-900">{summary.count}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] font-semibold text-slate-500">Total Sales</p>
          <p className="mt-1 text-lg font-bold text-[#163A2E]">{formatInr(summary.totalSales)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] font-semibold text-slate-500">Paid Amount</p>
          <p className="mt-1 text-lg font-bold text-emerald-700">{formatInr(summary.totalPaid)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] font-semibold text-slate-500">Remaining Amount</p>
          <p className="mt-1 text-lg font-bold text-amber-700">{formatInr(summary.totalDue)}</p>
        </div>
      </div>

      {/* View Tabs: All / Orders / Proposals */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { key: 'ALL', label: 'All (Orders & Proposals)' },
          { key: 'ORDERS', label: `Orders (${summary.count})` },
          { key: 'PROPOSALS', label: `Proposals (${proposalCount})` },
        ].map((tab) => {
          const active = viewMode === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setPage(1);
                setSelectedIds([]);
                setViewMode(tab.key);
              }}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                active
                  ? 'bg-[#163A2E] text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-slate-200 bg-white p-3.5 sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search invoice #, customer, created by..."
            className="h-9 pl-9 text-xs"
          />
        </div>
        <select
          value={datePreset}
          onChange={(e) => {
            setPage(1);
            setDatePreset(e.target.value);
          }}
          className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium"
        >
          {DATE_PRESETS.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </select>
        <select
          value={customerId}
          onChange={(e) => {
            setPage(1);
            setCustomerId(e.target.value);
          }}
          className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium"
        >
          <option value="ALL">All Customers</option>
          {customers.map((c) => (
            <option key={c.id} value={c.id}>
              {c.companyName || c.name}
            </option>
          ))}
        </select>
        <select
          value={paymentStatus}
          onChange={(e) => {
            setPage(1);
            setPaymentStatus(e.target.value);
          }}
          className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium"
        >
          {PAYMENT_STATUSES.map((s) => (
            <option key={s} value={s}>
              Payment: {s.replace(/_/g, ' ')}
            </option>
          ))}
        </select>
        <select
          value={orderStatus}
          onChange={(e) => {
            setPage(1);
            setOrderStatus(e.target.value);
          }}
          className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium"
        >
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>
              Order: {s.replace(/_/g, ' ')}
            </option>
          ))}
        </select>
        {datePreset === 'CUSTOM' && (
          <div className="flex items-center gap-1.5 lg:col-span-2">
            <Input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="h-9 text-xs"
            />
            <Input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="h-9 text-xs"
            />
          </div>
        )}
      </div>

      {/* Bulk Selection Bar */}
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs">
          <span className="font-semibold text-rose-900">
            {selectedIds.length} order(s) selected
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setSelectedIds([])}
              className="h-8 text-xs"
            >
              Clear
            </Button>
            <Button
              type="button"
              disabled={deleting}
              onClick={handleBulkDelete}
              className="h-8 bg-rose-600 text-xs text-white hover:bg-rose-700"
            >
              <Trash2 className="mr-1.5 size-3.5" />
              {deleting ? 'Deleting...' : 'Delete Selected'}
            </Button>
          </div>
        </div>
      )}

      {/* Mobile Card View */}
      <div className="space-y-2.5 md:hidden">
        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white py-8 text-center text-xs text-slate-400">
            Loading POS orders...
          </div>
        ) : orders.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white py-8 text-center text-xs text-slate-400">
            No POS orders found.
          </div>
        ) : (
          orders.map((o) => {
            const custName = o.isWalkIn
              ? o.walkInName || 'Walk-In Customer'
              : o.customer?.name || 'Customer';
            return (
              <div
                key={o.id}
                onClick={() => openOrderDetail(o.id)}
                className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-2 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(o.id)}
                      onChange={() => toggleSelectOne(o.id)}
                    />
                    <div>
                      <div className="font-bold text-[#163A2E]">{o.invoiceNo}</div>
                      <div className="text-[11px] text-slate-500">{formatDateTime(o.createdAt)}</div>
                    </div>
                  </div>
                  <StatusPill value={o.status} />
                </div>
                <div className="flex items-center justify-between text-slate-700">
                  <span className="font-semibold">{custName}</span>
                  <span className="font-bold text-slate-900">{formatInr(o.totalAmount)}</span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>
                    {o.paymentModeDisplay || '—'} • Paid: {formatInr(o.paidAmount || 0)} • Rem:{' '}
                    {formatInr(
                      o.remainingAmount ??
                        Math.max(0, Number(o.totalAmount || 0) - Number(o.paidAmount || 0)),
                    )}
                  </span>
                  <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => openOrderDetail(o.id)}
                      className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
                    >
                      <Eye className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadSalesInvoicePdf(o.id, `${o.invoiceNo}.pdf`).catch((err) =>
                          toast.error(err.message),
                        )
                      }
                      className="rounded-lg p-1.5 text-emerald-700 hover:bg-emerald-50"
                    >
                      <Download className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={() => handleSingleDelete(o)}
                      className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Table */}
      <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs md:block">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
              <tr>
                <th className="w-9 px-3 py-2.5">
                  <input
                    type="checkbox"
                    checked={allOnPageSelected}
                    onChange={toggleSelectAll}
                    aria-label="Select all orders"
                  />
                </th>
                {visibleCols.invoiceNo && (
                  <th className="px-3 py-2.5 whitespace-nowrap">
                    <button type="button" onClick={() => toggleSort('invoiceNo')} className="inline-flex items-center gap-1">
                      Invoice Number <ArrowUpDown className="size-3" />
                    </button>
                  </th>
                )}
                {visibleCols.date && (
                  <th className="px-3 py-2.5 whitespace-nowrap">
                    <button type="button" onClick={() => toggleSort('issueDate')} className="inline-flex items-center gap-1">
                      Date <ArrowUpDown className="size-3" />
                    </button>
                  </th>
                )}
                {visibleCols.createdAt && <th className="px-3 py-2.5 whitespace-nowrap">Created Date</th>}
                {visibleCols.dueDate && <th className="px-3 py-2.5 whitespace-nowrap">Due Date</th>}
                {visibleCols.customerName && <th className="px-3 py-2.5 whitespace-nowrap">Customer Name</th>}
                {visibleCols.totalAmount && (
                  <th className="px-3 py-2.5 text-right whitespace-nowrap">
                    <button type="button" onClick={() => toggleSort('totalAmount')} className="inline-flex items-center gap-1">
                      Total Amount <ArrowUpDown className="size-3" />
                    </button>
                  </th>
                )}
                {visibleCols.amountPaid && (
                  <th className="px-3 py-2.5 text-right whitespace-nowrap">
                    <button type="button" onClick={() => toggleSort('paidAmount')} className="inline-flex items-center gap-1">
                      Amount Paid <ArrowUpDown className="size-3" />
                    </button>
                  </th>
                )}
                {visibleCols.remainingAmount && (
                  <th className="px-3 py-2.5 text-right whitespace-nowrap">
                    <button type="button" onClick={() => toggleSort('balanceAmount')} className="inline-flex items-center gap-1">
                      Remaining Amount <ArrowUpDown className="size-3" />
                    </button>
                  </th>
                )}
                {visibleCols.paymentMode && <th className="px-3 py-2.5 whitespace-nowrap">Payment Mode</th>}
                {visibleCols.paymentStatus && <th className="px-3 py-2.5 whitespace-nowrap">Payment Status</th>}
                {visibleCols.orderType && <th className="px-3 py-2.5 whitespace-nowrap">Order Type</th>}
                {visibleCols.createdBy && <th className="px-3 py-2.5 whitespace-nowrap">Created By</th>}
                {visibleCols.channel && <th className="px-3 py-2.5 whitespace-nowrap">Channel</th>}
                {visibleCols.status && <th className="px-3 py-2.5 whitespace-nowrap">Status</th>}
                {visibleCols.actions && <th className="px-3 py-2.5 text-right whitespace-nowrap">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={visibleCount} className="py-10 text-center text-slate-400">
                    Loading POS orders...
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={visibleCount} className="py-10 text-center text-slate-400">
                    No POS orders found.
                  </td>
                </tr>
              ) : (
                orders.map((o) => {
                  const custName = resolveOrderCustomerName(o);
                  const isProp = Boolean(o.__isProposal);
                  return (
                    <tr
                      key={o.id}
                      onClick={() =>
                        isProp ? openProposalDetail(o.proposalId) : openOrderDetail(o.id)
                      }
                      className="cursor-pointer hover:bg-emerald-50/40"
                    >
                      <td
                        className="w-9 px-3 py-2.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {!isProp ? (
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(o.id)}
                            onChange={() => toggleSelectOne(o.id)}
                            aria-label={`Select ${o.invoiceNo}`}
                          />
                        ) : (
                          <span className="inline-block size-3.5" />
                        )}
                      </td>
                      {visibleCols.invoiceNo && (
                        <td className="px-3 py-2.5 font-bold text-[#163A2E] whitespace-nowrap">
                          <span>{o.taxInvoiceNo || o.invoiceNo}</span>
                          {o.taxInvoiceNo && o.invoiceNo && o.taxInvoiceNo !== o.invoiceNo && (
                            <span className="block text-[10px] font-normal text-slate-500">
                              POS Ref: {o.invoiceNo}
                            </span>
                          )}
                          {isProp && (
                            <span className="ml-1.5 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 border border-emerald-200">
                              Proposal
                            </span>
                          )}
                        </td>
                      )}
                      {visibleCols.date && (
                        <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap">
                          {formatDate(o.issueDate)}
                        </td>
                      )}
                      {visibleCols.createdAt && (
                        <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap">
                          {formatDateTime(o.createdAt)}
                        </td>
                      )}
                      {visibleCols.dueDate && (
                        <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap">
                          {formatDate(o.dueDate)}
                        </td>
                      )}
                      {visibleCols.customerName && (
                        <td className="px-3 py-2.5 font-semibold text-slate-800 whitespace-nowrap">
                          {custName}
                        </td>
                      )}
                      {visibleCols.totalAmount && (
                        <td className="px-3 py-2.5 text-right font-bold text-slate-900 tabular-nums whitespace-nowrap">
                          {formatInr(o.totalAmount)}
                        </td>
                      )}
                      {visibleCols.amountPaid && (
                        <td className="px-3 py-2.5 text-right font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                          {formatInr(o.paidAmount || 0)}
                        </td>
                      )}
                      {visibleCols.remainingAmount && (
                        <td className="px-3 py-2.5 text-right font-semibold text-amber-700 tabular-nums whitespace-nowrap">
                          {formatInr(
                            o.remainingAmount ??
                              Math.max(0, Number(o.totalAmount || 0) - Number(o.paidAmount || 0)),
                          )}
                        </td>
                      )}
                      {visibleCols.paymentMode && (
                        <td
                          className="px-3 py-2.5 font-medium text-slate-700 whitespace-nowrap"
                          title={
                            Array.isArray(o.paymentMethodBreakdown) &&
                            o.paymentMethodBreakdown.length > 0
                              ? o.paymentMethodBreakdown
                                  .map((b) => `${b.label}: ${formatInr(b.amount)}`)
                                  .join(' | ')
                              : undefined
                          }
                        >
                          {o.paymentModeDisplay || '—'}
                        </td>
                      )}
                      {visibleCols.paymentStatus && (
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <StatusPill value={o.status} />
                        </td>
                      )}
                      {visibleCols.orderType && (
                        <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap">
                          {isProp ? 'Proposal' : o.isWalkIn ? 'Walk-In' : 'Registered'}
                        </td>
                      )}
                      {visibleCols.createdBy && (
                        <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap">
                          {o.salespersonName || 'Admin'}
                        </td>
                      )}
                      {visibleCols.channel && (
                        <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap">
                          POS Terminal
                        </td>
                      )}
                      {visibleCols.status && (
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <StatusPill value={o.orderStatus || 'COMPLETED'} />
                        </td>
                      )}
                      {visibleCols.actions && (
                        <td
                          className="px-3 py-2.5 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                isProp ? openProposalDetail(o.proposalId) : openOrderDetail(o.id)
                              }
                              title="View"
                              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
                            >
                              <Eye className="size-3.5" />
                            </button>
                            {(isProp ||
                              o.finalInvoiceAvailable ||
                              (String(o.status || '').toUpperCase() === 'PAID' &&
                                Number(o.remainingAmount ?? o.balanceAmount ?? 1) <= 0.01)) && (
                              <button
                                type="button"
                                onClick={() =>
                                  (isProp
                                    ? downloadPosProposalPdf(o.proposalId, `${o.invoiceNo}.pdf`)
                                    : downloadSalesInvoicePdf(
                                        o.id,
                                        `${(o.taxInvoiceNo || o.invoiceNo).replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`,
                                      )
                                  ).catch((err) => toast.error(err.message))
                                }
                                title={isProp ? 'Download Proposal PDF' : 'Download Final Tax Invoice PDF'}
                                className="rounded-lg p-1.5 text-emerald-700 hover:bg-emerald-50"
                              >
                                <Download className="size-3.5" />
                              </button>
                            )}
                            {!isProp && (
                              <button
                                type="button"
                                disabled={deleting}
                                onClick={() => handleSingleDelete(o)}
                                title="Delete Order"
                                className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                              >
                                <Trash2 className="size-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 px-4 py-2.5 text-xs text-slate-600">
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-1.5">
            <Button
              type="button"
              variant="outline"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="h-8 text-xs"
            >
              Previous
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="h-8 text-xs"
            >
              Next
            </Button>
          </div>
        </div>
      </div>

      {/* Invoice Details Drawer */}
      {(selectedOrder || detailLoading) && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40">
          <div className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-[#163A2E] px-5 py-3.5 text-white">
              <div className="flex items-center gap-2">
                <FileText className="size-4 text-emerald-300" />
                <div>
                  <h2 className="text-sm font-bold">
                    {selectedOrder?.invoiceNo || 'Loading Invoice...'}
                  </h2>
                  <p className="text-[11px] text-emerald-200">
                    {selectedOrder ? formatDateTime(selectedOrder.issueDate) : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="rounded-lg p-1 hover:bg-white/15"
              >
                <X className="size-4" />
              </button>
            </div>

            {detailLoading ? (
              <div className="flex-1 p-8 text-center text-xs text-slate-500">
                Loading invoice details...
              </div>
            ) : (
              <div className="flex-1 space-y-5 overflow-y-auto p-5 text-xs">
                <div className="flex flex-wrap gap-2">
                  {(selectedOrder.finalInvoiceAvailable ||
                    (String(selectedOrder.status || '').toUpperCase() === 'PAID' &&
                      Number(selectedOrder.remainingAmount ?? selectedOrder.balanceAmount ?? 1) <= 0.01)) ? (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() =>
                          downloadSalesInvoicePdf(
                            selectedOrder.id,
                            `${(selectedOrder.taxInvoiceNo || selectedOrder.invoiceNo).replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`,
                          ).catch((err) => toast.error(err.message))
                        }
                        className="h-8 text-xs"
                      >
                        <Download className="mr-1.5 size-3.5" />
                        Download Tax Invoice PDF
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => window.print()}
                        className="h-8 text-xs"
                      >
                        <Printer className="mr-1.5 size-3.5" />
                        Print
                      </Button>
                    </>
                  ) : (
                    <div className="w-full rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] font-medium text-amber-800">
                      Final Tax Invoice unlocks automatically once full payment is received. Use Payment Receipts below for partial payments.
                    </div>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      navigator.clipboard?.writeText(
                        `Invoice ${selectedOrder.invoiceNo} - ${formatInr(selectedOrder.totalAmount)}`,
                      );
                      toast.success('Invoice summary copied to clipboard');
                    }}
                    className="h-8 text-xs"
                  >
                    <Share2 className="mr-1.5 size-3.5" />
                    Share
                  </Button>
                  {Number(selectedOrder.balanceAmount || 0) > 0.01 && (
                    <Button
                      type="button"
                      onClick={() => {
                        setPayAmount(String(selectedOrder.balanceAmount));
                        setPayModalOpen(true);
                      }}
                      className="h-8 bg-[#16A34A] text-xs text-white hover:bg-[#15803D]"
                    >
                      <CreditCard className="mr-1.5 size-3.5" />
                      Record Payment
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setReturnAmount(String(selectedOrder.totalAmount));
                      setReturnModalOpen(true);
                    }}
                    className="h-8 border-rose-200 text-xs text-rose-700 hover:bg-rose-50"
                  >
                    <RotateCcw className="mr-1.5 size-3.5" />
                    Credit Note / Return
                  </Button>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 p-3.5 space-y-1.5">
                    <h3 className="font-bold uppercase text-[11px] text-slate-500">
                      Invoice Information
                    </h3>
                    <div>Store: <strong>{selectedOrder.storeName || 'QB Suite Store'}</strong> ({selectedOrder.branchName || 'Main Branch'})</div>
                    <div>Created By: <strong>{selectedOrder.salespersonName || 'Admin'}</strong></div>
                    <div className="flex items-center gap-2">Payment: <StatusPill value={selectedOrder.status} /></div>
                    <div className="flex items-center gap-2">Order: <StatusPill value={selectedOrder.orderStatus || 'COMPLETED'} /></div>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-3.5 space-y-1.5">
                    <h3 className="font-bold uppercase text-[11px] text-slate-500">
                      Customer Information
                    </h3>
                    <div className="font-bold text-slate-900">
                      {resolveOrderCustomerName(selectedOrder)}
                    </div>
                    <div>Mobile: {selectedOrder.isWalkIn ? selectedOrder.walkInPhone || '—' : selectedOrder.customer?.phone || '—'}</div>
                    <div>Email: {selectedOrder.customer?.email || '—'}</div>
                    <div>Address: {selectedOrder.customer?.address || '—'}</div>
                  </div>
                </div>

                <div className="overflow-hidden rounded-xl border border-slate-200">
                  <div className="bg-slate-50 px-3.5 py-2 font-bold uppercase text-[11px] text-slate-500">
                    Items
                  </div>
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 text-[11px] text-slate-500">
                      <tr>
                        <th className="px-3 py-2">Item</th>
                        <th className="px-3 py-2 text-right">Qty</th>
                        <th className="px-3 py-2 text-right">Price</th>
                        <th className="px-3 py-2 text-right">Tax</th>
                        <th className="px-3 py-2 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(selectedOrder.items || []).map((it) => (
                        <tr key={it.id}>
                          <td className="px-3 py-2 font-semibold">{it.itemName || it.product?.name || 'Item'}</td>
                          <td className="px-3 py-2 text-right">{it.quantity}</td>
                          <td className="px-3 py-2 text-right">{formatInr(it.unitPrice)}</td>
                          <td className="px-3 py-2 text-right">{formatInr(it.taxAmount || 0)}</td>
                          <td className="px-3 py-2 text-right font-bold">{formatInr(it.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
                  <div className="flex justify-between"><span>Subtotal</span><span>{formatInr(selectedOrder.subTotal)}</span></div>
                  <div className="flex justify-between"><span>Discount</span><span>-{formatInr(selectedOrder.discount)}</span></div>
                  <div className="flex justify-between"><span>Tax</span><span>{formatInr(selectedOrder.taxAmount)}</span></div>
                  <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-extrabold text-[#163A2E]">
                    <span>Grand Total</span>
                    <span>{formatInr(selectedOrder.totalAmount)}</span>
                  </div>
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>Paid</span>
                    <span>{formatInr(selectedOrder.paidAmount)}</span>
                  </div>
                  <div className="flex justify-between text-amber-700 font-semibold">
                    <span>Remaining Amount</span>
                    <span>{formatInr(selectedOrder.remainingAmount ?? selectedOrder.balanceAmount)}</span>
                  </div>
                </div>

                {/* Inline Record Payment Section */}
                {Number(selectedOrder.remainingAmount ?? selectedOrder.balanceAmount ?? 0) > 0.01 && (
                  <form
                    onSubmit={handleRecordPayment}
                    className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#163A2E]">
                        <CreditCard className="size-3.5 text-emerald-700" />
                        Record Payment
                      </h3>
                      <span className="text-[11px] font-semibold text-amber-700">
                        Remaining: {formatInr(selectedOrder.remainingAmount ?? selectedOrder.balanceAmount)}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 rounded-lg bg-white p-2.5 text-[11px] border border-emerald-100">
                      <div>
                        <span className="block text-slate-500">Total Plan Amount</span>
                        <span className="font-bold text-slate-900">{formatInr(selectedOrder.totalAmount)}</span>
                      </div>
                      <div>
                        <span className="block text-slate-500">Previously Paid</span>
                        <span className="font-bold text-emerald-700">{formatInr(selectedOrder.paidAmount)}</span>
                      </div>
                      <div>
                        <span className="block text-slate-500">Remaining</span>
                        <span className="font-bold text-amber-700">{formatInr(selectedOrder.remainingAmount ?? selectedOrder.balanceAmount)}</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                          Amount Received (INR) *
                        </label>
                        <Input
                          type="number"
                          step="0.01"
                          min="0.01"
                          max={Number(selectedOrder.remainingAmount ?? selectedOrder.balanceAmount ?? 0)}
                          required
                          value={payAmount}
                          onChange={(e) => setPayAmount(e.target.value)}
                          className="h-9 bg-white text-xs font-semibold"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                          Payment Date *
                        </label>
                        <Input
                          type="date"
                          required
                          value={payDate}
                          onChange={(e) => setPayDate(e.target.value)}
                          className="h-9 bg-white text-xs"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                          Payment Mode *
                        </label>
                        <div className="grid grid-cols-2 gap-1.5">
                          {['OFFLINE', 'ONLINE'].map((mode) => (
                            <button
                              key={mode}
                              type="button"
                              onClick={() => {
                                setPayMode(mode);
                                setPayMethod(mode === 'ONLINE' ? 'RAZORPAY' : 'CASH');
                              }}
                              className={`h-9 rounded-lg border text-xs font-bold transition-colors ${
                                payMode === mode
                                  ? 'border-[#16A34A] bg-[#16A34A] text-white'
                                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              {mode === 'OFFLINE' ? 'Offline' : 'Online'}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                          Payment Method *
                        </label>
                        <select
                          value={payMethod}
                          onChange={(e) => setPayMethod(e.target.value)}
                          className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold"
                        >
                          {payMode === 'ONLINE' ? (
                            <>
                              <option value="RAZORPAY">Razorpay</option>
                              <option value="UPI">UPI</option>
                              <option value="NET_BANKING">Net Banking</option>
                              <option value="CARD">Card</option>
                            </>
                          ) : (
                            <>
                              <option value="CASH">Cash</option>
                              <option value="UPI">UPI</option>
                              <option value="BANK_TRANSFER">Bank Transfer</option>
                              <option value="CARD">Card</option>
                              <option value="CHEQUE">Cheque</option>
                            </>
                          )}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                        {payMode === 'ONLINE'
                          ? 'Gateway Payment ID / Transaction Ref *'
                          : 'Transaction Reference / UTR (Optional)'}
                      </label>
                      <Input
                        value={payRef}
                        required={payMode === 'ONLINE'}
                        onChange={(e) => setPayRef(e.target.value)}
                        placeholder={
                          payMode === 'ONLINE'
                            ? 'e.g. pay_Px9AbC123456'
                            : 'UTR / Cheque / Receipt reference'
                        }
                        className="h-9 bg-white text-xs"
                      />
                    </div>

                    <div className="flex justify-end">
                      <Button
                        type="submit"
                        disabled={payBusy}
                        className="h-9 bg-[#163A2E] px-4 text-xs font-semibold text-white hover:bg-[#204C3D]"
                      >
                        {payBusy ? 'Saving...' : 'Save Payment'}
                      </Button>
                    </div>
                  </form>
                )}

                {Array.isArray(selectedOrder.payments) && selectedOrder.payments.length > 0 && (
                  <div className="overflow-hidden rounded-xl border border-slate-200">
                    <div className="flex items-center justify-between bg-slate-50 px-3.5 py-2">
                      <span className="font-bold uppercase text-[11px] text-slate-500">
                        Payment History & Receipts ({selectedOrder.paymentModeDisplay || '—'})
                      </span>
                      <span className="text-[10.5px] font-semibold text-slate-500">
                        {selectedOrder.payments.length} transaction(s)
                      </span>
                    </div>
                    <div className="divide-y divide-slate-100">
                      {selectedOrder.payments.map((p) => {
                        const isConfirmed = ['CONFIRMED', 'SUCCESS', 'PAID'].includes(
                          String(p.status || '').toUpperCase(),
                        );
                        const rcptLabel =
                          p.receiptNo ||
                          (isConfirmed
                            ? `QUIKBOOM-RECEIPT-${new Date(p.paymentDate || p.createdAt).getFullYear()}-${String(p.id).padStart(6, '0')}`
                            : null);
                        return (
                          <div key={p.id} className="flex flex-col gap-2 px-3.5 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between">
                            <div>
                              <div className="flex flex-wrap items-center gap-1.5 font-semibold text-slate-900">
                                <span>{p.paymentMethod || '—'}</span>
                                <span className="text-[10px] font-normal text-slate-500">
                                  ({p.paymentMode || 'OFFLINE'})
                                </span>
                                {rcptLabel && (
                                  <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 border border-emerald-200">
                                    {rcptLabel}
                                  </span>
                                )}
                              </div>
                              <div className="text-[10.5px] text-slate-500 mt-0.5">
                                {formatDateTime(p.paymentDate || p.createdAt)}
                                {p.transactionRef ? ` • Ref: ${p.transactionRef}` : ''}
                              </div>
                            </div>
                            <div className="flex items-center justify-between gap-3 sm:justify-end">
                              <div className="text-right">
                                <div className="font-bold text-slate-900 tabular-nums">
                                  {formatInr(p.amount)}
                                </div>
                                <span className="text-[10px] font-semibold uppercase text-slate-500">
                                  {p.status}
                                </span>
                              </div>
                              {isConfirmed && (
                                <div className="flex items-center gap-1">
                                  <Button
                                    type="button"
                                    variant="outline"
                                    onClick={async () => {
                                      try {
                                        const blob = await fetchInvoicePaymentReceiptBlob(
                                          selectedOrder.id,
                                          p.id,
                                        );
                                        const url = window.URL.createObjectURL(blob);
                                        window.open(url, '_blank', 'noopener,noreferrer');
                                        setTimeout(() => window.URL.revokeObjectURL(url), 60000);
                                      } catch (err) {
                                        toast.error(crmError(err) || err.message || 'Failed to open receipt.');
                                      }
                                    }}
                                    className="h-7 px-2 text-[11px]"
                                  >
                                    <Eye className="mr-1 size-3" />
                                    View Receipt
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() =>
                                      downloadInvoicePaymentReceiptPdf(
                                        selectedOrder.id,
                                        p.id,
                                        `${rcptLabel || `Receipt-${p.id}`}.pdf`,
                                      ).catch((err) =>
                                        toast.error(crmError(err) || err.message || 'Failed to download receipt.'),
                                      )
                                    }
                                    className="h-7 px-2 text-[11px] text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                                  >
                                    <Download className="mr-1 size-3" />
                                    PDF
                                  </Button>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {payModalOpen && selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleRecordPayment} className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl space-y-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Record Payment ({selectedOrder.invoiceNo})</h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Remaining Due: <span className="font-bold text-amber-700">{formatInr(selectedOrder.balanceAmount)}</span>
              </p>
            </div>
            <Input type="number" step="0.01" min="0.01" max={selectedOrder.balanceAmount} required value={payAmount} onChange={(e) => setPayAmount(e.target.value)} className="h-9 text-xs" />
            <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)} className="h-9 w-full rounded-lg border border-slate-200 px-2.5 text-xs">
              <option value="CASH">Cash</option>
              <option value="UPI">UPI</option>
              <option value="CARD">Card</option>
              <option value="BANK_TRANSFER">Bank Transfer</option>
              <option value="CHEQUE">Cheque</option>
            </select>
            <Input value={payRef} onChange={(e) => setPayRef(e.target.value)} placeholder="UTR / Ref (Optional)" className="h-9 text-xs" />
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setPayModalOpen(false)} className="h-9 text-xs">Cancel</Button>
              <Button type="submit" disabled={payBusy} className="h-9 bg-[#163A2E] text-xs text-white">{payBusy ? 'Saving...' : 'Save Payment'}</Button>
            </div>
          </form>
        </div>
      )}

      {returnModalOpen && selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleInitiateReturn} className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Credit Note / Return ({selectedOrder.invoiceNo})</h3>
            <Input type="number" step="0.01" min="0.01" required value={returnAmount} onChange={(e) => setReturnAmount(e.target.value)} className="h-9 text-xs" />
            <select value={refundMethod} onChange={(e) => setRefundMethod(e.target.value)} className="h-9 w-full rounded-lg border border-slate-200 px-2.5 text-xs">
              <option value="CASH">Cash</option>
              <option value="UPI">UPI</option>
              <option value="CARD">Card</option>
              <option value="BANK_TRANSFER">Bank Transfer</option>
            </select>
            <Input value={returnReason} onChange={(e) => setReturnReason(e.target.value)} placeholder="Reason" className="h-9 text-xs" />
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setReturnModalOpen(false)} className="h-9 text-xs">Cancel</Button>
              <Button type="submit" disabled={returnBusy} className="h-9 bg-rose-600 text-xs text-white hover:bg-rose-700">{returnBusy ? 'Processing...' : 'Confirm'}</Button>
            </div>
          </form>
        </div>
      )}

      {/* Proposal Detail Drawer */}
      {(selectedProposal || proposalDetailLoading) && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[1px]">
          <div className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-base font-bold text-[#163A2E]">
                  {selectedProposal?.proposalNumber || 'POS Proposal Details'}
                </h2>
                <p className="text-xs text-slate-500">
                  {selectedProposal ? formatDateTime(selectedProposal.posDate || selectedProposal.createdAt) : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProposal(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="size-4" />
              </button>
            </div>

            {proposalDetailLoading || !selectedProposal ? (
              <div className="flex-1 p-8 text-center text-xs text-slate-500">
                Loading proposal details...
              </div>
            ) : (
              <div className="flex-1 space-y-5 overflow-y-auto p-5 text-xs">
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() =>
                      downloadPosProposalPdf(
                        selectedProposal.id,
                        `${selectedProposal.proposalNumber}.pdf`,
                      ).catch((err) => toast.error(err.message))
                    }
                    className="h-8 text-xs"
                  >
                    <Download className="mr-1.5 size-3.5" />
                    Download PDF
                  </Button>
                  {!selectedProposal.invoiceId && (
                    <Button
                      type="button"
                      disabled={convertingProposalId === selectedProposal.id}
                      onClick={() => handleConvertProposalToInvoice(selectedProposal)}
                      className="h-8 bg-[#16A34A] text-xs text-white hover:bg-[#15803D]"
                    >
                      <FileText className="mr-1.5 size-3.5" />
                      {convertingProposalId === selectedProposal.id
                        ? 'Converting...'
                        : 'Convert to Invoice'}
                    </Button>
                  )}
                  {selectedProposal.invoiceId && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        const invId = selectedProposal.invoiceId;
                        setSelectedProposal(null);
                        openOrderDetail(invId);
                      }}
                      className="h-8 text-xs"
                    >
                      <Eye className="mr-1.5 size-3.5" />
                      View Linked Invoice ({selectedProposal.invoiceNo || `#${selectedProposal.invoiceId}`})
                    </Button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 sm:grid-cols-2">
                  <div>
                    <p className="text-[11px] font-semibold text-slate-500">Customer</p>
                    <p className="mt-0.5 font-bold text-slate-900">
                      {selectedProposal.customerName || 'Customer'}
                    </p>
                    <p className="text-slate-600">{selectedProposal.customerPhone || '—'}</p>
                    <p className="text-slate-600">{selectedProposal.customerEmail || '—'}</p>
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      Proposal Status: <StatusPill value={selectedProposal.status || 'SENT'} />
                    </div>
                    <div className="flex items-center gap-2">
                      Payment Status: <StatusPill value={selectedProposal.paymentStatus || 'UNPAID'} />
                    </div>
                    <p className="text-slate-600">
                      Created By: <span className="font-semibold text-slate-900">{selectedProposal.createdByName || 'Admin'}</span>
                    </p>
                    <p className="text-slate-600">
                      Telecaller: <span className="font-semibold text-slate-900">{selectedProposal.telecallerName || '—'}</span>
                    </p>
                    <p className="text-slate-600">
                      Branch: <span className="font-semibold text-slate-900">{selectedProposal.branchName || '—'}</span>
                    </p>
                  </div>
                </div>

                <div className="overflow-hidden rounded-xl border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-[11px] font-bold uppercase text-slate-600">
                      <tr>
                        <th className="px-3 py-2">Item / Plan</th>
                        <th className="px-3 py-2">Cycle</th>
                        <th className="px-3 py-2 text-right">Qty</th>
                        <th className="px-3 py-2 text-right">Price</th>
                        <th className="px-3 py-2 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(selectedProposal.items || []).map((it) => (
                        <tr key={it.id}>
                          <td className="px-3 py-2 font-semibold text-slate-800">{it.planName}</td>
                          <td className="px-3 py-2 text-slate-600">{it.planType || '—'}</td>
                          <td className="px-3 py-2 text-right">{it.quantity}</td>
                          <td className="px-3 py-2 text-right">{formatInr(it.unitPrice)}</td>
                          <td className="px-3 py-2 text-right font-bold">{formatInr(it.lineTotal)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="rounded-xl border border-slate-200 p-4 space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Subtotal</span>
                    <span className="font-semibold">{formatInr(selectedProposal.subtotal)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Discount</span>
                    <span className="font-semibold">{formatInr(selectedProposal.discountAmount)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">GST</span>
                    <span className="font-semibold">{formatInr(selectedProposal.gstAmount)}</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-100 pt-1.5 text-sm font-bold text-[#163A2E]">
                    <span>Proposal Total</span>
                    <span>{formatInr(selectedProposal.netTotal)}</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
