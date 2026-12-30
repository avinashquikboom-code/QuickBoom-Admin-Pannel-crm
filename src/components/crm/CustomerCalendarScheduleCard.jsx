'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Clock,
  Loader2,
  Play,
  RefreshCw,
  Save,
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

function fmtDateTime(val) {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function toInputDate(val) {
  if (!val) return '';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().split('T')[0];
}

export default function CustomerCalendarScheduleCard({ customerId }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const [autoEnabled, setAutoEnabled] = useState(true);
  const [delayDays, setDelayDays] = useState('2');
  const [startDate, setStartDate] = useState('');

  const load = useCallback(async () => {
    if (!customerId) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await api.get(`/admin/customers/${customerId}/calendar-schedule`);
      const payload = res?.data || res;
      setData(payload);

      const cust = payload?.customer;
      setAutoEnabled(cust?.calendarAutoScheduleEnabled ?? true);
      setDelayDays(String(payload?.delayDays ?? cust?.calendarDelayDays ?? 2));
      setStartDate(
        toInputDate(
          cust?.calendarCustomStartDate ||
            payload?.calendarScheduledDate ||
            payload?.calculatedScheduledStartDate,
        ),
      );
    } catch (err) {
      setData(null);
      setErrorMsg(
        err?.response?.data?.message ||
          err?.message ||
          'Failed to load calendar settings.',
      );
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    load();
  }, [load]);

  const calculatedPreviewDate = useMemo(() => {
    if (!data?.planActivationDate) return data?.calculatedScheduledStartDate || null;
    const parsedDelay = Number(delayDays);
    if (!Number.isFinite(parsedDelay) || parsedDelay < 0) {
      return data?.calculatedScheduledStartDate || null;
    }
    const base = new Date(data.planActivationDate);
    if (Number.isNaN(base.getTime())) return null;
    return new Date(
      Date.UTC(
        base.getUTCFullYear(),
        base.getUTCMonth(),
        base.getUTCDate() + Math.floor(parsedDelay),
        10,
        0,
        0,
        0,
      ),
    );
  }, [data, delayDays]);

  const handleSaveSettings = async () => {
    const parsedDelay = delayDays === '' ? 2 : Math.floor(Number(delayDays));
    if (!Number.isFinite(parsedDelay) || parsedDelay < 0 || parsedDelay > 365) {
      toast({
        title: 'Invalid delay',
        description: 'Delay in days must be between 0 and 365.',
        variant: 'destructive',
      });
      return;
    }

    setBusy(true);
    try {
      const res = await api.put(`/admin/customers/${customerId}/calendar-schedule/config`, {
        enabled: autoEnabled,
        delayDays: parsedDelay,
        customStartDate: startDate || null,
      });
      const payload = res?.data || res;
      const rescheduled = payload?.rescheduleResult;
      toast({
        title: rescheduled?.success
          ? `Calendar settings saved & rescheduled (${rescheduled.createdCount ?? 0} entries)`
          : 'Customer calendar settings saved',
      });
      load();
    } catch (err) {
      toast({
        title: 'Save failed',
        description: err?.response?.data?.message || err?.message,
        variant: 'destructive',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleReschedule = async ({ immediate = false } = {}) => {
    if (!immediate && !startDate) {
      toast({
        title: 'Select a calendar start date',
        variant: 'destructive',
      });
      return;
    }

    const confirmMsg = immediate
      ? 'Start calendar scheduling immediately for this customer? Pending unstarted entries will be rescheduled to today.'
      : `Reschedule this customer's calendar to ${startDate}? Pending unstarted entries will be updated.`;
    if (!window.confirm(confirmMsg)) return;

    setBusy(true);
    try {
      await api.post(`/admin/customers/${customerId}/calendar-schedule/reschedule`, {
        immediate,
        ...(immediate ? {} : { newStartDate: startDate }),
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
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-sm font-bold text-slate-900">Calendar Settings</h4>
              {data?.source && (
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700">
                  {String(data.source).replace(/_/g, ' ')}
                </span>
              )}
              {data?.planName && (
                <span className="text-[11px] font-semibold text-slate-600">
                  • {data.planName}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500">
              Customer-specific start date, delay (default 2 days), and schedule controls
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={load}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          title="Refresh Calendar Settings"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-6 text-xs text-slate-500">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-emerald-600" />
          Loading calendar settings...
        </div>
      ) : errorMsg ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
          {errorMsg}
        </div>
      ) : !data ? (
        <p className="text-xs text-slate-400">
          No calendar scheduling data available for this customer.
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
              <div className="text-[11px] text-slate-500">Calculated Scheduled Date</div>
              <div className="mt-0.5 font-semibold text-emerald-700">
                {fmtDate(calculatedPreviewDate || data.calendarScheduledDate)}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 p-2.5">
              <div className="text-[11px] text-slate-500">Actual Start Date</div>
              <div className="mt-0.5 font-semibold text-slate-900">
                {fmtDate(data.actualCalendarStartDate)}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 p-2.5">
              <div className="text-[11px] text-slate-500">Configured Delay</div>
              <div className="mt-0.5 font-semibold text-slate-900">
                {data.delayDays ?? 2} days ({data.configSource || 'GLOBAL'})
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 p-2.5">
              <div className="text-[11px] text-slate-500">Calendar Status</div>
              <div className="mt-0.5 font-semibold text-slate-900">
                {data.generationStatus || 'PENDING'}
              </div>
            </div>
            <div className="rounded-xl bg-emerald-50/70 p-2.5">
              <div className="text-[11px] text-emerald-700">Active Activities</div>
              <div className="mt-0.5 font-semibold text-emerald-900">
                {data.activityCounts?.active ?? 0}
              </div>
            </div>
            <div className="rounded-xl bg-blue-50/70 p-2.5">
              <div className="text-[11px] text-blue-700">Completed Activities</div>
              <div className="mt-0.5 font-semibold text-blue-900">
                {data.activityCounts?.completed ?? 0}
              </div>
            </div>
            <div className="rounded-xl bg-rose-50/70 p-2.5">
              <div className="text-[11px] text-rose-700">Cancelled Activities</div>
              <div className="mt-0.5 font-semibold text-rose-900">
                {data.activityCounts?.cancelled ?? 0}
              </div>
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={autoEnabled}
                  onChange={(e) => setAutoEnabled(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                Enable Auto-Scheduling for this customer
              </label>
              <div className="flex items-center gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setDelayDays('0')}
                  className={`rounded-md border px-2 py-1 font-semibold ${
                    delayDays === '0'
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  0d (Immediate)
                </button>
                <button
                  type="button"
                  onClick={() => setDelayDays('2')}
                  className={`rounded-md border px-2 py-1 font-semibold ${
                    delayDays === '2'
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  2d (Default)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Delay (Days)
                </label>
                <input
                  type="number"
                  min={0}
                  max={365}
                  value={delayDays}
                  onChange={(e) => setDelayDays(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Calendar Start Date
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                disabled={busy}
                onClick={handleSaveSettings}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                Save Settings
              </button>

              {data.subscriptionId && (
                <>
                  <button
                    type="button"
                    disabled={busy || !startDate}
                    onClick={() => handleReschedule({ immediate: false })}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-50"
                  >
                    Manual Reschedule
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleReschedule({ immediate: true })}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <Play className="h-3 w-3" />
                    Start Immediately
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleCancel}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                  >
                    <XCircle className="h-3 w-3" />
                    Cancel Pending Schedule
                  </button>
                </>
              )}
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-600">
              <Clock className="h-3.5 w-3.5" />
              Scheduling History
            </div>
            {Array.isArray(data.history) && data.history.length > 0 ? (
              <div className="max-h-44 space-y-1.5 overflow-y-auto text-[11px]">
                {data.history.map((h) => (
                  <div
                    key={h.id}
                    className="flex flex-col gap-0.5 rounded-lg bg-slate-50 px-2.5 py-2 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <span className="font-semibold text-slate-800">
                        {h.action}
                      </span>{' '}
                      <span className="text-slate-500">
                        by {h.updatedBy || 'System'}
                      </span>
                      {(h.previousStartDate || h.newStartDate) && (
                        <div className="text-slate-500">
                          {fmtDate(h.previousStartDate)} → {fmtDate(h.newStartDate)}
                        </div>
                      )}
                    </div>
                    <span className="text-slate-400">
                      {fmtDateTime(h.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-slate-400">
                No scheduling changes recorded yet.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
