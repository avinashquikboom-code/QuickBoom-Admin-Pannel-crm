'use client';

import * as React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  Receipt,
  Search,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { crmError } from '@/modules/crm/crm-api';
import { fetchPosCustomerPaymentHistory } from '@/modules/pos/pos-api';

const formatInr = (n) =>
  `₹${Number(n || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatDate = (d) => {
  if (!d) return '—';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleDateString('en-IN', {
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
};

export function PosCustomerPaymentHistoryModal({
  open,
  onClose,
  selectedCustomer,
  refreshTrigger = 0,
}) {
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');
  const [summary, setSummary] = React.useState({
    totalInvoiced: 0,
    totalPaid: 0,
    totalOutstanding: 0,
    invoiceCount: 0,
  });
  const [items, setItems] = React.useState([]);
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState('ALL');

  const targetEntityId =
    selectedCustomer?.customerId ||
    (selectedCustomer?.kind === 'LEAD' ? selectedCustomer?.leadId : null) ||
    selectedCustomer?.id ||
    null;
  const targetKind = selectedCustomer?.customerId
    ? 'CUSTOMER'
    : selectedCustomer?.kind || 'CUSTOMER';

  React.useEffect(() => {
    setItems([]);
    setSummary({
      totalInvoiced: 0,
      totalPaid: 0,
      totalOutstanding: 0,
      invoiceCount: 0,
    });
    setError('');
    setPage(1);
  }, [open, targetEntityId, targetKind]);

  React.useEffect(() => {
    if (!open || !targetEntityId) {
      if (open && !targetEntityId) {
        setItems([]);
        setSummary({
          totalInvoiced: 0,
          totalPaid: 0,
          totalOutstanding: 0,
          invoiceCount: 0,
        });
        setError('');
        if (process.env.NODE_ENV !== 'production') {
          console.info('[POS][PaymentHistory]', {
            customerId: selectedCustomer?.customerId ?? null,
            leadId: selectedCustomer?.leadId ?? null,
            endpoint: null,
            status: 'NO_CUSTOMER_SELECTED',
            count: 0,
          });
        }
      }
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError('');
    const endpoint = `/admin/pos/customers/${targetEntityId}/payment-history?kind=${targetKind}`;

    fetchPosCustomerPaymentHistory(targetEntityId, {
      kind: targetKind,
      search: search.trim() || undefined,
      status: statusFilter !== 'ALL' ? statusFilter : undefined,
      page,
      limit: 10,
    })
      .then((res) => {
        if (cancelled) return;
        const nextItems = Array.isArray(res?.items) ? res.items : [];
        setSummary(
          res?.summary || {
            totalInvoiced: 0,
            totalPaid: 0,
            totalOutstanding: 0,
            invoiceCount: 0,
          },
        );
        setItems(nextItems);
        setTotalPages(Math.max(1, Number(res?.totalPages || 1)));
        if (process.env.NODE_ENV !== 'production') {
          console.info('[POS][PaymentHistory]', {
            customerId: selectedCustomer?.customerId ?? null,
            leadId: selectedCustomer?.leadId ?? null,
            endpoint,
            status: 200,
            count: nextItems.length,
          });
        }
      })
      .catch((err) => {
        if (cancelled) return;
        const msg = crmError(err) || 'Failed to load payment history.';
        setError(msg);
        toast.error(msg);
        if (process.env.NODE_ENV !== 'production') {
          console.warn('[POS][PaymentHistory]', {
            customerId: selectedCustomer?.customerId ?? null,
            leadId: selectedCustomer?.leadId ?? null,
            endpoint,
            status: err?.response?.status ?? 'ERR',
            error: msg,
          });
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    open,
    targetEntityId,
    targetKind,
    selectedCustomer?.customerId,
    selectedCustomer?.leadId,
    search,
    statusFilter,
    page,
    refreshTrigger,
  ]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-end bg-slate-900/40 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-xl bg-emerald-50 text-[#107569]">
              <Wallet className="size-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Payment History
              </h2>
              <p className="text-[11px] text-slate-500">
                {selectedCustomer
                  ? `${selectedCustomer.name} · Verified invoices & payment records`
                  : 'Select a customer to view payment history'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="size-4" />
          </button>
        </div>

        {selectedCustomer && (
          <div className="border-b border-slate-100 bg-slate-50/60 px-5 py-3 space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="rounded-lg border border-slate-200 bg-white px-3 py-2">
                <span className="text-[10px] text-slate-400 block">Total Invoiced</span>
                <span className="font-bold text-slate-900">
                  {formatInr(summary.totalInvoiced)}
                </span>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white px-3 py-2">
                <span className="text-[10px] text-slate-400 block">Total Paid</span>
                <span className="font-bold text-emerald-700">
                  {formatInr(summary.totalPaid)}
                </span>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white px-3 py-2">
                <span className="text-[10px] text-slate-400 block">Total Outstanding</span>
                <span className="font-bold text-amber-700">
                  {formatInr(summary.totalOutstanding)}
                </span>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white px-3 py-2">
                <span className="text-[10px] text-slate-400 block">Invoices</span>
                <span className="font-bold text-slate-900">
                  {summary.invoiceCount}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search invoice, proposal or transaction ref..."
                  className="h-8 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-2.5 text-xs outline-none focus:border-[#107569]"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 outline-none"
              >
                <option value="ALL">All Payment Statuses</option>
                <option value="PAID">Paid</option>
                <option value="PARTIALLY_PAID">Partially Paid</option>
                <option value="UNPAID">Unpaid</option>
                <option value="PENDING">Pending</option>
                <option value="FAILED">Failed</option>
                <option value="OVERDUE">Overdue</option>
                <option value="REFUNDED">Refunded</option>
              </select>
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-5">
          {!targetEntityId ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center">
              <User className="mb-2 size-8 text-slate-400" />
              <p className="text-sm font-semibold text-slate-700">
                No Customer Selected
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Select a customer in the POS search bar to view their verified invoice and payment history.
              </p>
            </div>
          ) : loading ? (
            <div className="flex items-center justify-center py-12 text-xs text-slate-500">
              <Loader2 className="mr-2 size-4 animate-spin text-[#107569]" />
              Loading payment history...
            </div>
          ) : error ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
              {error}
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center">
              <Receipt className="mb-2 size-8 text-slate-400" />
              <p className="text-sm font-semibold text-slate-700">
                No Payment History Found
              </p>
              <p className="mt-1 text-xs text-slate-500">
                This customer has no matching invoices or payment records.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {items.map((inv) => (
                <div
                  key={inv.invoiceId}
                  className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900">
                          {inv.invoiceNumber}
                        </span>
                        {inv.relatedProposalNumber && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                            {inv.relatedProposalNumber}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 text-[11px] text-slate-500">
                        Invoice: {formatDate(inv.invoiceDate)}
                        {inv.dueDate ? ` · Due: ${formatDate(inv.dueDate)}` : ''}
                      </div>
                    </div>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                        PAYMENT_BADGE[inv.paymentStatus] ||
                        'bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      {inv.paymentStatus.replace(/_/g, ' ')}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 rounded-lg bg-slate-50 px-2.5 py-2 text-[11px]">
                    <div>
                      <span className="text-[9.5px] text-slate-400 block">Invoice Total</span>
                      <span className="font-bold text-slate-900">
                        {formatInr(inv.invoiceTotal)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[9.5px] text-slate-400 block">Amount Paid</span>
                      <span className="font-bold text-emerald-700">
                        {formatInr(inv.amountPaid)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[9.5px] text-slate-400 block">Outstanding</span>
                      <span className="font-bold text-amber-700">
                        {formatInr(inv.outstandingAmount)}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 pt-0.5">
                    <span>
                      Method: <strong className="text-slate-700">{inv.paymentMethod || '—'}</strong>
                    </span>
                    <span>
                      Ref: <strong className="text-slate-700">{inv.transactionReference || '—'}</strong>
                    </span>
                    <span>
                      Paid: <strong className="text-slate-700">{formatDate(inv.paymentDate)}</strong>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {selectedCustomer && totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3 text-xs text-slate-600">
            <span>
              Page {page} of {totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-slate-200 p-1.5 disabled:opacity-40"
              >
                <ChevronLeft className="size-3.5" />
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-lg border border-slate-200 p-1.5 disabled:opacity-40"
              >
                <ChevronRight className="size-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
