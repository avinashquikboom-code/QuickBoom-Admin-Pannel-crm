'use client';

import * as React from 'react';
import { Activity, PhoneCall, RefreshCw } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { getAsteriskHealth, getTelephonyDashboard, telephonyError } from '@/modules/telephony/telephony-api';
import { toast } from '@/hooks/use-toast';

export default function TelephonyDashboardPage() {
  const [data, setData] = React.useState(null);
  const [health, setHealth] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [direction, setDirection] = React.useState('');

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const [dash, ari] = await Promise.all([
        getTelephonyDashboard({ direction: direction || undefined }),
        getAsteriskHealth().catch(() => ({ reachable: false, error: 'Not checked' })),
      ]);
      setData(dash);
      setHealth(ari);
    } catch (err) {
      toast.error(telephonyError(err));
    } finally {
      setLoading(false);
    }
  }, [direction]);

  React.useEffect(() => { load(); }, [load]);

  const s = data?.stats || {};
  const kpis = [
    ['Total Incoming Calls', s.totalIncoming ?? 0],
    ['Total Outgoing Calls', s.totalOutgoing ?? 0],
    ['Answered Calls', s.answered ?? 0],
    ['Missed Calls', s.missed ?? 0],
    ['Abandoned Calls', s.abandoned ?? 0],
    ['Active Calls', s.activeCalls ?? 0],
    ['Avg Call Duration', `${s.avgDurationSeconds ?? 0}s`],
    ['Available Employees', s.availableEmployees ?? 0],
    ['Avg Queue Wait', `${s.avgWaitSeconds ?? 0}s`],
  ];

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-xl bg-emerald-50 text-[#16A34A]">
            <PhoneCall className="size-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Telephony &amp; IVR Dashboard</h1>
            <p className="text-sm text-slate-500">Self-hosted Asterisk PBX incoming &amp; outgoing call operations.</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${health?.reachable ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-amber-200 bg-amber-50 text-amber-800'}`}>
            <Activity className="size-3.5" />
            {health?.reachable ? `Asterisk Connected (${health.version})` : 'Asterisk ARI Not Connected'}
          </span>
          <select value={direction} onChange={(e) => setDirection(e.target.value)} className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold">
            <option value="">All Directions</option>
            <option value="INBOUND">Incoming</option>
            <option value="OUTBOUND_AGENT">Outgoing (Agent)</option>
            <option value="OUTBOUND_CAMPAIGN">Outgoing (IVR Campaign)</option>
          </select>
          <Button type="button" onClick={load} disabled={loading} className="h-10 rounded-xl bg-[#16A34A] px-4 text-sm font-semibold text-white">
            <RefreshCw className={`mr-1.5 size-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
        {kpis.map(([label, val]) => (
          <div key={label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-xs font-semibold text-slate-500">{label}</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">{val}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
