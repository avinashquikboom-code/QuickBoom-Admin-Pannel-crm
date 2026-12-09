'use client';

import * as React from 'react';
import { Plus, RefreshCw, Users } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { toast } from '@/hooks/use-toast';
import { createExtension, listCallQueues, listExtensions, telephonyError } from '@/modules/telephony/telephony-api';

export default function ExtensionsPage() {
  const [rows, setRows] = React.useState([]);
  const [queues, setQueues] = React.useState([]);
  const [employeeId, setEmployeeId] = React.useState('');
  const [extensionNumber, setExtensionNumber] = React.useState('');
  const [departmentName, setDepartmentName] = React.useState('Sales');
  const [queueId, setQueueId] = React.useState('');
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const [exts, qs] = await Promise.all([listExtensions(), listCallQueues()]);
      setRows(Array.isArray(exts) ? exts : []);
      setQueues(Array.isArray(qs) ? qs : []);
    } catch (err) {
      toast.error(telephonyError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => { load(); }, [load]);

  const handleCreate = async () => {
    if (!employeeId || !extensionNumber.trim()) return;
    try {
      await createExtension({
        employeeId: Number(employeeId),
        extensionNumber: extensionNumber.trim(),
        departmentName,
        queueId: queueId ? Number(queueId) : null,
      });
      toast.success('Employee extension saved.');
      setEmployeeId('');
      setExtensionNumber('');
      load();
    } catch (err) {
      toast.error(telephonyError(err));
    }
  };

  return (
    <div className="space-y-5 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-xl bg-emerald-50 text-[#16A34A]"><Users className="size-5" /></div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Extensions &amp; Employees</h1>
            <p className="text-sm text-slate-500">Assign internal SIP/WebRTC extensions, queues, and calling permissions.</p>
          </div>
        </div>
        <Button type="button" onClick={load} disabled={loading} className="h-10 rounded-xl bg-[#16A34A] text-white"><RefreshCw className="mr-1.5 size-4" /> Refresh</Button>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <Input type="number" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} placeholder="Employee ID" className="h-10 max-w-[140px] rounded-xl" />
        <Input value={extensionNumber} onChange={(e) => setExtensionNumber(e.target.value)} placeholder="Extension (e.g. 1001)" className="h-10 max-w-[160px] rounded-xl" />
        <Input value={departmentName} onChange={(e) => setDepartmentName(e.target.value)} placeholder="Department" className="h-10 max-w-[160px] rounded-xl" />
        <select value={queueId} onChange={(e) => setQueueId(e.target.value)} className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm">
          <option value="">No Queue</option>
          {queues.map((q) => <option key={q.id} value={q.id}>{q.name}</option>)}
        </select>
        <Button type="button" onClick={handleCreate} className="h-10 rounded-xl bg-[#16A34A] px-4 text-sm font-semibold text-white">
          <Plus className="mr-1 size-4" /> Assign Extension
        </Button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-emerald-50/60 text-xs font-bold uppercase text-slate-600">
              <th className="px-4 py-3">Employee</th>
              <th className="px-4 py-3">Extension</th>
              <th className="px-4 py-3">SIP Endpoint</th>
              <th className="px-4 py-3">Department</th>
              <th className="px-4 py-3">Queue</th>
              <th className="px-4 py-3">Availability</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3 font-semibold text-slate-900">{r.employeeName}</td>
                <td className="px-4 py-3 font-mono text-xs">{r.extensionNumber}</td>
                <td className="px-4 py-3 font-mono text-xs text-slate-600">{r.sipEndpoint}</td>
                <td className="px-4 py-3 text-xs">{r.departmentName || '—'}</td>
                <td className="px-4 py-3 text-xs">{r.queue?.name || '—'}</td>
                <td className="px-4 py-3 text-xs font-bold">{r.availability}</td>
              </tr>
            ))}
            {rows.length === 0 ? <tr><td colSpan={6} className="p-10 text-center text-slate-400">No extensions configured yet.</td></tr> : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
