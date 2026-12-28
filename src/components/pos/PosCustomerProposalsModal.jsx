'use client';

import * as React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  Loader2,
  Search,
  User,
  X,
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { crmError } from '@/modules/crm/crm-api';
import { fetchPosCustomerProposals } from '@/modules/pos/pos-api';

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

const PROPOSAL_BADGE = {
  PENDING: 'bg-amber-50 text-amber-800 border-amber-200',
  ACCEPTED: 'bg-blue-50 text-blue-800 border-blue-200',
  CONVERTED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  REJECTED: 'bg-rose-50 text-rose-800 border-rose-200',
  EXPIRED: 'bg-slate-100 text-slate-600 border-slate-200',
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

export function PosCustomerProposalsModal({
  open,
  onClose,
  selectedCustomer,
  refreshTrigger = 0,
}) {
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');
  const [items, setItems] = React.useState([]);
  const [total, setTotal] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState('ALL');
  const [selectedProposal, setSelectedProposal] = React.useState(null);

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
    setTotal(0);
    setError('');
    setPage(1);
    setSelectedProposal(null);
  }, [open, targetEntityId, targetKind]);

  React.useEffect(() => {
    if (!open || !targetEntityId) {
      if (open && !targetEntityId) {
        setItems([]);
        setTotal(0);
        setError('');
        if (process.env.NODE_ENV !== 'production') {
          console.info('[POS][Proposals]', {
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
    const endpoint = `/admin/pos/customers/${targetEntityId}/proposals?kind=${targetKind}`;

    fetchPosCustomerProposals(targetEntityId, {
      kind: targetKind,
      search: search.trim() || undefined,
      status: statusFilter !== 'ALL' ? statusFilter : undefined,
      page,
      limit: 10,
    })
      .then((res) => {
        if (cancelled) return;
        const nextItems = Array.isArray(res?.items) ? res.items : [];
        setItems(nextItems);
        setTotal(Number(res?.total || 0));
        setTotalPages(Math.max(1, Number(res?.totalPages || 1)));
        if (process.env.NODE_ENV !== 'production') {
          console.info('[POS][Proposals]', {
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
        const msg = crmError(err) || 'Failed to load customer proposals.';
        setError(msg);
        toast.error(msg);
        if (process.env.NODE_ENV !== 'production') {
          console.warn('[POS][Proposals]', {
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
              <FileText className="size-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Customer Proposals ({total})
              </h2>
              <p className="text-[11px] text-slate-500">
                {selectedCustomer
                  ? `${selectedCustomer.name} · Sent POS & Admin Panel proposals`
                  : 'Select a customer to view proposals'}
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

        {selectedCustomer && !selectedProposal && (
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-5 py-3 bg-slate-50/60">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search proposal no or item..."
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
              <option value="ALL">All Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="ACCEPTED">Accepted</option>
              <option value="CONVERTED">Converted / Active</option>
              <option value="REJECTED">Rejected</option>
              <option value="EXPIRED">Expired</option>
            </select>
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
                Select a customer in the POS search bar to view proposals sent to them.
              </p>
            </div>
          ) : loading ? (
            <div className="flex items-center justify-center py-12 text-xs text-slate-500">
              <Loader2 className="mr-2 size-4 animate-spin text-[#107569]" />
              Loading proposals...
            </div>
          ) : error ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
              {error}
            </div>
          ) : selectedProposal ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setSelectedProposal(null)}
                  className="text-xs font-semibold text-[#107569] hover:underline"
                >
                  ← Back to Proposals
                </button>
                <div className="flex items-center gap-1.5">
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                      PROPOSAL_BADGE[selectedProposal.proposalStatus] ||
                      'bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    Proposal: {selectedProposal.proposalStatus}
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                      PAYMENT_BADGE[selectedProposal.paymentStatus] ||
                      'bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    Payment: {selectedProposal.paymentStatus.replace(/_/g, ' ')}
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <span className="text-[10px] text-slate-400 block">Proposal No</span>
                  <span className="font-bold text-slate-900">
                    {selectedProposal.proposalNumber}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">Date</span>
                  <span className="font-semibold text-slate-800">
                    {formatDate(selectedProposal.proposalDate)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">Source</span>
                  <span className="font-semibold text-slate-800">
                    {selectedProposal.source === 'POS' ? 'POS' : 'Admin Panel'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">Invoice No</span>
                  <span className="font-semibold text-slate-800">
                    {selectedProposal.invoiceNo || '—'}
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-slate-50 text-[10px] font-bold uppercase text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2">Item / Plan</th>
                      <th className="px-3 py-2 text-right">Qty</th>
                      <th className="px-3 py-2">Cycle</th>
                      <th className="px-3 py-2 text-right">Unit Price</th>
                      <th className="px-3 py-2 text-right">Discount</th>
                      <th className="px-3 py-2 text-right">GST</th>
                      <th className="px-3 py-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(selectedProposal.items || []).map((it, idx) => (
                      <tr key={it.id || idx}>
                        <td className="px-3 py-2">
                          <div className="font-semibold text-slate-900">
                            {it.planName}
                          </div>
                          {it.description && (
                            <div className="text-[10px] text-slate-500">
                              {it.description}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {it.quantity}
                        </td>
                        <td className="px-3 py-2 text-slate-600">
                          {it.billingCycle}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {formatInr(it.unitPrice)}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-emerald-700">
                          {Number(it.discount || 0) > 0
                            ? `-${formatInr(it.discount)}`
                            : '₹0.00'}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {formatInr(it.taxAmount || 0)}
                        </td>
                        <td className="px-3 py-2 text-right font-bold text-slate-900 tabular-nums">
                          {formatInr(it.lineTotal)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
                <div>
                  <span className="text-[10px] text-slate-400 block">Original Amount</span>
                  <span className="font-bold text-slate-900">
                    {formatInr(selectedProposal.originalAmount)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">Discount</span>
                  <span className="font-bold text-emerald-700">
                    -{formatInr(selectedProposal.discountAmount)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">Total GST</span>
                  <span className="font-bold text-slate-900">
                    {formatInr(selectedProposal.taxAmount)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">Final Payable</span>
                  <span className="font-extrabold text-slate-900">
                    {formatInr(selectedProposal.finalPayable)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">Amount Paid</span>
                  <span className="font-bold text-emerald-700">
                    {formatInr(selectedProposal.amountPaid)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">Outstanding</span>
                  <span className="font-bold text-amber-700">
                    {formatInr(selectedProposal.outstandingAmount)}
                  </span>
                </div>
              </div>
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center">
              <FileText className="mb-2 size-8 text-slate-400" />
              <p className="text-sm font-semibold text-slate-700">
                No Proposals Found
              </p>
              <p className="mt-1 text-xs text-slate-500">
                No proposals match the selected customer and filter.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {items.map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900">
                          {p.proposalNumber}
                        </span>
                        <span className="text-[10.5px] text-slate-500">
                          {formatDate(p.proposalDate)}
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] text-slate-600">
                        {(p.items || [])
                          .map((it) => `${it.planName} (×${it.quantity})`)
                          .join(', ')}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                          PROPOSAL_BADGE[p.proposalStatus] ||
                          'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {p.proposalStatus}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                          PAYMENT_BADGE[p.paymentStatus] ||
                          'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {p.paymentStatus.replace(/_/g, ' ')}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 rounded-lg bg-slate-50 px-2.5 py-2 text-[11px]">
                    <div>
                      <span className="text-[9.5px] text-slate-400 block">Original</span>
                      <span className="font-semibold text-slate-800">{formatInr(p.originalAmount)}</span>
                    </div>
                    <div>
                      <span className="text-[9.5px] text-slate-400 block">Discount</span>
                      <span className="font-semibold text-emerald-700">-{formatInr(p.discountAmount)}</span>
                    </div>
                    <div>
                      <span className="text-[9.5px] text-slate-400 block">GST</span>
                      <span className="font-semibold text-slate-800">{formatInr(p.taxAmount)}</span>
                    </div>
                    <div>
                      <span className="text-[9.5px] text-slate-400 block">Final</span>
                      <span className="font-bold text-slate-900">{formatInr(p.finalPayable)}</span>
                    </div>
                    <div>
                      <span className="text-[9.5px] text-slate-400 block">Paid</span>
                      <span className="font-semibold text-emerald-700">{formatInr(p.amountPaid)}</span>
                    </div>
                    <div>
                      <span className="text-[9.5px] text-slate-400 block">Balance</span>
                      <span className="font-semibold text-amber-700">{formatInr(p.outstandingAmount)}</span>
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setSelectedProposal(p)}
                      className="text-xs font-semibold text-[#107569] hover:underline"
                    >
                      View Proposal Details →
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {selectedCustomer && !selectedProposal && totalPages > 1 && (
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
