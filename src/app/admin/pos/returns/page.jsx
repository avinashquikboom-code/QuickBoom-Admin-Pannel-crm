'use client';

import * as React from 'react';
import { Plus, RotateCw, Search, Trash2 } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { toast } from '@/hooks/use-toast';
import { crmError } from '@/modules/crm/crm-api';
import {
  bulkDeletePosReturns,
  createPosReturn,
  deletePosReturn,
  listPosOrders,
  listPosReturns,
} from '@/modules/pos/pos-api';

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
  const [selectedIds, setSelectedIds] = React.useState([]);
  const [deleting, setDeleting] = React.useState(false);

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

  const allSelected =
    returns.length > 0 && returns.every((r) => selectedIds.includes(r.id));

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(returns.map((r) => r.id));
    }
  };

  const toggleSelectOne = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleSingleDelete = async (ret) => {
    if (!window.confirm(`Delete sales return ${ret.returnNo}?`)) return;
    setDeleting(true);
    try {
      await deletePosReturn(ret.id);
      toast.success(`Return ${ret.returnNo} deleted.`);
      setSelectedIds((prev) => prev.filter((x) => x !== ret.id));
      fetchData();
    } catch (err) {
      toast.error(crmError(err) || 'Failed to delete sales return.');
    } finally {
      setDeleting(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    if (!window.confirm(`Delete ${selectedIds.length} selected sales return(s)?`)) return;
    setDeleting(true);
    try {
      await bulkDeletePosReturns(selectedIds);
      toast.success(`${selectedIds.length} sales return(s) deleted.`);
      setSelectedIds([]);
      fetchData();
    } catch (err) {
      toast.error(crmError(err) || 'Failed to delete selected sales returns.');
    } finally {
      setDeleting(false);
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

      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs">
          <span className="font-semibold text-rose-900">
            {selectedIds.length} return(s) selected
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
            Loading sales returns...
          </div>
        ) : returns.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white py-8 text-center text-xs text-slate-400">
            No sales returns found.
          </div>
        ) : (
          returns.map((r) => (
            <div key={r.id} className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-2 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(r.id)}
                    onChange={() => toggleSelectOne(r.id)}
                  />
                  <div>
                    <div className="font-bold text-[#163A2E]">{r.returnNo}</div>
                    <div className="text-[11px] text-slate-500">{r.invoice?.invoiceNo || '—'}</div>
                  </div>
                </div>
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                  {r.refundStatus}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-700">
                  {r.invoice?.isWalkIn ? r.invoice.walkInName || 'Walk-In' : r.invoice?.customer?.name || 'Customer'}
                </span>
                <span className="font-bold text-rose-700">{formatInr(r.returnAmount)}</span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>{r.refundMethod} • {formatDateTime(r.createdAt)}</span>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => handleSingleDelete(r)}
                  className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs md:block">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
              <tr>
                <th className="w-9 px-3 py-2.5">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleSelectAll}
                    aria-label="Select all returns"
                  />
                </th>
                <th className="px-4 py-2.5">Return #</th>
                <th className="px-4 py-2.5">Invoice #</th>
                <th className="px-4 py-2.5">Customer</th>
                <th className="px-4 py-2.5 text-right">Return Amount</th>
                <th className="px-4 py-2.5">Refund Method</th>
                <th className="px-4 py-2.5">Refund Status</th>
                <th className="px-4 py-2.5">Reason</th>
                <th className="px-4 py-2.5">Processed By</th>
                <th className="px-4 py-2.5">Date</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={11} className="py-10 text-center text-slate-400">
                    Loading sales returns...
                  </td>
                </tr>
              ) : returns.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-10 text-center text-slate-400">
                    No sales returns found.
                  </td>
                </tr>
              ) : (
                returns.map((r) => (
                  <tr key={r.id} className="hover:bg-emerald-50/30">
                    <td className="w-9 px-3 py-2.5">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(r.id)}
                        onChange={() => toggleSelectOne(r.id)}
                        aria-label={`Select ${r.returnNo}`}
                      />
                    </td>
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
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        disabled={deleting}
                        onClick={() => handleSingleDelete(r)}
                        title="Delete Return"
                        className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </td>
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
