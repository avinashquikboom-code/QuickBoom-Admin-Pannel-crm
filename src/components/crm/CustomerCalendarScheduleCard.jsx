'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Calendar,
  Clock,
  Loader2,
  Play,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import api from '../../../lib/api';
import { toast } from '@/hooks/use-toast';

function fmtDate(val) {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export default function CustomerCalendarScheduleCard({ customerId }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [newStartDate, setNewStartDate] = useState('');

  const load = useCallback(async () => {
    if (!customerId) return;
    setLoading(true);
    try {
      const res = await api.get(`/admin/customers/${customerId}/calendar-schedule`);
      const payload = res?.data || res;
      setData(payload);
      if (payload?.calendarScheduledDate) {
        setNewStartDate(
          new Date(payload.calendarScheduledDate).toISOString().split('T')[0],
        );
      }
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleReschedule = async ({ immediate = false } = {}) => {
    const confirmMsg = immediate
      ? 'Trigger immediate calendar scheduling for this customer now? Pending unstarted entries will be updated.'
      : `Reschedule this customer's calendar to ${newStartDate}? Pending unstarted entries will be updated.`;
    if (!window.confirm(confirmMsg)) return;

    setBusy(true);
    try {
      await api.post(`/admin/customers/${customerId}/calendar-schedule/reschedule`, {
        immediate,
        ...(immediate ? {} : { newStartDate }),
      });
      toast({
        title: immediate
          ? 'Immediate calendar scheduling triggered'
          : 'Calendar rescheduled successfully',
      });
      load();
    } catch (err) {
      toast({
        title: 'Reschedule failed',
        description: err?.response?.data?.message || err?.message,
        variant: 'destructive',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    if (
      !window.confirm(
        'Cancel pending calendar scheduling for this customer? Unstarted scheduled items will be cancelled.',
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      await api.post(`/admin/customers/${customerId}/calendar-schedule/cancel`);
      toast({ title: 'Pending calendar scheduling cancelled' });
      load();
    } catch (err) {
      toast({
        title: 'Cancel failed',
        description: err?.response?.data?.message || err?.message,
        variant: 'destructive',
      });
    } finally {
      setBusy(false);
    }
  };

  if (!customerId) return null;

  return (
    <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2.5">
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-emerald-600" />
          <h4 className="text-sm font-bold text-slate-900">
            Calendar Automation &amp; Schedule
          </h4>
        </div>
        <button
          type="button"
          onClick={load}
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          title="Refresh Schedule"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-6 text-xs text-slate-500">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-emerald-600" />
          Loading schedule details...
        </div>
      ) : !data ? (
        <p className="text-xs text-slate-400">
          No calendar scheduling data available.
        </p>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-3">
            <div className="rounded-xl bg-slate-50 p-2.5">
              <div className="text-[11px] text-slate-500">Plan Purchase Date</div>
              <div className="mt-0.5 font-semibold text-slate-900">
                {fmtDate(data.planPurchaseDate)}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 p-2.5">
              <div className="text-[11px] text-slate-500">Plan Activation Date</div>
              <div className="mt-0.5 font-semibold text-slate-900">
                {fmtDate(data.planActivationDate)}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 p-2.5">
              <div className="text-[11px] text-slate-500">Calendar Scheduled Date</div>
              <div className="mt-0.5 font-semibold text-emerald-700">
                {fmtDate(data.calendarScheduledDate)}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 p-2.5">
              <div className="text-[11px] text-slate-500">Actual Start Date</div>
              <div className="mt-0.5 font-semibold text-slate-900">
                {fmtDate(data.actualCalendarStartDate)}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 p-2.5">
              <div className="text-[11px] text-slate-500">Scheduling Delay</div>
              <div className="mt-0.5 font-semibold text-slate-900">
                {data.delayDays ?? 2} days ({data.configSource || 'GLOBAL'})
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 p-2.5">
              <div className="text-[11px] text-slate-500">Generation Status</div>
              <div className="mt-0.5 font-semibold text-slate-900">
                {data.generationStatus || 'PENDING'}
              </div>
            </div>
          </div>

          {data.subscriptionId && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <input
                type="date"
                value={newStartDate}
                onChange={(e) => setNewStartDate(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
              />
              <button
                type="button"
                disabled={busy || !newStartDate}
                onClick={() => handleReschedule({ immediate: false })}
                className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                Reschedule Date
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleReschedule({ immediate: true })}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <Play className="h-3 w-3" />
                Trigger Immediate
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleCancel}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
              >
                <XCircle className="h-3 w-3" />
                Cancel Pending
              </button>
            </div>
          )}

          {Array.isArray(data.history) && data.history.length > 0 && (
            <div>
              <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                <Clock className="h-3.5 w-3.5" />
                Scheduling History
              </div>
              <div className="max-h-36 space-y-1.5 overflow-y-auto text-[11px]">
                {data.history.map((h) => (
                  <div
                    key={h.id}
                    className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5"
                  >
                    <span className="font-semibold text-slate-700">
                      {h.action} · {h.configSource || 'SYSTEM'}
                    </span>
                    <span className="text-slate-500">
                      {fmtDate(h.newStartDate || h.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
