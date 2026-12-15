'use client';

import * as React from 'react';
import { Plus, RotateCw, Search } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { toast } from '@/hooks/use-toast';
import { crmError } from '@/modules/crm/crm-api';
import { createPosReturn, listPosOrders, listPosReturns } from '@/modules/pos/pos-api';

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

export default function PosReturnsPage() {
  const [returns, setReturns] = React.useState([]);
  const [orders, setOrders] = React.useState([]);
  const [search, setSearch] = React.useState('');
  const [loading, setLoading] = React.useState(true);

  const [modalOpen, setModalOpen] = React.useState(false);
  const [invoiceId, setInvoiceId] = React.useState('');
  const [returnAmount, setReturnAmount] = React.useState('');
  const [refundMethod, setRefundMethod] = React.useState('CASH');
  const [reason, setReason] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  const fetchData = React.useCallback(async () => {
    setLoading(true);
    try {
      const [retList, ordRes] = await Promise.all([
        listPosReturns({ search: search.trim() || undefined }),
        listPosOrders({ limit: 50 }).catch(() => ({ items: [] })),
      ]);
      setReturns(Array.isArray(retList) ? retList : []);
      setOrders(Array.isArray(ordRes?.items) ? ordRes.items : []);
    } catch (err) {
      toast.error(crmError(err) || 'Failed to load sales returns.');
    } finally {
      setLoading(false);
    }
  }, [search]);

  React.useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await createPosReturn({
        invoiceId: Number(invoiceId),
        returnAmount: Number(returnAmount),
        refundMethod,
        reason,
        items: [],
      });
      toast.success('Sales return recorded successfully.');
      setModalOpen(false);
      setInvoiceId('');
      setReturnAmount('');
      setReason('');
      fetchData();
    } catch (err) {
      toast.error(crmError(err) || 'Failed to create sales return.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#163A2E]">Sales Returns</h1>
          <p className="text-xs text-slate-500">
            Track POS returns, refunds, and inventory restocking
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={fetchData} className="h-9 text-xs">
            <RotateCw className="mr-1.5 size-3.5" />
            Refresh
          </Button>
          <Button
            onClick={() => setModalOpen(true)}
            className="h-9 bg-[#163A2E] text-xs text-white hover:bg-[#204C3D]"
          >
            <Plus className="mr-1.5 size-3.5" />
            New Return
          </Button>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-3.5">
        <div className="relative max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search return #, invoice #, reason..."
            className="h-9 pl-9 text-xs"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Return #</th>
                <th className="px-4 py-2.5">Invoice #</th>
                <th className="px-4 py-2.5">Customer</th>
                <th className="px-4 py-2.5 text-right">Return Amount</th>
                <th className="px-4 py-2.5">Refund Method</th>
                <th className="px-4 py-2.5">Refund Status</th>
                <th className="px-4 py-2.5">Reason</th>
                <th className="px-4 py-2.5">Processed By</th>
                <th className="px-4 py-2.5">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-400">
                    Loading sales returns...
                  </td>
                </tr>
              ) : returns.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-400">
                    No sales returns found.
                  </td>
                </tr>
              ) : (
                returns.map((r) => (
                  <tr key={r.id} className="hover:bg-emerald-50/30">
                    <td className="px-4 py-2.5 font-bold text-[#163A2E]">{r.returnNo}</td>
                    <td className="px-4 py-2.5 font-semibold">{r.invoice?.invoiceNo || '—'}</td>
                    <td className="px-4 py-2.5">
                      {r.invoice?.isWalkIn
                        ? r.invoice.walkInName || 'Walk-In Customer'
                        : r.invoice?.customer?.name || 'Customer'}
                    </td>
                    <td className="px-4 py-2.5 text-right font-bold text-rose-700">
                      {formatInr(r.returnAmount)}
                    </td>
                    <td className="px-4 py-2.5 font-semibold">{r.refundMethod}</td>
                    <td className="px-4 py-2.5">
                      <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                        {r.refundStatus}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">{r.reason || '—'}</td>
                    <td className="px-4 py-2.5 text-slate-600">{r.processedByName || 'Admin'}</td>
                    <td className="px-4 py-2.5 text-slate-600">{formatDateTime(r.createdAt)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl space-y-3"
          >
            <h3 className="text-sm font-bold text-[#163A2E]">Initiate POS Sales Return</h3>
            <div>
              <label className="block text-xs font-semibold text-slate-600">Select Invoice</label>
              <select
                required
                value={invoiceId}
                onChange={(e) => {
                  const id = e.target.value;
                  setInvoiceId(id);
                  const found = orders.find((o) => String(o.id) === id);
                  if (found) setReturnAmount(String(found.totalAmount));
                }}
                className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-2.5 text-xs"
              >
                <option value="">-- Choose POS Invoice --</option>
                {orders.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.invoiceNo} — {formatInr(o.totalAmount)} ({o.isWalkIn ? o.walkInName || 'Walk-in' : o.customer?.name})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">Return Amount (₹)</label>
              <Input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={returnAmount}
                onChange={(e) => setReturnAmount(e.target.value)}
                className="mt-1 h-9 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">Refund Method</label>
              <select
                value={refundMethod}
                onChange={(e) => setRefundMethod(e.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-2.5 text-xs"
              >
                <option value="CASH">Cash</option>
                <option value="UPI">UPI</option>
                <option value="CARD">Card</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">Reason</label>
              <Input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Reason for return"
                className="mt-1 h-9 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)} className="h-9 text-xs">
                Cancel
              </Button>
              <Button type="submit" disabled={saving} className="h-9 bg-rose-600 text-xs text-white hover:bg-rose-700">
                {saving ? 'Processing...' : 'Submit Return'}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
