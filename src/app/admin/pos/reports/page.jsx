'use client';

import * as React from 'react';
import { RotateCw } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { toast } from '@/hooks/use-toast';
import { crmError } from '@/modules/crm/crm-api';
import { getPosReports } from '@/modules/pos/pos-api';

function formatInr(v) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(v || 0));
}

export default function PosReportsPage() {
  const [datePreset, setDatePreset] = React.useState('THIS_MONTH');
  const [report, setReport] = React.useState(null);
  const [loading, setLoading] = React.useState(true);

  const fetchReport = React.useCallback(async () => {
    setLoading(true);
    try {
      const data = await getPosReports({ datePreset });
      setReport(data);
    } catch (err) {
      toast.error(crmError(err) || 'Failed to load POS reports.');
    } finally {
      setLoading(false);
    }
  }, [datePreset]);

  React.useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const kpis = report?.kpis || {};

  return (
    <div className="space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#163A2E]">POS Reports</h1>
          <p className="text-xs text-slate-500">
            Real-time POS sales, collections, top products, store & salesperson performance
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={datePreset}
            onChange={(e) => setDatePreset(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium"
          >
            <option value="TODAY">Today</option>
            <option value="YESTERDAY">Yesterday</option>
            <option value="THIS_WEEK">This Week</option>
            <option value="THIS_MONTH">This Month</option>
            <option value="PREVIOUS_MONTH">Previous Month</option>
          </select>
          <Button variant="outline" onClick={fetchReport} className="h-9 text-xs">
            <RotateCw className="mr-1.5 size-3.5" />
            Refresh
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] font-semibold text-slate-500">Today&apos;s Sales</p>
          <p className="mt-1 text-base font-bold text-[#163A2E]">{formatInr(kpis.todaySales)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] font-semibold text-slate-500">Monthly Sales</p>
          <p className="mt-1 text-base font-bold text-[#163A2E]">{formatInr(kpis.monthlySales)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] font-semibold text-slate-500">Total Invoices</p>
          <p className="mt-1 text-base font-bold text-slate-900">{kpis.totalInvoices || 0}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] font-semibold text-slate-500">Paid Sales</p>
          <p className="mt-1 text-base font-bold text-emerald-700">{formatInr(kpis.paidSales)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] font-semibold text-slate-500">Pending Collections</p>
          <p className="mt-1 text-base font-bold text-amber-700">{formatInr(kpis.pendingCollections)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] font-semibold text-slate-500">Avg Bill Value</p>
          <p className="mt-1 text-base font-bold text-slate-900">{formatInr(kpis.averageBillValue)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] font-semibold text-slate-500">Returns & Refunds</p>
          <p className="mt-1 text-base font-bold text-rose-700">
            {formatInr(kpis.returnsAmount)} ({kpis.returnsCount || 0})
          </p>
        </div>
      </div>

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-400">
          Loading POS analytics...
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Top Selling Products */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-700">
              Top Selling Products
            </div>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 text-[11px] text-slate-500">
                <tr>
                  <th className="px-4 py-2">Product</th>
                  <th className="px-4 py-2 text-right">Qty Sold</th>
                  <th className="px-4 py-2 text-right">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(report?.topProducts || []).length === 0 ? (
                  <tr>
                    <td colSpan={3} className="py-6 text-center text-slate-400">No sales yet.</td>
                  </tr>
                ) : (
                  report.topProducts.map((p, idx) => (
                    <tr key={idx}>
                      <td className="px-4 py-2 font-semibold">{p.name}</td>
                      <td className="px-4 py-2 text-right">{p.qty}</td>
                      <td className="px-4 py-2 text-right font-bold text-[#163A2E]">{formatInr(p.revenue)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Payment Method Breakdown */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-700">
              Payment Method Breakdown
            </div>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 text-[11px] text-slate-500">
                <tr>
                  <th className="px-4 py-2">Method</th>
                  <th className="px-4 py-2 text-right">Transactions</th>
                  <th className="px-4 py-2 text-right">Collected</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(report?.paymentMethodBreakdown || []).length === 0 ? (
                  <tr>
                    <td colSpan={3} className="py-6 text-center text-slate-400">No payments yet.</td>
                  </tr>
                ) : (
                  report.paymentMethodBreakdown.map((m, idx) => (
                    <tr key={idx}>
                      <td className="px-4 py-2 font-semibold">{m.method}</td>
                      <td className="px-4 py-2 text-right">{m.count}</td>
                      <td className="px-4 py-2 text-right font-bold text-emerald-700">{formatInr(m.amount)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Store-wise Sales */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-700">
              Store-wise Sales
            </div>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 text-[11px] text-slate-500">
                <tr>
                  <th className="px-4 py-2">Store</th>
                  <th className="px-4 py-2 text-right">Invoices</th>
                  <th className="px-4 py-2 text-right">Sales</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(report?.storeWiseSales || []).length === 0 ? (
                  <tr>
                    <td colSpan={3} className="py-6 text-center text-slate-400">No store data yet.</td>
                  </tr>
                ) : (
                  report.storeWiseSales.map((s, idx) => (
                    <tr key={idx}>
                      <td className="px-4 py-2 font-semibold">{s.storeName}</td>
                      <td className="px-4 py-2 text-right">{s.invoices}</td>
                      <td className="px-4 py-2 text-right font-bold text-[#163A2E]">{formatInr(s.sales)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Salesperson-wise Sales */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-700">
              Salesperson-wise Sales
            </div>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 text-[11px] text-slate-500">
                <tr>
                  <th className="px-4 py-2">Salesperson</th>
                  <th className="px-4 py-2 text-right">Invoices</th>
                  <th className="px-4 py-2 text-right">Sales</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(report?.salespersonWiseSales || []).length === 0 ? (
                  <tr>
                    <td colSpan={3} className="py-6 text-center text-slate-400">No salesperson data yet.</td>
                  </tr>
                ) : (
                  report.salespersonWiseSales.map((sp, idx) => (
                    <tr key={idx}>
                      <td className="px-4 py-2 font-semibold">{sp.salespersonName}</td>
                      <td className="px-4 py-2 text-right">{sp.invoices}</td>
                      <td className="px-4 py-2 text-right font-bold text-[#163A2E]">{formatInr(sp.sales)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
