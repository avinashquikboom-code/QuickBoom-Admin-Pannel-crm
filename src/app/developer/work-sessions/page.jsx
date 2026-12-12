'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Clock, Loader2, Pause, Play, Square } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { devApiGet, devApiPost } from '@/lib/api/developer-client';

export default function DeveloperWorkSessionsPage() {
  const [current, setCurrent] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [curRes, histRes] = await Promise.all([
        devApiGet('/dev-app/work-sessions/current').catch(() => null),
        devApiGet('/dev-app/work-sessions/history').catch(() => ({ items: [] })),
      ]);
      setCurrent(curRes?.session || curRes || null);
      setHistory(
        Array.isArray(histRes?.items)
          ? histRes.items
          : Array.isArray(histRes)
            ? histRes
            : [],
      );
    } catch (err) {
      toast.error(err?.message || 'Failed to load work sessions');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (action) => {
    setBusy(true);
    try {
      await devApiPost(`/dev-app/work-sessions/${action}`, {});
      toast.success(`Work session ${action}ed`);
      await load();
    } catch (err) {
      toast.error(err?.message || `Action failed`);
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#04913c]" />
        Loading work sessions...
      </div>
    );
  }

  const wsStatus = String(current?.status || 'NONE').toUpperCase();

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-[#04913c]">
            <Clock className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-bold text-slate-900">
              Current Status: {wsStatus === 'NONE' ? 'Not Started' : wsStatus}
            </div>
            <div className="text-xs text-slate-500">
              {current?.startedAt
                ? `Started ${new Date(current.startedAt).toLocaleString()}`
                : 'No active session running'}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {(wsStatus === 'NONE' || wsStatus === 'COMPLETED') && (
            <button
              type="button"
              disabled={busy}
              onClick={() => act('start')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#04913c] px-4 py-2 text-xs font-semibold text-white hover:bg-[#037831]"
            >
              <Play className="h-3.5 w-3.5" /> Start Work
            </button>
          )}
          {(wsStatus === 'ACTIVE' || wsStatus === 'WORKING') && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => act('pause')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800"
              >
                <Pause className="h-3.5 w-3.5" /> Pause Work
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => act('complete')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white"
              >
                <Square className="h-3.5 w-3.5" /> Complete Work
              </button>
            </>
          )}
          {wsStatus === 'PAUSED' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => act('resume')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#04913c] px-4 py-2 text-xs font-semibold text-white"
            >
              <Play className="h-3.5 w-3.5" /> Resume Work
            </button>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="mb-3 text-sm font-bold text-slate-900">Work Session Logs</h2>
        {history.length === 0 ? (
          <p className="text-xs text-slate-500">No session history yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {history.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <div>
                  <div className="font-semibold text-slate-900">
                    {s.startedAt ? new Date(s.startedAt).toLocaleDateString() : 'Session'}
                  </div>
                  <div className="text-xs text-slate-500">
                    {s.startedAt ? new Date(s.startedAt).toLocaleTimeString() : ''} →{' '}
                    {s.endedAt ? new Date(s.endedAt).toLocaleTimeString() : 'Ongoing'}
                  </div>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                  {s.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
