'use client';

import * as React from 'react';
import { PhoneCall, PhoneIncoming, PhoneOutgoing, RefreshCw, Search } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { toast } from '@/hooks/use-toast';
import { initiateOutboundCall, listTelephonyCalls, telephonyError } from './telephony-api';

export default function CallLogsView({ direction = '', title = 'Call Logs', allowClickToCall = false }) {
  const [rows, setRows] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState('');
  const [status, setStatus] = React.useState('');
  const [dialNumber, setDialNumber] = React.useState('');
  const [dialing, setDialing] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await listTelephonyCalls({
        direction: direction || undefined,
        status: status || undefined,
        search: search || undefined,
      });
      setRows(Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : []);
    } catch (err) {
      toast.error(telephonyError(err));
    } finally {
      setLoading(false);
    }
  }, [direction, status, search]);

  React.useEffect(() => { load(); }, [load]);

  const handleDial = async () => {
    if (!dialNumber.trim() || dialing) return;
    setDialing(true);
    try {
      await initiateOutboundCall({ toNumber: dialNumber.trim() });
      toast.success('Call initiated through Asterisk PBX.');
      setDialNumber('');
      load();
    } catch (err) {
      toast.error(telephonyError(err));
    } finally {
      setDialing(false);
    }
  };

  return (
    <div className="space-y-5 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-xl bg-emerald-50 text-[#16A34A]">
            {direction === 'INBOUND' ? <PhoneIncoming className="size-5" /> : <PhoneOutgoing className="size-5" />}
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">{title}</h1>
            <p className="text-sm text-slate-500">Live Asterisk PBX call records synced with CRM.</p>
          </div>
        </div>
        <Button type="button" onClick={load} disabled={loading} className="h-10 rounded-xl bg-[#16A34A] px-4 text-sm font-semibold text-white">
          <RefreshCw className={`mr-1.5 size-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </Button>
      </div>

      {allowClickToCall ? (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <Input value={dialNumber} onChange={(e) => setDialNumber(e.target.value)} placeholder="Enter 10-digit customer phone to place agent-assisted call..." className="h-10 max-w-sm rounded-xl" />
          <Button type="button" disabled={dialing || !dialNumber.trim()} onClick={handleDial} className="h-10 rounded-xl bg-[#16A34A] px-4 text-sm font-semibold text-white">
            <PhoneCall className="mr-1.5 size-4" /> {dialing ? 'Originating...' : 'Place Outbound Call'}
          </Button>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search phone, caller, or UUID..." className="h-10 rounded-xl pl-9" />
        </div>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm">
          <option value="">All Statuses</option>
          {['INITIATED', 'RINGING', 'ANSWERED', 'BRIDGED', 'COMPLETED', 'NO_ANSWER', 'BUSY', 'FAILED', 'CANCELLED'].map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="p-12 text-center text-sm text-slate-500">Loading calls...</div>
        ) : rows.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">No call records found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-emerald-50/60 text-xs font-bold uppercase tracking-wider text-slate-600">
                  <th className="px-4 py-3">Caller / Target</th>
                  <th className="px-4 py-3">Direction</th>
                  <th className="px-4 py-3">Queue / Dept</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Duration</th>
                  <th className="px-4 py-3">Started</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-emerald-50/30">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{r.callerName || r.fromNumber}</div>
                      <div className="text-xs text-slate-500">{r.fromNumber} → {r.toNumber}</div>
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold text-slate-700">{r.direction}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{r.queue?.name || r.departmentName || '—'}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-bold text-slate-700">{r.status}</span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{r.durationSeconds}s</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{new Date(r.startedAt).toLocaleString('en-IN')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
