'use client';

import * as React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  Loader2,
  MessageCircle,
  Printer,
  Receipt,
  RefreshCw,
  RotateCcw,
  Search,
  Wallet,
  X,
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { crmError } from '@/modules/crm/crm-api';
import {
  downloadSalesInvoicePdf,
  fetchCustomerLastBillPdfBlob,
  listPosOrders,
  resendCustomerLastBillWhatsapp,
} from '@/modules/pos/pos-api';

const formatInr = (val) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(val || 0));

const formatDate = (val) => {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const PAYMENT_BADGE = {
  PAID: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  PARTIALLY_PAID: 'bg-amber-50 text-amber-800 border-amber-200',
  UNPAID: 'bg-slate-100 text-slate-700 border-slate-200',
  PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
  FAILED: 'bg-rose-50 text-rose-700 border-rose-200',
  OVERDUE: 'bg-rose-50 text-rose-800 border-rose-200',
  REFUNDED: 'bg-purple-50 text-purple-800 border-purple-200',
  CANCELLED: 'bg-slate-100 text-slate-500 border-slate-200',
};

export function PosInvoiceListModal({
  open,
  onClose,
  refreshKey = 0,
  telecallers = [],
  defaultBranch = '',
  onViewInvoice,
}) {
  const [rows, setRows] = React.useState([]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');
  const [search, setSearch] = React.useState('');
  const [fromDate, setFromDate] = React.useState('');
  const [toDate, setToDate] = React.useState('');
  const [branch, setBranch] = React.useState('ALL');
  const [paymentStatus, setPaymentStatus] = React.useState('ALL');
  const [createdById, setCreatedById] = React.useState('ALL');
  const [telecallerId, setTelecallerId] = React.useState('ALL');
  const [page, setPage] = React.useState(1);
  const [limit, setLimit] = React.useState(20);
  const [total, setTotal] = React.useState(0);
  const [totalPages, setTotalPages] = React.useState(1);
  const [busyId, setBusyId] = React.useState(null);
  const [paymentDetailRow, setPaymentDetailRow] = React.useState(null);

  const loadInvoices = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await listPosOrders({
        page,
        limit,
        search: search.trim() || undefined,
        paymentStatus: paymentStatus !== 'ALL' ? paymentStatus : undefined,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        branchName: branch !== 'ALL' ? branch : undefined,
        createdById: createdById !== 'ALL' ? Number(createdById) : undefined,
        assignedEmployeeId: telecallerId !== 'ALL' ? Number(telecallerId) : undefined,
      });
      const list = Array.isArray(res?.items)
        ? res.items
        : Array.isArray(res?.data)
          ? res.data
          : Array.isArray(res)
            ? res
            : [];
      setRows(list);
      const tot = Number(res?.total ?? list.length);
      setTotal(tot);
      setTotalPages(Math.max(1, Number(res?.totalPages ?? Math.ceil(tot / limit))));
    } catch (err) {
      setRows([]);
      setError(crmError(err) || 'Failed to load invoices.');
    } finally {
      setLoading(false);
    }
  }, [page, limit, search, paymentStatus, fromDate, toDate, branch, createdById, telecallerId]);

  React.useEffect(() => {
    if (open) {
      loadInvoices();
    }
  }, [open, refreshKey, loadInvoices]);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (paymentDetailRow) {
          setPaymentDetailRow(null);
        } else {
          onClose?.();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, paymentDetailRow, onClose]);

  const branchOptions = React.useMemo(() => {
    const set = new Set();
    if (defaultBranch) set.add(defaultBranch);
    for (const r of rows) {
      if (r.branchName) set.add(r.branchName);
    }
    return Array.from(set);
  }, [rows, defaultBranch]);

  const createdByOptions = React.useMemo(() => {
    const map = new Map();
    for (const r of rows) {
      if (r.salespersonId && r.salespersonName) {
        map.set(String(r.salespersonId), r.salespersonName);
      }
    }
    return Array.from(map.entries());
  }, [rows]);

  const resetFilters = () => {
    setSearch('');
    setFromDate('');
    setToDate('');
    setBranch('ALL');
    setPaymentStatus('ALL');
    setCreatedById('ALL');
    setTelecallerId('ALL');
    setPage(1);
  };

  const handlePrint = async (row) => {
    setBusyId(row.id);
    try {
      const custId = row.customerId || row.leadId;
      if (custId) {
        const blob = await fetchCustomerLastBillPdfBlob(
          custId,
          row.customerId ? 'CUSTOMER' : 'LEAD',
          row.id,
        );
        const url = window.URL.createObjectURL(blob);
        const win = window.open(url, '_blank', 'noopener');
        if (win) {
          win.addEventListener('load', () => {
            try {
              win.print();
            } catch {}
          });
        } else {
          await downloadSalesInvoicePdf(row.id, `${row.invoiceNo || `Invoice-${row.id}`}.pdf`);
        }
        setTimeout(() => window.URL.revokeObjectURL(url), 15000);
      } else {
        await downloadSalesInvoicePdf(row.id, `${row.invoiceNo || `Invoice-${row.id}`}.pdf`);
      }
    } catch (err) {
      toast.error(crmError(err) || 'Failed to print invoice PDF.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDownload = async (row) => {
    setBusyId(row.id);
    try {
      await downloadSalesInvoicePdf(row.id, `${row.invoiceNo || `Invoice-${row.id}`}.pdf`);
    } catch (err) {
      toast.error(crmError(err) || 'Failed to download invoice PDF.');
    } finally {
      setBusyId(null);
    }
  };

  const handleWhatsapp = async (row) => {
    const custId = row.customerId || row.leadId;
    const phone = row.customer?.phone || row.walkInPhone;
    if (!custId || !phone) {
      toast.error('Customer ID or mobile number is missing for WhatsApp sharing.');
      return;
    }
    setBusyId(row.id);
    try {
      await resendCustomerLastBillWhatsapp(custId, {
        kind: row.customerId ? 'CUSTOMER' : 'LEAD',
        invoiceId: row.id,
        phone,
      });
      toast.success(`Invoice ${row.invoiceNo} shared via WhatsApp.`);
    } catch (err) {
      toast.error(crmError(err) || 'Failed to share invoice via WhatsApp.');
    } finally {
      setBusyId(null);
    }
  };

  if (!open) return null;

  const startIdx = total === 0 ? 0 : (page - 1) * limit + 1;
  const endIdx = Math.min(total, page * limit);

  const pageNumbers = [];
  const maxBtns = 5;
  let pStart = Math.max(1, page - Math.floor(maxBtns / 2));
  let pEnd = Math.min(totalPages, pStart + maxBtns - 1);
  if (pEnd - pStart + 1 < maxBtns) {
    pStart = Math.max(1, pEnd - maxBtns + 1);
  }
  for (let p = pStart; p <= pEnd; p++) pageNumbers.push(p);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4">
      <div
        onClick={onClose}
        className="fixed inset-0 bg-slate-900/55 backdrop-blur-[1px]"
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Invoice List"
        className="relative z-10 flex h-[86vh] w-[95vw] max-w-[1440px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl md:h-[82vh] md:w-[92vw]"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-xl bg-emerald-50 text-[#16A34A]">
              <Receipt className="size-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">Invoice List</h2>
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-[#163A2E]">
                  {total}
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                All POS invoices & payment records across customers
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadInvoices}
              disabled={loading}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Invoice List"
              className="inline-flex size-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="shrink-0 border-b border-slate-200 bg-slate-50/70 px-5 py-3">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-8">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search invoice no., customer or mobile..."
                className="h-8 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-2.5 text-xs outline-none focus:border-emerald-400"
              />
            </div>

            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(1);
              }}
              aria-label="Date From"
              className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 outline-none focus:border-emerald-400"
            />

            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
              aria-label="Date To"
              className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 outline-none focus:border-emerald-400"
            />

            <select
              value={branch}
              onChange={(e) => {
                setBranch(e.target.value);
                setPage(1);
              }}
              aria-label="Branch"
              className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 outline-none focus:border-emerald-400"
            >
              <option value="ALL">All Branches</option>
              {branchOptions.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>

            <select
              value={paymentStatus}
              onChange={(e) => {
                setPaymentStatus(e.target.value);
                setPage(1);
              }}
              aria-label="Payment Status"
              className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 outline-none focus:border-emerald-400"
            >
              <option value="ALL">All Payment Statuses</option>
              <option value="PAID">Paid</option>
              <option value="PARTIALLY_PAID">Partially Paid</option>
              <option value="UNPAID">Unpaid</option>
              <option value="PENDING">Pending</option>
              <option value="OVERDUE">Overdue</option>
              <option value="REFUNDED">Refunded</option>
            </select>

            <select
              value={createdById}
              onChange={(e) => {
                setCreatedById(e.target.value);
                setPage(1);
              }}
              aria-label="Created By"
              className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 outline-none focus:border-emerald-400"
            >
              <option value="ALL">Created By: All</option>
              {createdByOptions.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>

            <div className="flex gap-1.5">
              <select
                value={telecallerId}
                onChange={(e) => {
                  setTelecallerId(e.target.value);
                  setPage(1);
                }}
                aria-label="Telecaller / Salesman"
                className="h-8 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 outline-none focus:border-emerald-400"
              >
                <option value="ALL">Telecaller: All</option>
                {telecallers.map((t) => (
                  <option key={t.id} value={String(t.id)}>
                    {t.fullName}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={resetFilters}
                title="Reset Filters"
                className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                <RotateCcw className="size-3.5" />
                <span className="hidden xl:inline">Reset</span>
              </button>
            </div>
          </div>
        </div>

        {/* Table Container */}
        <div className="min-h-0 flex-1 overflow-auto">
          {error ? (
            <div className="m-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-rose-700">
              {error}
            </div>
          ) : loading && rows.length === 0 ? (
            <div className="flex h-full items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="size-4 animate-spin text-emerald-600" />
              <span>Loading invoices...</span>
            </div>
          ) : rows.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 p-8 text-center">
              <Receipt className="size-8 text-slate-300" />
              <p className="text-sm font-semibold text-slate-700">No invoices found</p>
              <p className="text-xs text-slate-500">Try adjusting your search or filter criteria.</p>
            </div>
          ) : (
            <table className="w-full min-w-[1120px] text-left text-xs">
              <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-3 py-2.5 w-14">Sr. No.</th>
                  <th className="px-3 py-2.5">Invoice No.</th>
                  <th className="px-3 py-2.5">Invoice Date</th>
                  <th className="px-3 py-2.5">Customer</th>
                  <th className="px-3 py-2.5">Mobile No.</th>
                  <th className="px-3 py-2.5 text-right">Total Amount</th>
                  <th className="px-3 py-2.5 text-right">Amount Paid</th>
                  <th className="px-3 py-2.5 text-right">Balance Due</th>
                  <th className="px-3 py-2.5">Payment Status</th>
                  <th className="px-3 py-2.5">Telecaller</th>
                  <th className="px-3 py-2.5">Created By</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row, idx) => {
                  const srNo = (page - 1) * limit + idx + 1;
                  const payStatus = String(row.status || 'UNPAID').toUpperCase();
                  const badgeCls =
                    PAYMENT_BADGE[payStatus] ||
                    'bg-slate-100 text-slate-700 border-slate-200';
                  const customerName =
                    row.customerDisplayName ||
                    (row.isWalkIn ? row.walkInName || 'Walk-In' : row.customer?.name) ||
                    '—';
                  const mobile = row.customer?.phone || row.walkInPhone || '—';
                  const isBusy = busyId === row.id;

                  return (
                    <tr key={row.id} className="hover:bg-emerald-50/30">
                      <td className="px-3 py-2.5 font-mono text-slate-500">{srNo}</td>
                      <td className="px-3 py-2.5 font-bold text-[#163A2E]">
                        {row.invoiceNo}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-slate-600">
                        {formatDate(row.issueDate || row.createdAt)}
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-slate-900">
                        {customerName}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-slate-600">
                        {mobile}
                      </td>
                      <td className="px-3 py-2.5 text-right font-bold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatInr(row.totalAmount)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                        {formatInr(row.paidAmount)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold text-amber-700 tabular-nums whitespace-nowrap">
                        {formatInr(row.balanceAmount)}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${badgeCls}`}
                        >
                          {payStatus.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">
                        {row.telecallerName || '—'}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">
                        {row.createdByName || row.salespersonName || '—'}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => onViewInvoice?.(row)}
                            title="View invoice"
                            className="inline-flex size-7 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-emerald-50 hover:text-[#163A2E]"
                          >
                            <Eye className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handlePrint(row)}
                            title="Print invoice"
                            className="inline-flex size-7 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-emerald-50 hover:text-[#163A2E] disabled:opacity-50"
                          >
                            <Printer className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDownload(row)}
                            title="Download PDF"
                            className="inline-flex size-7 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-emerald-50 hover:text-[#163A2E] disabled:opacity-50"
                          >
                            <Download className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleWhatsapp(row)}
                            title="Share via WhatsApp"
                            className="inline-flex size-7 items-center justify-center rounded-md border border-slate-200 text-emerald-600 hover:bg-emerald-50 disabled:opacity-50"
                          >
                            <MessageCircle className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPaymentDetailRow(row)}
                            title="View payment details"
                            className="inline-flex size-7 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-emerald-50 hover:text-[#163A2E]"
                          >
                            <Wallet className="size-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination Footer */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-5 py-2.5 text-xs">
          <div className="flex items-center gap-2 text-slate-600">
            <span>Rows per page:</span>
            <select
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setPage(1);
              }}
              aria-label="Page size"
              className="h-7 rounded-md border border-slate-200 bg-white px-2 text-xs font-semibold"
            >
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
            <span className="ml-2 text-slate-500">
              Showing {startIdx}–{endIdx} of {total}
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-45"
            >
              <ChevronLeft className="size-3.5" />
              <span>Previous</span>
            </button>
            {pageNumbers.map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => setPage(num)}
                className={`inline-flex h-7 min-w-7 items-center justify-center rounded-md border px-2 font-bold ${
                  num === page
                    ? 'border-[#16A34A] bg-[#16A34A] text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                {num}
              </button>
            ))}
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-45"
            >
              <span>Next</span>
              <ChevronRight className="size-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Payment Details Modal */}
      {paymentDetailRow && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div
            onClick={() => setPaymentDetailRow(null)}
            className="fixed inset-0 bg-slate-900/50"
          />
          <div className="relative z-10 w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Payment Details — {paymentDetailRow.invoiceNo}
                </h3>
                <p className="text-xs text-slate-500">
                  {paymentDetailRow.customerDisplayName || 'Customer'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPaymentDetailRow(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-xs">
              <div>
                <span className="block text-[10px] text-slate-500">Total</span>
                <span className="font-bold text-slate-900">
                  {formatInr(paymentDetailRow.totalAmount)}
                </span>
              </div>
              <div>
                <span className="block text-[10px] text-slate-500">Paid</span>
                <span className="font-bold text-emerald-700">
                  {formatInr(paymentDetailRow.paidAmount)}
                </span>
              </div>
              <div>
                <span className="block text-[10px] text-slate-500">Balance</span>
                <span className="font-bold text-amber-700">
                  {formatInr(paymentDetailRow.balanceAmount)}
                </span>
              </div>
            </div>

            <div className="mt-3 max-h-60 space-y-2 overflow-y-auto">
              {(paymentDetailRow.payments || []).length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-500">
                  No payments recorded yet for this invoice.
                </p>
              ) : (
                paymentDetailRow.payments.map((pay) => (
                  <div
                    key={pay.id}
                    className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-slate-900">
                        {pay.method || pay.paymentMode || 'Payment'}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {formatDate(pay.paymentDate || pay.createdAt)}
                        {pay.reference ? ` • Ref: ${pay.reference}` : ''}
                      </div>
                    </div>
                    <span className="font-bold text-emerald-700">
                      {formatInr(pay.amount)}
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setPaymentDetailRow(null)}
                className="inline-flex h-8 items-center rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
