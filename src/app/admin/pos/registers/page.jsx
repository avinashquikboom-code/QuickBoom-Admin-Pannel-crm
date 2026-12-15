'use client';

import * as React from 'react';
import Link from 'next/link';
import { BarChart3, Clock, CreditCard, RotateCw, ShoppingCart, Store } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { toast } from '@/hooks/use-toast';
import { crmError } from '@/modules/crm/crm-api';
import { getPosReports, listPosHoldBills } from '@/modules/pos/pos-api';

function formatInr(v) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(v || 0));
}

export default function PosAllRegistersPage() {
  const [report, setReport] = React.useState(null);
  const [holds, setHolds] = React.useState([]);
  const [loading, setLoading] = React.useState(true);

  const loadData = React.useCallback(async () => {
    setLoading(true);
    try {
      const [rep, heldList] = await Promise.all([
        getPosReports({ datePreset: 'TODAY' }),
        listPosHoldBills({ status: 'HELD' }).catch(() => []),
      ]);
      setReport(rep);
      setHolds(Array.isArray(heldList) ? heldList : []);
    } catch (err) {
      toast.error(crmError(err) || 'Failed to load registers.');
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  const kpis = report?.kpis || {};
  const stores = report?.storeWiseSales || [];

  return (
    <div className="space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#163A2E]">All Registers</h1>
          <p className="text-xs text-slate-500">
            Active POS registers, store counters, held bills, and daily drawer summary
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={loadData} className="h-9 text-xs">
            <RotateCw className="mr-1.5 size-3.5" />
            Refresh
          </Button>
          <Link
            href="/admin/pos/hold-bills"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Clock className="size-3.5 text-amber-600" />
            Hold Bills ({holds.length})
          </Link>
          <Link
            href="/admin/pos/payments"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <CreditCard className="size-3.5 text-emerald-600" />
            Payments
          </Link>
          <Link
            href="/admin/pos/reports"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <BarChart3 className="size-3.5 text-emerald-700" />
            POS Reports
          </Link>
          <Link
            href="/admin/pos"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A2E] px-3.5 text-xs font-semibold text-white hover:bg-[#204C3D]"
          >
            <ShoppingCart className="size-3.5" />
            Open Register
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] font-semibold text-slate-500">Today&apos;s Register Sales</p>
          <p className="mt-1 text-lg font-bold text-[#163A2E]">{formatInr(kpis.todaySales)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] font-semibold text-slate-500">Today&apos;s Bills</p>
          <p className="mt-1 text-lg font-bold text-slate-900">{kpis.todayInvoices || 0}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] font-semibold text-slate-500">Active Held Bills</p>
          <p className="mt-1 text-lg font-bold text-amber-700">{holds.length}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] font-semibold text-slate-500">Pending Collections</p>
          <p className="mt-1 text-lg font-bold text-rose-700">{formatInr(kpis.pendingCollections)}</p>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
        <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-700">
          <Store className="size-4 text-[#163A2E]" />
          <span>Store / Branch Registers</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Register / Store</th>
                <th className="px-4 py-2.5 text-right">Today&apos;s Invoices</th>
                <th className="px-4 py-2.5 text-right">Today&apos;s Sales</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400">
                    Loading registers...
                  </td>
                </tr>
              ) : stores.length === 0 ? (
                <tr>
                  <td className="px-4 py-3 font-semibold text-slate-800">QB Suite Store (Main Branch)</td>
                  <td className="px-4 py-3 text-right">0</td>
                  <td className="px-4 py-3 text-right font-bold">{formatInr(0)}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                      OPEN
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link href="/admin/pos" className="text-xs font-semibold text-[#163A2E] hover:underline">
                      Open Register
                    </Link>
                  </td>
                </tr>
              ) : (
                stores.map((s, idx) => (
                  <tr key={idx} className="hover:bg-emerald-50/30">
                    <td className="px-4 py-3 font-semibold text-slate-800">{s.storeName}</td>
                    <td className="px-4 py-3 text-right">{s.invoices}</td>
                    <td className="px-4 py-3 text-right font-bold text-[#163A2E]">{formatInr(s.sales)}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                        OPEN
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link href="/admin/pos" className="text-xs font-semibold text-[#163A2E] hover:underline">
                        Open Register
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
