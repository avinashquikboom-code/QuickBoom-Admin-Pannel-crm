'use client';

import * as React from 'react';
import { Headphones, Plus, RefreshCw } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { toast } from '@/hooks/use-toast';
import { createCallQueue, listCallQueues, telephonyError } from '@/modules/telephony/telephony-api';

export default function CallQueuesPage() {
  const [rows, setRows] = React.useState([]);
  const [name, setName] = React.useState('');
  const [departmentName, setDepartmentName] = React.useState('Sales');
  const [strategy, setStrategy] = React.useState('RING_ALL');

  const load = React.useCallback(async () => {
    try {
      const res = await listCallQueues();
      setRows(Array.isArray(res) ? res : []);
    } catch (err) {
      toast.error(telephonyError(err));
    }
  }, []);

  React.useEffect(() => { load(); }, [load]);

  const handleCreate = async () => {
    if (!name.trim()) return;
    try {
      await createCallQueue({ name: name.trim(), departmentName, strategy });
      toast.success('Call queue created.');
      setName('');
      load();
    } catch (err) {
      toast.error(telephonyError(err));
    }
  };

  return (
    <div className="space-y-5 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-xl bg-emerald-50 text-[#16A34A]"><Headphones className="size-5" /></div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Call Queues</h1>
            <p className="text-sm text-slate-500">Department queues (Sales, Support, Accounts, HR, Reception) with distribution strategies.</p>
          </div>
        </div>
        <Button type="button" onClick={load} className="h-10 rounded-xl bg-[#16A34A] text-white"><RefreshCw className="mr-1.5 size-4" /> Refresh</Button>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Queue Name (e.g. Sales)" className="h-10 max-w-xs rounded-xl" />
        <Input value={departmentName} onChange={(e) => setDepartmentName(e.target.value)} placeholder="Department" className="h-10 max-w-[180px] rounded-xl" />
        <select value={strategy} onChange={(e) => setStrategy(e.target.value)} className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm">
          <option value="RING_ALL">Ring All</option>
          <option value="ROUND_ROBIN">Round Robin</option>
          <option value="LEAST_RECENT">Least Recent</option>
          <option value="LONGEST_IDLE">Longest Idle</option>
        </select>
        <Button type="button" onClick={handleCreate} className="h-10 rounded-xl bg-[#16A34A] px-4 text-sm font-semibold text-white">
          <Plus className="mr-1 size-4" /> Create Queue
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {rows.map((q) => (
          <div key={q.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="font-bold text-slate-900">{q.name}</div>
            <div className="text-xs text-slate-500">Dept: {q.departmentName || '—'} · Strategy: {q.strategy}</div>
            <div className="mt-2 text-xs font-semibold text-[#16A34A]">{q.members?.length ?? 0} assigned agent(s)</div>
          </div>
        ))}
      </div>
    </div>
  );
}
