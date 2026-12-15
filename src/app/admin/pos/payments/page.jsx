'use client';

import * as React from 'react';
import Link from 'next/link';
import { RotateCw, Search } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { toast } from '@/hooks/use-toast';
import { crmError } from '@/modules/crm/crm-api';
import { listPosPayments } from '@/modules/pos/pos-api';

function formatInr(v) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(v || 0));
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

export default function PosPaymentsPage() {
  const [payments, setPayments] = React.useState([]);
  const [summary, setSummary] = React.useState({
    totalCollected: 0,
    totalRefunded: 0,
    count: 0,
  });
  const [loading, setLoading] = React.useState(true);
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);

  const [search, setSearch] = React.useState('');
  const [paymentMethod, setPaymentMethod] = React.useState('ALL');
  const [status, setStatus] = React.useState('ALL');
  const [datePreset, setDatePreset] = React.useState('THIS_MONTH');

  const fetchPayments = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await listPosPayments({
        page,
        limit: 20,
        search: search.trim() || undefined,
        paymentMethod,
        status,
        datePreset: datePreset !== 'ALL' ? datePreset : undefined,
      });
      setPayments(Array.isArray(res?.items) ? res.items : []);
      setTotalPages(Number(res?.totalPages || 1));
      if (res?.summary) setSummary(res.summary);
    } catch (err) {
      toast.error(crmError(err) || 'Failed to load POS payment transactions.');
    } finally {
      setLoading(false);
    }
  }, [page, search, paymentMethod, status, datePreset]);

  React.useEffect(() => {
    fetchPayments();
  }, [fetchPayments]);

  return (
    <div className="space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#163A2E]">Payment Transactions</h1>
          <p className="text-xs text-slate-500">
            All Cash, UPI, Card, Bank Transfer, and Razorpay payments recorded via POS
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={fetchPayments} className="h-9 text-xs">
            <RotateCw className="mr-1.5 size-3.5" />
            Refresh
          </Button>
          <Link
            href="/admin/pos/orders"
            className="inline-flex h-9 items-center rounded-lg bg-[#163A2E] px-3.5 text-xs font-semibold text-white hover:bg-[#204C3D]"
          >
            POS Orders
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] font-semibold text-slate-500">Transactions</p>
          <p className="mt-1 text-lg font-bold text-slate-900">{summary.count}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] font-semibold text-slate-500">Total Collected</p>
          <p className="mt-1 text-lg font-bold text-emerald-700">{formatInr(summary.totalCollected)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] font-semibold text-slate-500">Total Refunded</p>
          <p className="mt-1 text-lg font-bold text-rose-700">{formatInr(summary.totalRefunded)}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-slate-200 bg-white p-3.5 sm:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search receipt, ref, invoice, customer..."
            className="h-9 pl-9 text-xs"
          />
        </div>
        <select
          value={paymentMethod}
          onChange={(e) => {
            setPage(1);
            setPaymentMethod(e.target.value);
          }}
          className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium"
        >
          <option value="ALL">All Methods</option>
          <option value="CASH">Cash</option>
          <option value="UPI">UPI</option>
          <option value="CARD">Card</option>
          <option value="BANK_TRANSFER">Bank Transfer</option>
          <option value="RAZORPAY">Razorpay</option>
        </select>
        <select
          value={status}
          onChange={(e) => {
            setPage(1);
            setStatus(e.target.value);
          }}
          className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium"
        >
          <option value="ALL">All Statuses</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="PENDING_VERIFICATION">Pending</option>
          <option value="FAILED">Failed</option>
          <option value="REFUNDED">Refunded</option>
        </select>
        <select
          value={datePreset}
          onChange={(e) => {
            setPage(1);
            setDatePreset(e.target.value);
          }}
          className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium"
        >
          <option value="ALL">All Dates</option>
          <option value="TODAY">Today</option>
          <option value="YESTERDAY">Yesterday</option>
          <option value="THIS_WEEK">This Week</option>
          <option value="THIS_MONTH">This Month</option>
          <option value="PREVIOUS_MONTH">Previous Month</option>
        </select>
      </div>

      <div className="space-y-2.5 md:hidden">
        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white py-8 text-center text-xs text-slate-400">
            Loading payment transactions...
          </div>
        ) : payments.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white py-8 text-center text-xs text-slate-400">
            No POS payment transactions found.
          </div>
        ) : (
          payments.map((p) => {
            const inv = p.invoice;
            const custName = inv?.isWalkIn
              ? inv.walkInName || 'Walk-In Customer'
              : inv?.customer?.name || 'Customer';
            return (
              <div key={p.id} className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#163A2E]">{p.receiptNo || `TXN-${p.id}`}</span>
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                    {p.status}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700">{custName}</span>
                  <span className="font-bold text-emerald-700">{formatInr(p.amount)}</span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>{inv?.invoiceNo || '—'} • {p.paymentMethod}</span>
                  <span>{formatDateTime(p.paymentDate)}</span>
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs md:block">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Transaction / Receipt ID</th>
                <th className="px-4 py-2.5">Invoice Number</th>
                <th className="px-4 py-2.5">Customer</th>
                <th className="px-4 py-2.5">Payment Method</th>
                <th className="px-4 py-2.5 text-right">Amount</th>
                <th className="px-4 py-2.5">Transaction Reference</th>
                <th className="px-4 py-2.5">Payment Date</th>
                <th className="px-4 py-2.5">Payment Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400">
                    Loading payment transactions...
                  </td>
                </tr>
              ) : payments.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400">
                    No POS payment transactions found.
                  </td>
                </tr>
              ) : (
                payments.map((p) => {
                  const inv = p.invoice;
                  const custName = inv?.isWalkIn
                    ? inv.walkInName || 'Walk-In Customer'
                    : inv?.customer?.name || 'Customer';
                  return (
                    <tr key={p.id} className="hover:bg-emerald-50/30">
                      <td className="px-4 py-2.5 font-bold text-[#163A2E]">
                        {p.receiptNo || `TXN-${p.id}`}
                      </td>
                      <td className="px-4 py-2.5 font-semibold text-slate-800">
                        {inv?.invoiceNo || '—'}
                      </td>
                      <td className="px-4 py-2.5 text-slate-700">{custName}</td>
                      <td className="px-4 py-2.5 font-semibold">{p.paymentMethod}</td>
                      <td className="px-4 py-2.5 text-right font-bold text-emerald-700">
                        {formatInr(p.amount)}
                      </td>
                      <td className="px-4 py-2.5 text-slate-500">
                        {p.transactionRef || p.gatewayPaymentId || '—'}
                      </td>
                      <td className="px-4 py-2.5 text-slate-600">
                        {formatDateTime(p.paymentDate)}
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                          {p.status}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 px-4 py-2.5 text-xs text-slate-600">
          <span>Page {page} of {totalPages}</span>
          <div className="flex gap-1.5">
            <Button
              type="button"
              variant="outline"
              disabled={page <= 1}
              onClick={() => setPage((x) => Math.max(1, x - 1))}
              className="h-8 text-xs"
            >
              Previous
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={page >= totalPages}
              onClick={() => setPage((x) => x + 1)}
              className="h-8 text-xs"
            >
              Next
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
