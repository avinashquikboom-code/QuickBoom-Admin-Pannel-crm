'use client';

import * as React from 'react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  TrendingUp,
  IndianRupee,
  FileCheck,
  BarChart3,
  Activity,
} from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { AnimatedCounter } from './AnimatedCounter';

const formatINR = (val) => {
  const num = Number(val) || 0;
  if (num >= 10000000) return `₹${(num / 10000000).toFixed(2)}Cr`;
  if (num >= 100000) return `₹${(num / 100000).toFixed(1)}L`;
  if (num >= 1000) return `₹${(num / 1000).toFixed(0)}k`;
  return `₹${num.toLocaleString('en-IN')}`;
};

export function RevenueChartCard({
  summary,
  invoices = [],
  dateFrom,
  dateTo,
  loading,
}) {
  const [chartMode, setChartMode] = React.useState('area');

  const totalRevenue = Number(summary?.revenue?.totalRevenue ?? 0);
  const list = React.useMemo(
    () => (Array.isArray(invoices) ? invoices : []),
    [invoices],
  );

  const paidInvoicesFromList = React.useMemo(
    () =>
      list.filter((inv) => String(inv.status || '').toUpperCase() === 'PAID'),
    [list],
  );

  const summaryCount = Number(summary?.revenue?.invoicesCount ?? 0);
  const effectivePaidCount =
    summaryCount > 0 ? summaryCount : paidInvoicesFromList.length;
  const avgInvoiceValue =
    effectivePaidCount > 0 ? Math.round(totalRevenue / effectivePaidCount) : 0;

  const { chartData, hasRealSeries, peakDay } = React.useMemo(() => {
    const revenueMap = new Map();
    const countMap = new Map();

    const sourceList =
      paidInvoicesFromList.length > 0 ? paidInvoicesFromList : list;

    sourceList.forEach((inv) => {
      const dateStr = inv.paidAt || inv.issueDate || inv.createdAt;
      if (!dateStr) return;
      const parsed = new Date(dateStr);
      if (Number.isNaN(parsed.getTime())) return;
      const key = parsed.toISOString().slice(0, 10);
      revenueMap.set(
        key,
        (revenueMap.get(key) || 0) + Number(inv.totalAmount || 0),
      );
      countMap.set(key, (countMap.get(key) || 0) + 1);
    });

    if (revenueMap.size > 0) {
      // Fill continuous days between min and max (or dateFrom..dateTo) so spikes aren't flat
      const keys = [...revenueMap.keys()].sort();
      const start = dateFrom ? new Date(`${dateFrom}T00:00:00`) : new Date(`${keys[0]}T00:00:00`);
      const end = dateTo ? new Date(`${dateTo}T00:00:00`) : new Date(`${keys[keys.length - 1]}T00:00:00`);

      const points = [];
      if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && start <= end) {
        const diffDays = Math.min(
          31,
          Math.max(1, Math.round((end - start) / 86400000) + 1),
        );
        const step = Math.max(1, Math.ceil(diffDays / 14));
        const cursor = new Date(start);
        while (cursor <= end && points.length < 31) {
          const k = cursor.toISOString().slice(0, 10);
          points.push({
            date: cursor.toLocaleDateString('en-IN', {
              month: 'short',
              day: 'numeric',
            }),
            revenue: revenueMap.get(k) || 0,
            invoices: countMap.get(k) || 0,
          });
          cursor.setDate(cursor.getDate() + step);
        }
      } else {
        keys.forEach((k) => {
          points.push({
            date: new Date(`${k}T00:00:00`).toLocaleDateString('en-IN', {
              month: 'short',
              day: 'numeric',
            }),
            revenue: revenueMap.get(k) || 0,
            invoices: countMap.get(k) || 0,
          });
        });
      }

      const best = points.reduce(
        (acc, cur) => (cur.revenue > acc.revenue ? cur : acc),
        points[0] || { date: '—', revenue: 0 },
      );

      return { chartData: points, hasRealSeries: true, peakDay: best };
    }

    // No dated invoice rows returned: show clean baseline with period total on latest date
    const now = dateTo ? new Date(`${dateTo}T00:00:00`) : new Date();
    const safeEnd = Number.isNaN(now.getTime()) ? new Date() : now;
    const points = Array.from({ length: 7 }).map((_, i) => {
      const d = new Date(safeEnd);
      d.setDate(d.getDate() - (6 - i) * 2);
      const isLast = i === 6;
      return {
        date: d.toLocaleDateString('en-IN', {
          month: 'short',
          day: 'numeric',
        }),
        revenue: isLast ? totalRevenue : 0,
        invoices: isLast ? effectivePaidCount : 0,
      };
    });

    return {
      chartData: points,
      hasRealSeries: totalRevenue > 0,
      peakDay: points[points.length - 1],
    };
  }, [paidInvoicesFromList, list, dateFrom, dateTo, totalRevenue, effectivePaidCount]);

  if (loading) {
    return (
      <div className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-xs h-[460px]">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 min-h-[56px]">
          <div className="space-y-1.5">
            <Skeleton className="h-5 w-40 rounded-md" />
            <Skeleton className="h-3.5 w-52 rounded-md" />
          </div>
          <Skeleton className="h-9 w-36 rounded-xl" />
        </div>
        <div className="mt-4 grid grid-cols-3 gap-3 pb-4">
          <Skeleton className="h-[78px] rounded-xl" />
          <Skeleton className="h-[78px] rounded-xl" />
          <Skeleton className="h-[78px] rounded-xl" />
        </div>
        <Skeleton className="h-[250px] w-full rounded-xl mt-2" />
      </div>
    );
  }

  return (
    <div className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-xs hover:border-emerald-500/30 transition-all duration-300 h-full">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-3.5">
        <div className="flex items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-xs">
            <TrendingUp className="size-4" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                Revenue Overview
              </h2>
              <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 border border-emerald-200/70">
                Live
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Realized cashflow &amp; invoice payments
              {dateFrom && dateTo
                ? ` • ${dateFrom} to ${dateTo}`
                : ' • Current billing cycle'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => setChartMode('area')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all ${
                chartMode === 'area'
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
              title="Trend Area View"
            >
              <Activity className="size-3" />
              Trend
            </button>
            <button
              type="button"
              onClick={() => setChartMode('bar')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all ${
                chartMode === 'bar'
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
              title="Bar View"
            >
              <BarChart3 className="size-3" />
              Bars
            </button>
          </div>

          <div className="flex items-center gap-1.5 rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-3 py-1.5">
            <span className="text-[11px] font-medium text-emerald-700">
              Total:
            </span>
            <span className="text-sm font-extrabold text-emerald-900">
              <AnimatedCounter value={totalRevenue} prefix="₹" />
            </span>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
        <div className="rounded-xl bg-gradient-to-br from-emerald-50/80 to-white border border-emerald-100 p-3 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-emerald-700">
              Total Invoiced
            </span>
            <span className="flex size-6 items-center justify-center rounded-lg bg-emerald-100/80 text-emerald-700">
              <IndianRupee className="size-3.5" />
            </span>
          </div>
          <p className="mt-1.5 text-lg font-extrabold text-slate-900 tracking-tight">
            ₹{totalRevenue.toLocaleString('en-IN')}
          </p>
        </div>

        <div className="rounded-xl bg-slate-50/70 border border-slate-200/70 p-3 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500">
              Paid Invoices
            </span>
            <span className="flex size-6 items-center justify-center rounded-lg bg-slate-200/70 text-slate-600">
              <FileCheck className="size-3.5" />
            </span>
          </div>
          <p className="mt-1.5 text-lg font-extrabold text-slate-900 tracking-tight">
            <AnimatedCounter value={effectivePaidCount} />
          </p>
        </div>

        <div className="rounded-xl bg-slate-50/70 border border-slate-200/70 p-3 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500">
              Avg Ticket Size
            </span>
            <span className="flex size-6 items-center justify-center rounded-lg bg-slate-200/70 text-slate-600">
              <TrendingUp className="size-3.5" />
            </span>
          </div>
          <p className="mt-1.5 text-lg font-extrabold text-slate-900 tracking-tight">
            {effectivePaidCount > 0
              ? `₹${avgInvoiceValue.toLocaleString('en-IN')}`
              : '—'}
          </p>
        </div>
      </div>

      {/* Chart Area */}
      <div className="mt-4 flex-1 h-[265px] w-full min-w-0 rounded-xl border border-slate-100 bg-slate-50/35 p-2.5 sm:p-3">
        {!hasRealSeries && totalRevenue === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <div className="flex size-10 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <TrendingUp className="size-5" />
            </div>
            <p className="mt-2 text-xs font-semibold text-slate-600">
              No revenue recorded in this period
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Paid invoices will automatically appear here.
            </p>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            {chartMode === 'bar' ? (
              <BarChart
                data={chartData}
                margin={{ top: 10, right: 10, left: -12, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="revenueBarGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10B981" stopOpacity={0.95} />
                    <stop offset="100%" stopColor="#059669" stopOpacity={0.75} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#E2E8F0"
                />
                <XAxis
                  dataKey="date"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  dy={6}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickFormatter={formatINR}
                />
                <Tooltip
                  cursor={{ fill: '#ECFDF5', opacity: 0.6 }}
                  content={({ active, payload, label }) => {
                    if (!active || !payload?.length) return null;
                    const row = payload[0]?.payload;
                    const value = Number(payload[0]?.value || 0);
                    return (
                      <div className="rounded-xl border border-emerald-100 bg-white/95 backdrop-blur-xs p-3 shadow-lg">
                        <p className="text-[11px] font-semibold text-slate-500">
                          {label}
                        </p>
                        <p className="mt-1 text-base font-extrabold text-emerald-700">
                          ₹{value.toLocaleString('en-IN')}
                        </p>
                        {row?.invoices > 0 && (
                          <p className="text-[10px] text-slate-400 mt-0.5">
                            {row.invoices} invoice{row.invoices > 1 ? 's' : ''}
                          </p>
                        )}
                      </div>
                    );
                  }}
                />
                <Bar
                  dataKey="revenue"
                  fill="url(#revenueBarGrad)"
                  radius={[8, 8, 2, 2]}
                  maxBarSize={36}
                  animationDuration={700}
                />
              </BarChart>
            ) : (
              <AreaChart
                data={chartData}
                margin={{ top: 10, right: 10, left: -12, bottom: 0 }}
              >
                <defs>
                  <linearGradient
                    id="revenueEmeraldGradient"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="0%" stopColor="#10B981" stopOpacity={0.32} />
                    <stop offset="65%" stopColor="#10B981" stopOpacity={0.08} />
                    <stop offset="100%" stopColor="#10B981" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#E2E8F0"
                />
                <XAxis
                  dataKey="date"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  dy={6}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickFormatter={formatINR}
                />
                <Tooltip
                  content={({ active, payload, label }) => {
                    if (!active || !payload?.length) return null;
                    const row = payload[0]?.payload;
                    const value = Number(payload[0]?.value || 0);
                    return (
                      <div className="rounded-xl border border-emerald-100 bg-white/95 backdrop-blur-xs p-3 shadow-lg">
                        <p className="text-[11px] font-semibold text-slate-500">
                          {label}
                        </p>
                        <p className="mt-1 text-base font-extrabold text-emerald-700">
                          ₹{value.toLocaleString('en-IN')}
                        </p>
                        {row?.invoices > 0 && (
                          <p className="text-[10px] text-slate-400 mt-0.5">
                            {row.invoices} invoice{row.invoices > 1 ? 's' : ''}
                          </p>
                        )}
                      </div>
                    );
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#059669"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#revenueEmeraldGradient)"
                  dot={{
                    r: 3.5,
                    fill: '#10B981',
                    stroke: '#FFFFFF',
                    strokeWidth: 2,
                  }}
                  activeDot={{
                    r: 6,
                    fill: '#059669',
                    stroke: '#FFFFFF',
                    strokeWidth: 2,
                  }}
                  isAnimationActive={true}
                  animationDuration={800}
                />
              </AreaChart>
            )}
          </ResponsiveContainer>
        )}
      </div>

      {peakDay && peakDay.revenue > 0 && (
        <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-500 px-1">
          <span>
            Peak day: <strong className="text-slate-700">{peakDay.date}</strong>
          </span>
          <span className="font-semibold text-emerald-700">
            ₹{Number(peakDay.revenue).toLocaleString('en-IN')}
          </span>
        </div>
      )}
    </div>
  );
}
