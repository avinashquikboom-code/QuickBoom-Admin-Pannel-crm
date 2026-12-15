'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, Play, RotateCw, Trash2, X } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { toast } from '@/hooks/use-toast';
import { crmError } from '@/modules/crm/crm-api';
import { cancelPosHoldBill, listPosHoldBills } from '@/modules/pos/pos-api';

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

export default function PosHoldBillsPage() {
  const router = useRouter();
  const [bills, setBills] = React.useState([]);
  const [statusFilter, setStatusFilter] = React.useState('HELD');
  const [loading, setLoading] = React.useState(true);
  const [detailBill, setDetailBill] = React.useState(null);

  const fetchBills = React.useCallback(async () => {
    setLoading(true);
    try {
      const data = await listPosHoldBills({ status: statusFilter });
      setBills(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error(crmError(err) || 'Failed to load held bills.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  React.useEffect(() => {
    fetchBills();
  }, [fetchBills]);

  const handleCancel = async (id) => {
    try {
      await cancelPosHoldBill(id);
      toast.success('Held bill cancelled.');
      fetchBills();
    } catch (err) {
      toast.error(crmError(err) || 'Failed to cancel held bill.');
    }
  };

  return (
    <div className="space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#163A2E]">Hold Bills</h1>
          <p className="text-xs text-slate-500">
            Saved POS carts on hold. Resume a bill to restore its items into the POS terminal.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium"
          >
            <option value="HELD">Held</option>
            <option value="RESUMED">Resumed</option>
            <option value="CONVERTED">Converted to Invoice</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="ALL">All</option>
          </select>
          <Button variant="outline" onClick={fetchBills} className="h-9 text-xs">
            <RotateCw className="mr-1.5 size-3.5" />
            Refresh
          </Button>
          <Link
            href="/admin/pos"
            className="inline-flex h-9 items-center rounded-lg bg-[#163A2E] px-3.5 text-xs font-semibold text-white hover:bg-[#204C3D]"
          >
            POS Terminal
          </Link>
        </div>
      </div>

      <div className="space-y-2.5 md:hidden">
        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white py-8 text-center text-xs text-slate-400">
            Loading held bills...
          </div>
        ) : bills.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white py-8 text-center text-xs text-slate-400">
            No held bills found.
          </div>
        ) : (
          bills.map((b) => (
            <div key={b.id} className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#163A2E]">{b.holdNo}</span>
                <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                  {b.status}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-700">
                  {b.customerSnapshot?.name || 'Walk-In Customer'}
                </span>
                <span className="font-bold text-slate-900">{formatInr(b.estimatedTotal)}</span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>{formatDateTime(b.createdAt)}</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setDetailBill(b)}
                    className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
                  >
                    <Eye className="size-3.5" />
                  </button>
                  {(b.status === 'HELD' || b.status === 'RESUMED') && (
                    <>
                      <Button
                        type="button"
                        onClick={() => router.push(`/admin/pos?resumeHoldId=${b.id}`)}
                        className="h-7 bg-[#16A34A] px-2.5 text-[11px] font-semibold text-white"
                      >
                        <Play className="mr-1 size-3" />
                        Resume
                      </Button>
                      <button
                        type="button"
                        onClick={() => handleCancel(b.id)}
                        className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </>
                  )}
                </div>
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
                <th className="px-4 py-2.5">Hold Bill #</th>
                <th className="px-4 py-2.5">Customer</th>
                <th className="px-4 py-2.5">Store</th>
                <th className="px-4 py-2.5">Salesperson</th>
                <th className="px-4 py-2.5 text-center">Items</th>
                <th className="px-4 py-2.5 text-right">Estimated Total</th>
                <th className="px-4 py-2.5">Created Date</th>
                <th className="px-4 py-2.5">Last Updated</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={10} className="py-10 text-center text-slate-400">
                    Loading held bills...
                  </td>
                </tr>
              ) : bills.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-10 text-center text-slate-400">
                    No held bills found.
                  </td>
                </tr>
              ) : (
                bills.map((b) => {
                  const items = Array.isArray(b.items) ? b.items : [];
                  return (
                    <tr key={b.id} className="hover:bg-emerald-50/30">
                      <td className="px-4 py-2.5 font-bold text-[#163A2E]">{b.holdNo}</td>
                      <td className="px-4 py-2.5 font-semibold text-slate-800">
                        {b.customerSnapshot?.name || 'Walk-In Customer'}
                      </td>
                      <td className="px-4 py-2.5 text-slate-600">{b.storeName || 'QB Suite Store'}</td>
                      <td className="px-4 py-2.5 text-slate-600">{b.salespersonName || 'Admin'}</td>
                      <td className="px-4 py-2.5 text-center font-semibold">{items.length}</td>
                      <td className="px-4 py-2.5 text-right font-bold text-slate-900">
                        {formatInr(b.estimatedTotal)}
                      </td>
                      <td className="px-4 py-2.5 text-slate-600">{formatDateTime(b.createdAt)}</td>
                      <td className="px-4 py-2.5 text-slate-600">{formatDateTime(b.updatedAt)}</td>
                      <td className="px-4 py-2.5">
                        <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                          {b.status}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDetailBill(b)}
                            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
                            title="View Details"
                          >
                            <Eye className="size-3.5" />
                          </button>
                          {(b.status === 'HELD' || b.status === 'RESUMED') && (
                            <>
                              <Button
                                type="button"
                                onClick={() => router.push(`/admin/pos?resumeHoldId=${b.id}`)}
                                className="h-7 bg-[#16A34A] px-2.5 text-[11px] font-semibold text-white hover:bg-[#15803D]"
                              >
                                <Play className="mr-1 size-3" />
                                Resume
                              </Button>
                              <button
                                type="button"
                                onClick={() => handleCancel(b.id)}
                                className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                                title="Cancel Hold"
                              >
                                <Trash2 className="size-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {detailBill && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="text-sm font-bold text-[#163A2E]">{detailBill.holdNo}</h3>
              <button type="button" onClick={() => setDetailBill(null)}>
                <X className="size-4 text-slate-500" />
              </button>
            </div>
            <div>
              Customer: <strong>{detailBill.customerSnapshot?.name || 'Walk-In Customer'}</strong>
            </div>
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {(Array.isArray(detailBill.items) ? detailBill.items : []).map((it, idx) => (
                <div key={idx} className="flex justify-between px-3 py-2">
                  <span>{it.name} × {it.qty}</span>
                  <span className="font-semibold">{formatInr(Number(it.qty || 1) * Number(it.price || 0))}</span>
                </div>
              ))}
            </div>
            <div className="flex justify-between font-bold text-sm pt-1">
              <span>Estimated Total</span>
              <span>{formatInr(detailBill.estimatedTotal)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
