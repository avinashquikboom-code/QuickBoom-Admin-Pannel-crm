'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarClock, CalendarDays, Loader2, Pencil, RefreshCw, Trash2, X } from 'lucide-react';
import api from '../../../lib/api';
import { toast } from '@/hooks/use-toast';

// All dates are stored/compared as UTC calendar days so the same day shows for every admin timezone.
const fmtDate = (v) => {
  if (!v) return '—';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
};
const toInput = (v) => {
  if (!v) return '';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
};
const errMsg = (e) => e?.response?.data?.message || e?.message || 'Request failed';
const SOURCE = { POS: 'POS', PROPOSAL: 'Proposal', CUSTOMER_APP: 'Customer App', CUSTOM: 'Custom Plan' };
const MIN_REASON = 5;

function Field({ label, children }) {
  return (
    <label className="block text-[11px] font-semibold text-slate-600">
      {label}
      <div className="mt-1">{children}</div>
    </label>
  );
}
const inputCls = 'w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none';

function ConfirmBox({ rows, note, busy, onCancel, onConfirm, confirmLabel }) {
  return (
    <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs">
      <div className="mb-2 font-bold text-amber-900">Confirm change</div>
      <table className="w-full">
        <tbody>
          {rows.map((r) => (
            <tr key={r.label}>
              <td className="py-0.5 text-slate-600">{r.label}</td>
              <td className="py-0.5 text-slate-500 line-through">{r.from}</td>
              <td className="py-0.5 px-2 text-slate-400">→</td>
              <td className="py-0.5 font-semibold text-slate-900">{r.to}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {note ? <p className="mt-2 text-[11px] text-amber-800">{note}</p> : null}
      <div className="mt-3 flex gap-2">
        <button type="button" disabled={busy} onClick={onConfirm} className="rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white disabled:opacity-60">
          {busy ? 'Saving…' : confirmLabel}
        </button>
        <button type="button" disabled={busy} onClick={onCancel} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700">
          Back
        </button>
      </div>
    </div>
  );
}

function EditDatesDialog({ customerId, sub, onClose, onChanged }) {
  // --- Section A: subscription period (independent of the calendar) ---
  const [start, setStart] = useState(toInput(sub.startDate));
  const [end, setEnd] = useState(toInput(sub.endDate));
  const [recalc, setRecalc] = useState(false);
  const [planReason, setPlanReason] = useState('');
  const [planConfirm, setPlanConfirm] = useState(false);

  // --- Section B: calendar schedule ---
  const [cal, setCal] = useState(null);
  const [calStart, setCalStart] = useState(toInput(sub.calendarScheduledStartDate));
  const [calReason, setCalReason] = useState('');
  const [calConfirm, setCalConfirm] = useState(null); // null | 'date' | 'now'
  const [busy, setBusy] = useState(false);

  // --- Section 0: business purchase date (never touches payments/invoices) ---
  const [purchase, setPurchase] = useState(toInput(sub.purchaseDate));
  const [purchaseReason, setPurchaseReason] = useState('');
  const [purchaseConfirm, setPurchaseConfirm] = useState(false);
  const [purchaseHistory, setPurchaseHistory] = useState([]);
  const loadPurchaseHistory = useCallback(async () => {
    try {
      const res = await api.get(`/admin/customers/${customerId}/subscriptions/${sub.id}/purchase-date/history`);
      const payload = res?.data ?? res;
      setPurchaseHistory(Array.isArray(payload) ? payload : payload?.data || []);
    } catch {
      setPurchaseHistory([]);
    }
  }, [customerId, sub.id]);
  useEffect(() => { loadPurchaseHistory(); }, [loadPurchaseHistory]);
  const purchaseChanged = Boolean(purchase) && purchase !== toInput(sub.purchaseDate);

  const savePurchase = async () => {
    setBusy(true);
    try {
      const res = await api.patch(`/admin/customers/${customerId}/subscriptions/${sub.id}/purchase-date`, {
        purchaseDate: purchase,
        ...(purchaseReason.trim() ? { reason: purchaseReason.trim() } : {}),
      });
      const r = res?.data ?? res;
      toast({ title: 'Purchase date updated', description: r?.message || 'Saved.' });
      setPurchaseConfirm(false);
      setPurchaseReason('');
      await loadPurchaseHistory();
      onChanged();
    } catch (e) {
      toast({ title: 'Could not update purchase date', description: errMsg(e), variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  const loadCal = useCallback(async () => {
    try {
      const res = await api.get(`/admin/customers/${customerId}/subscriptions/${sub.id}/calendar`);
      setCal(res?.data || res);
    } catch {
      setCal(null);
    }
  }, [customerId, sub.id]);
  useEffect(() => { loadCal(); }, [loadCal]);

  const suggestedEnd = useMemo(() => {
    if (!start) return null;
    const [y, m, d] = start.split('-').map(Number);
    const months = { MONTHLY: 1, QUARTERLY: 3, HALF_YEARLY: 6, YEARLY: 12 }[sub.billingCycle] || 1;
    const tm = m - 1 + months;
    const ty = y + Math.floor(tm / 12);
    const nm = ((tm % 12) + 12) % 12;
    const day = Math.min(d, new Date(Date.UTC(ty, nm + 1, 0)).getUTCDate());
    return new Date(Date.UTC(ty, nm, day)).toISOString().slice(0, 10);
  }, [start, sub.billingCycle]);

  const planChanged = start !== toInput(sub.startDate) || (recalc ? suggestedEnd !== toInput(sub.endDate) : end !== toInput(sub.endDate));
  const effectiveEnd = recalc ? suggestedEnd : end;
  const planReasonOk = planReason.trim().length >= MIN_REASON;
  const calReasonOk = calReason.trim().length >= MIN_REASON;

  const savePlan = async () => {
    setBusy(true);
    try {
      await api.patch(`/admin/customers/${customerId}/subscriptions/${sub.id}/dates`, {
        startDate: start,
        ...(recalc ? { recalculateEndDate: true } : { endDate: end }),
        reason: planReason.trim(),
      });
      toast({ title: 'Plan dates updated', description: 'Calendar schedules were not changed.' });
      setPlanConfirm(false);
      setPlanReason('');
      onChanged();
    } catch (e) {
      toast({ title: 'Could not update plan dates', description: errMsg(e), variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  const saveCalendar = async (immediate) => {
    setBusy(true);
    try {
      const res = await api.post(`/admin/customers/${customerId}/subscriptions/${sub.id}/calendar/reschedule`, {
        ...(immediate ? { immediate: true } : { newStartDate: calStart }),
        reason: calReason.trim(),
      });
      const r = res?.data || res;
      toast({
        title: r?.success ? 'Calendar updated' : 'Calendar update reported a problem',
        description: `Moved ${r?.updatedCount ?? 0}, created ${r?.createdCount ?? 0}, kept ${r?.preservedCount ?? 0} unchanged.`,
        variant: r?.success ? undefined : 'destructive',
      });
      setCalConfirm(null);
      setCalReason('');
      await loadCal();
      onChanged();
    } catch (e) {
      toast({ title: 'Could not update calendar', description: errMsg(e), variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  const counts = cal?.counts;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-4">
      <div className="my-6 w-full max-w-2xl rounded-2xl bg-white p-5 shadow-xl">
        <div className="mb-3 flex items-start justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">Edit dates — {sub.planName}</h3>
            <p className="text-[11px] text-slate-500">
              {SOURCE[sub.source] || sub.source} · {sub.status} · {sub.billingCycle} · Subscription #{sub.id}
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"><X className="h-4 w-4" /></button>
        </div>

        {/* 0. Purchase date */}
        <section className="mb-3 rounded-xl border border-slate-200 p-3">
          <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-900"><CalendarDays className="h-3.5 w-3.5 text-emerald-600" />Purchase date</h4>
          {sub.canEditPlanDates ? (
            <>
              <p className="mb-2 text-[11px] text-slate-500">
                Current: <b>{fmtDate(sub.purchaseDate)}</b>{sub.purchaseDateOverridden ? ' (set by admin)' : ' (original)'}. Payment and invoice dates are not affected.
              </p>
              <Field label="Purchase date">
                <input type="date" className={inputCls} value={purchase} onChange={(e) => { setPurchase(e.target.value); setPurchaseConfirm(false); }} />
              </Field>
              <div className="mt-2"><Field label="Reason (optional)"><input className={inputCls} value={purchaseReason} onChange={(e) => setPurchaseReason(e.target.value)} placeholder="e.g. Offline payment received earlier" /></Field></div>
              {!purchaseConfirm ? (
                <button type="button" disabled={!purchaseChanged} onClick={() => setPurchaseConfirm(true)} className="mt-3 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40">
                  Review purchase date change
                </button>
              ) : (
                <ConfirmBox
                  busy={busy}
                  confirmLabel="Save purchase date"
                  onCancel={() => setPurchaseConfirm(false)}
                  onConfirm={savePurchase}
                  rows={[{ label: 'Purchase date', from: fmtDate(sub.purchaseDate), to: fmtDate(purchase) }]}
                  note="Plan period, payments, invoices and existing calendar entries are not modified. A calendar that is not generated yet will use the new date."
                />
              )}
              {purchaseHistory.length ? (
                <details className="mt-3 text-[11px] text-slate-600">
                  <summary className="cursor-pointer font-semibold">Purchase date history ({purchaseHistory.length})</summary>
                  <ul className="mt-1 space-y-1">
                    {purchaseHistory.map((h) => (
                      <li key={h.id} className="rounded bg-slate-50 p-1.5">
                        {fmtDate(h.previousDate)} → <b>{fmtDate(h.newDate)}</b> · {h.updatedByName || `admin #${h.updatedById ?? '—'}`} · {new Date(h.updatedAt).toLocaleString('en-IN')}
                        {h.reason ? <div className="text-slate-500">{h.reason}</div> : null}
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}
            </>
          ) : (
            <p className="text-xs text-slate-500">The purchase date of a cancelled subscription cannot be changed.</p>
          )}
        </section>

        {/* A. Plan period */}
        <section className="rounded-xl border border-slate-200 p-3">
          <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-900"><CalendarDays className="h-3.5 w-3.5 text-emerald-600" />Subscription period</h4>
          {sub.canEditPlanDates ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Plan start date"><input type="date" className={inputCls} value={start} onChange={(e) => { setStart(e.target.value); setPlanConfirm(false); }} /></Field>
                <Field label="Plan end date">
                  <input type="date" className={inputCls} disabled={recalc} value={recalc ? suggestedEnd || '' : end} onChange={(e) => { setEnd(e.target.value); setPlanConfirm(false); }} />
                </Field>
              </div>
              <label className="mt-2 inline-flex items-center gap-2 text-[11px] text-slate-700">
                <input type="checkbox" checked={recalc} onChange={(e) => { setRecalc(e.target.checked); setPlanConfirm(false); }} />
                Recalculate end date from the {String(sub.billingCycle).toLowerCase().replace('_', '-')} billing cycle ({fmtDate(suggestedEnd)}). Unticked = end date stays as entered.
              </label>
              <div className="mt-2"><Field label={`Reason (required, min ${MIN_REASON} characters)`}><input className={inputCls} value={planReason} onChange={(e) => setPlanReason(e.target.value)} placeholder="e.g. Customer requested later start" /></Field></div>
              {!planConfirm ? (
                <button type="button" disabled={!planChanged || !planReasonOk || !start || !effectiveEnd} onClick={() => setPlanConfirm(true)} className="mt-3 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40">
                  Review plan date change
                </button>
              ) : (
                <ConfirmBox
                  busy={busy}
                  confirmLabel="Save plan dates"
                  onCancel={() => setPlanConfirm(false)}
                  onConfirm={savePlan}
                  rows={[
                    { label: 'Start date', from: fmtDate(sub.startDate), to: fmtDate(start) },
                    { label: 'End date', from: fmtDate(sub.endDate), to: fmtDate(effectiveEnd) },
                  ]}
                  note="Only this subscription changes. Calendar schedules, payments and invoices are not modified."
                />
              )}
            </>
          ) : (
            <p className="text-xs text-slate-500">Dates of a cancelled subscription cannot be changed.</p>
          )}
        </section>

        {/* B. Calendar */}
        <section className="mt-3 rounded-xl border border-slate-200 p-3">
          <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-900"><CalendarClock className="h-3.5 w-3.5 text-emerald-600" />Calendar schedule</h4>
          <p className="mb-2 text-[11px] text-slate-500">
            Scheduling start: <b>{fmtDate(sub.calendarScheduledStartDate)}</b> · Status: <b>{sub.calendarGenerationStatus || 'PENDING'}</b>
            {counts ? <> · {counts.reschedulable} movable, {counts.preserved} locked (in progress/completed), {counts.cancelled} cancelled</> : null}
          </p>
          {sub.canEditCalendar ? (
            <>
              <Field label="Calendar scheduling start date"><input type="date" className={inputCls} value={calStart} onChange={(e) => { setCalStart(e.target.value); setCalConfirm(null); }} /></Field>
              <div className="mt-2"><Field label={`Reason (required, min ${MIN_REASON} characters)`}><input className={inputCls} value={calReason} onChange={(e) => setCalReason(e.target.value)} placeholder="e.g. Content team capacity" /></Field></div>
              {!calConfirm ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" disabled={!calStart || !calReasonOk || calStart === toInput(sub.calendarScheduledStartDate)} onClick={() => setCalConfirm('date')} className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40">Review calendar reschedule</button>
                  <button type="button" disabled={!calReasonOk} onClick={() => setCalConfirm('now')} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 disabled:opacity-40">Generate / start now</button>
                </div>
              ) : (
                <ConfirmBox
                  busy={busy}
                  confirmLabel={calConfirm === 'now' ? 'Generate now' : 'Reschedule calendar'}
                  onCancel={() => setCalConfirm(null)}
                  onConfirm={() => saveCalendar(calConfirm === 'now')}
                  rows={[{ label: 'Calendar start', from: fmtDate(sub.calendarScheduledStartDate), to: calConfirm === 'now' ? 'Today' : fmtDate(calStart) }]}
                  note={`${counts ? counts.reschedulable : 'Pending'} unstarted schedule(s) will move to the new dates; completed, in-progress and cancelled ones are kept as they are. Existing entries and employee assignments are reused, not duplicated. The subscription period is not changed.`}
                />
              )}
            </>
          ) : (
            <p className="text-xs text-slate-500">Calendar scheduling is available once the subscription is ACTIVE (paid).</p>
          )}

          {cal?.schedules?.length ? (
            <div className="mt-3 max-h-56 overflow-y-auto rounded-lg border border-slate-100">
              <table className="w-full text-[11px]">
                <thead className="sticky top-0 bg-slate-50 text-left text-slate-500"><tr><th className="px-2 py-1">Schedule</th><th className="px-2 py-1">Date</th><th className="px-2 py-1">Status</th><th className="px-2 py-1">Employee</th></tr></thead>
                <tbody>
                  {cal.schedules.map((w) => (
                    <tr key={w.id} className="border-t border-slate-100">
                      <td className="px-2 py-1 text-slate-900">{w.title}</td>
                      <td className="px-2 py-1">{fmtDate(w.scheduledDate)}</td>
                      <td className="px-2 py-1">{w.status}{w.reschedulable ? '' : ' 🔒'}</td>
                      <td className="px-2 py-1">{w.assignedTo?.name || 'Unassigned'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          {cal?.history?.length ? (
            <details className="mt-3 text-[11px] text-slate-600">
              <summary className="cursor-pointer font-semibold">Change history ({cal.history.length})</summary>
              <ul className="mt-1 space-y-1">
                {cal.history.map((h) => (
                  <li key={h.id} className="rounded bg-slate-50 p-1.5">
                    <b>{h.action}</b> · {new Date(h.createdAt).toLocaleString('en-IN')} · admin #{h.actorUserId ?? '—'} · {fmtDate(h.previousStartDate)} → {fmtDate(h.newStartDate)}
                    {h.notes ? <div className="text-slate-500">{h.notes}</div> : null}
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
        </section>
      </div>
    </div>
  );
}

export default function CustomerPlanDatesManager({ customerId }) {
  const [subs, setSubs] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [deletingSub, setDeletingSub] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const load = useCallback(async () => {
    if (!customerId) return;
    setLoading(true);
    try {
      const res = await api.get(`/admin/customers/${customerId}/plan-dates`);
      const payload = res?.data ?? res;
      setSubs(Array.isArray(payload) ? payload : payload?.data || []);
    } catch (e) {
      setSubs(null);
      toast({ title: 'Could not load plans', description: errMsg(e), variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [customerId]);
  useEffect(() => { load(); }, [load]);

  const handleConfirmDelete = async () => {
    if (!deletingSub || deleteBusy) return;
    setDeleteBusy(true);
    try {
      await api.delete(`/admin/subscriptions/${deletingSub.id}`);
      toast({
        title: 'Plan deleted permanently',
        description: `${deletingSub.planName} has been removed from this customer's plans and calendars.`,
      });
      setDeletingSub(null);
      await load();
    } catch (e) {
      toast({
        title: 'Could not delete plan',
        description: errMsg(e),
        variant: 'destructive',
      });
    } finally {
      setDeleteBusy(false);
    }
  };

  if (!customerId) return null;
  return (
    <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2.5">
        <div>
          <h4 className="text-sm font-bold text-slate-900">Plans & Dates</h4>
          <p className="text-[11px] text-slate-500">Edit each plan&apos;s subscription period and calendar start separately</p>
        </div>
        <button type="button" onClick={load} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100" title="Refresh"><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /></button>
      </div>
      {loading && !subs ? (
        <div className="flex items-center justify-center py-5 text-xs text-slate-500"><Loader2 className="mr-2 h-4 w-4 animate-spin text-emerald-600" />Loading plans…</div>
      ) : !subs?.length ? (
        <p className="text-xs text-slate-400">This customer has no subscriptions.</p>
      ) : (
        <div className="space-y-2">
          {subs.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-2.5 text-xs">
              <div>
                <div className="font-semibold text-slate-900">{s.planName} <span className="ml-1 rounded bg-white px-1.5 py-0.5 text-[10px] font-bold text-slate-500">{SOURCE[s.source] || s.source}</span> <span className="ml-1 text-[10px] font-bold text-emerald-700">{s.status}</span></div>
                <div className="text-[11px] text-slate-500">Purchased {fmtDate(s.purchaseDate)} · Plan {fmtDate(s.startDate)} – {fmtDate(s.endDate)} · Calendar starts {fmtDate(s.calendarScheduledStartDate)} ({s.calendarGenerationStatus || 'PENDING'})</div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => setEditing(s)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-100"><Pencil className="h-3 w-3" />Edit Dates</button>
                <button type="button" onClick={() => setDeletingSub(s)} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 font-semibold text-rose-600 hover:bg-rose-50"><Trash2 className="h-3 w-3" />Delete Plan</button>
              </div>
            </div>
          ))}
        </div>
      )}
      {editing ? (
        <EditDatesDialog
          key={editing.id}
          customerId={customerId}
          sub={editing}
          onClose={() => setEditing(null)}
          onChanged={async () => { await load(); }}
        />
      ) : null}
      {deletingSub ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Delete Plan?</h3>
                <p className="mt-1 text-xs text-slate-600">
                  This operation permanently removes this subscription and its pending calendar schedules from the customer&apos;s active plan list. Invoices and payment records remain preserved.
                </p>
              </div>
              <button
                type="button"
                disabled={deleteBusy}
                onClick={() => setDeletingSub(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 rounded-xl border border-rose-100 bg-rose-50/50 p-3 text-xs space-y-1">
              <div><span className="font-semibold text-slate-600">Plan:</span> <span className="font-bold text-slate-900">{deletingSub.planName}</span></div>
              <div><span className="font-semibold text-slate-600">Source:</span> <span className="font-semibold text-slate-800">{SOURCE[deletingSub.source] || deletingSub.source}</span></div>
              <div><span className="font-semibold text-slate-600">Subscription Period:</span> <span className="font-semibold text-slate-800">{fmtDate(deletingSub.startDate)} – {fmtDate(deletingSub.endDate)}</span></div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                disabled={deleteBusy}
                onClick={() => setDeletingSub(null)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteBusy}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {deleteBusy ? 'Deleting…' : 'Delete Plan'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
