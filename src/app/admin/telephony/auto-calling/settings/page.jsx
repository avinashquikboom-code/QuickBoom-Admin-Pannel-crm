'use client';

import * as React from 'react';
import { Plus, ShieldBan } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { addSuppression, listSuppressions, telephonyError } from '@/modules/telephony/telephony-api';
import { toast } from '@/hooks/use-toast';

export default function CampaignSettingsAndDncPage() {
  const [rows, setRows] = React.useState([]);
  const [phone, setPhone] = React.useState('');

  const load = React.useCallback(async () => {
    try {
      const res = await listSuppressions();
      setRows(Array.isArray(res) ? res : []);
    } catch (err) {
      toast.error(telephonyError(err));
    }
  }, []);

  React.useEffect(() => { load(); }, [load]);

  const handleAdd = async () => {
    if (!phone.trim()) return;
    try {
      await addSuppression({ phone: phone.trim(), reason: 'MANUAL' });
      toast.success('Number added to DNC / Suppression list.');
      setPhone('');
      load();
    } catch (err) {
      toast.error(telephonyError(err));
    }
  };

  return (
    <div className="space-y-5 p-4 md:p-6">
      <div className="flex items-center gap-3 rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
        <div className="flex size-11 items-center justify-center rounded-xl bg-emerald-50 text-[#16A34A]"><ShieldBan className="size-5" /></div>
        <div>
          <h1 className="text-xl font-bold text-slate-900">Campaign Settings &amp; DNC Suppression List</h1>
          <p className="text-sm text-slate-500">Opted-out and DNC-suppressed numbers are never dialed by any automatic campaign.</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="10-digit phone to suppress" className="h-10 max-w-xs rounded-xl" />
        <Button type="button" onClick={handleAdd} className="h-10 rounded-xl bg-rose-600 text-white">
          <Plus className="mr-1 size-4" /> Add to DNC List
        </Button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-emerald-50/60 text-xs font-bold uppercase text-slate-600">
              <th className="px-4 py-3">Phone</th>
              <th className="px-4 py-3">Reason</th>
              <th className="px-4 py-3">Added At</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3 font-mono text-xs">{r.phone}</td>
                <td className="px-4 py-3 text-xs font-semibold">{r.reason}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{new Date(r.createdAt).toLocaleString('en-IN')}</td>
              </tr>
            ))}
            {rows.length === 0 ? <tr><td colSpan={3} className="p-10 text-center text-slate-400">No suppressed numbers yet.</td></tr> : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
