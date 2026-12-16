'use client';

import React, { useCallback, useEffect, useState } from 'react';
import api from '../../../lib/api';
import { toast } from '@/hooks/use-toast';

const OPTIONS = [
  { value: 'FULL_PAYMENT', label: 'Only after full payment' },
  { value: 'PARTIAL_PAYMENT', label: 'After partial payment' },
];
const errMsg = (e) => e?.response?.data?.message || e?.message || 'Request failed';
const sel = 'rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-900';

/** Global + per-plan partial-payment policy: when a part-paid plan may activate / start its calendar. */
export default function PartialPaymentPolicyCard() {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api.get('/admin/settings/customer-calendar-automation');
      setData(res?.data ?? res);
    } catch (e) {
      toast({ title: 'Could not load payment policy', description: errMsg(e), variant: 'destructive' });
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const save = async (fn, okTitle) => {
    setBusy(true);
    try {
      await fn();
      toast({ title: okTitle });
      await load();
    } catch (e) {
      toast({ title: 'Not saved', description: errMsg(e), variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  if (!data) return null;
  const g = data.global || {};
  const setGlobal = (patch) => save(() => api.put('/admin/settings/customer-calendar-automation', patch), 'Payment policy saved');
  const setPlan = (planId, patch) => save(() => api.put(`/admin/settings/customer-calendar-automation/plans/${planId}`, patch), 'Plan override saved');

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
      <h4 className="text-sm font-bold text-slate-900">Partial payment policy</h4>
      <p className="mb-3 text-[11px] text-slate-500">
        Controls when a partly paid plan activates and when its content calendar starts. A payment is only counted once it is confirmed; recording a payment alone never activates a plan.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-[11px] font-semibold text-slate-600">
          Activate plan
          <select disabled={busy} className={`${sel} mt-1 block w-full`} value={g.partialPaymentActivationPolicy || 'FULL_PAYMENT'} onChange={(e) => setGlobal({ partialPaymentActivationPolicy: e.target.value })}>
            {OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </label>
        <label className="text-[11px] font-semibold text-slate-600">
          Start calendar scheduling
          <select disabled={busy} className={`${sel} mt-1 block w-full`} value={g.partialPaymentCalendarPolicy || 'FULL_PAYMENT'} onChange={(e) => setGlobal({ partialPaymentCalendarPolicy: e.target.value })}>
            {OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </label>
      </div>
      <p className="mt-2 text-[11px] text-slate-500">The calendar needs an active plan, so &ldquo;calendar after partial payment&rdquo; only applies together with &ldquo;activate after partial payment&rdquo;.</p>

      <details className="mt-3">
        <summary className="cursor-pointer text-xs font-semibold text-slate-700">Per-plan overrides</summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-[11px]">
            <thead className="text-left text-slate-500"><tr><th className="py-1 pr-2">Plan</th><th className="pr-2">Activate</th><th className="pr-2">Calendar</th><th>Effective</th></tr></thead>
            <tbody>
              {(data.plans || []).map((p) => (
                <tr key={p.id} className="border-t border-slate-100">
                  <td className="py-1 pr-2 font-semibold text-slate-900">{p.name}</td>
                  {['partialPaymentActivationPolicy', 'partialPaymentCalendarPolicy'].map((k) => (
                    <td key={k} className="pr-2">
                      <select disabled={busy} className={sel} value={p[k] || ''} onChange={(e) => setPlan(p.id, { [k]: e.target.value || null })}>
                        <option value="">Inherit global</option>
                        {OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                      </select>
                    </td>
                  ))}
                  <td className="text-slate-600">activate: {p.effectivePartialActivation === 'PARTIAL_PAYMENT' ? 'partial' : 'full'} · calendar: {p.effectivePartialCalendar === 'PARTIAL_PAYMENT' ? 'partial' : 'full'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
