'use client';

import * as React from 'react';
import { CheckCircle2, PhoneIncoming, RefreshCw } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { completeCallback, listCallbacks, telephonyError } from '@/modules/telephony/telephony-api';
import { toast } from '@/hooks/use-toast';

export default function ScheduledAndCallbacksPage() {
  const [rows, setRows] = React.useState([]);
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await listCallbacks();
      setRows(Array.isArray(res) ? res : []);
    } catch (err) {
      toast.error(telephonyError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-5 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-xl bg-emerald-50 text-[#16A34A]"><PhoneIncoming className="size-5" /></div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Scheduled Calls &amp; Callback Requests</h1>
            <p className="text-sm text-slate-500">Customer callback requests captured from IVR DTMF options and scheduled retries.</p>
          </div>
        </div>
        <Button type="button" onClick={load} disabled={loading} className="h-10 rounded-xl bg-[#16A34A] text-white"><RefreshCw className="mr-1.5 size-4" /> Refresh</Button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-emerald-50/60 text-xs font-bold uppercase text-slate-600">
              <th className="px-4 py-3">Contact</th>
              <th className="px-4 py-3">Phone</th>
              <th className="px-4 py-3">Department</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3 font-semibold">{r.contactName || 'Customer'}</td>
                <td className="px-4 py-3 font-mono text-xs">{r.phone}</td>
                <td className="px-4 py-3 text-xs">{r.departmentName || 'Sales'}</td>
                <td className="px-4 py-3 text-xs font-bold">{r.status}</td>
                <td className="px-4 py-3 text-right">
                  {r.status !== 'COMPLETED' ? (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => completeCallback(r.id, { outcome: 'Called back' }).then(() => { toast.success('Callback completed'); load(); })}
                      className="h-8 rounded-lg text-xs"
                    >
                      <CheckCircle2 className="mr-1 size-3.5 text-[#16A34A]" /> Mark Completed
                    </Button>
                  ) : <span className="text-xs text-slate-400">Completed</span>}
                </td>
              </tr>
            ))}
            {rows.length === 0 ? <tr><td colSpan={5} className="p-10 text-center text-slate-400">No callback requests yet.</td></tr> : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
