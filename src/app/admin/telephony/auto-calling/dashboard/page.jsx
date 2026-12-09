'use client';

import * as React from 'react';
import { PhoneCall, RefreshCw } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { getCampaignStats, listCallCampaigns, telephonyError } from '@/modules/telephony/telephony-api';
import { toast } from '@/hooks/use-toast';

export default function AutoCallingDashboardPage() {
  const [campaigns, setCampaigns] = React.useState([]);
  const [selectedId, setSelectedId] = React.useState('');
  const [stats, setStats] = React.useState(null);
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await listCallCampaigns();
      const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      setCampaigns(list);
      const targetId = selectedId || list[0]?.id;
      if (targetId) {
        setSelectedId(String(targetId));
        setStats(await getCampaignStats(targetId));
      } else {
        setStats(null);
      }
    } catch (err) {
      toast.error(telephonyError(err));
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  React.useEffect(() => { load(); }, [load]);

  const c = stats?.counts || {};
  const cards = [
    ['Total Contacts', c.totalContacts ?? 0],
    ['Eligible Contacts', c.eligibleContacts ?? 0],
    ['Pending Calls', c.pendingCalls ?? 0],
    ['Calls Queued', c.callsQueued ?? 0],
    ['Calls Dialing', c.callsDialing ?? 0],
    ['Ringing Calls', c.ringingCalls ?? 0],
    ['Answered Calls', c.answeredCalls ?? 0],
    ['Connected Calls', c.connectedCalls ?? 0],
    ['Completed Calls', c.completedCalls ?? 0],
    ['Busy Calls', c.busyCalls ?? 0],
    ['No Answer', c.noAnswer ?? 0],
    ['Failed Calls', c.failedCalls ?? 0],
    ['Opted Out', c.optedOut ?? 0],
    ['Callback Requests', c.callbackRequests ?? 0],
    ['Remaining Contacts', c.remainingContacts ?? 0],
  ];

  return (
    <div className="space-y-5 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-xl bg-emerald-50 text-[#16A34A]"><PhoneCall className="size-5" /></div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Automatic Calling Dashboard</h1>
            <p className="text-sm text-slate-500">Live campaign progress, answer rate, completion rate, and queue execution.</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <select value={selectedId} onChange={(e) => setSelectedId(e.target.value)} className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm">
            {campaigns.length === 0 ? <option value="">No Campaigns</option> : null}
            {campaigns.map((camp) => <option key={camp.id} value={camp.id}>{camp.name} ({camp.status})</option>)}
          </select>
          <Button type="button" onClick={load} disabled={loading} className="h-10 rounded-xl bg-[#16A34A] text-white">
            <RefreshCw className={`mr-1.5 size-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </Button>
        </div>
      </div>

      {stats ? (
        <div className="flex flex-wrap gap-4 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 text-sm font-semibold text-slate-800">
          <span>Answer Rate: <b className="text-[#16A34A]">{stats.rates?.answerRate ?? 0}%</b></span>
          <span>Completion Rate: <b className="text-[#16A34A]">{stats.rates?.completionRate ?? 0}%</b></span>
          <span>Execution Status: <b>{stats.campaign?.status}</b></span>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {cards.map(([label, val]) => (
          <div key={label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-xs font-semibold text-slate-500">{label}</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">{val}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
