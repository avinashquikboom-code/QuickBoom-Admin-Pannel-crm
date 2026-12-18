'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Clock, Loader2, Pause, Play, Square } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import {
  Badge,
  Card,
  CardHeader,
  EmptyState,
  LoadingState,
  Page,
  PageHeader,
  StatusBadge,
  btn,
  fmtDate,
  fmtClock,
  pretty,
} from '@/components/developer/ui';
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

  if (loading) return <LoadingState label="Loading work sessions…" />;

  const wsStatus = String(current?.status || 'NONE').toUpperCase();
  const running = wsStatus === 'ACTIVE' || wsStatus === 'WORKING';

  const duration = (a, b) => {
    if (!a) return '—';
    const ms = (b ? new Date(b) : new Date()) - new Date(a);
    if (!Number.isFinite(ms) || ms < 0) return '—';
    const m = Math.floor(ms / 60000);
    return `${Math.floor(m / 60)}h ${m % 60}m`;
  };

  return (
    <Page>
      <PageHeader eyebrow="Work Sessions" title="Work Sessions" subtitle="Log the time you actively spend developing." />

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-4 p-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-5 sm:p-6">
          <div className="flex items-center gap-4">
            <span
              className={`flex h-14 w-14 items-center justify-center rounded-2xl ${
                running ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-500'
              }`}
            >
              <Clock className="h-6 w-6" />
            </span>
            <div>
              <Badge tone={running ? 'emerald' : wsStatus === 'PAUSED' ? 'amber' : 'slate'} dot>
                {wsStatus === 'NONE' ? 'Not Started' : pretty(wsStatus)}
              </Badge>
              <p className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">
                {current?.startedAt ? duration(current.startedAt, current.endedAt) : '0h 0m'}
              </p>
              <p className="text-xs text-slate-500">
                {current?.startedAt ? `Started ${fmtDate(current.startedAt)} at ${fmtClock(current.startedAt)}` : 'No active session running'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 [&>button]:max-sm:flex-1">
            {(wsStatus === 'NONE' || wsStatus === 'COMPLETED') && (
              <button type="button" disabled={busy} onClick={() => act('start')} className={`${btn.primary} px-5 py-2.5`}>
                <Play className="h-4 w-4" /> Start Work
              </button>
            )}
            {running && (
              <>
                <button type="button" disabled={busy} onClick={() => act('pause')} className={`${btn.warn} px-4 py-2.5`}>
                  <Pause className="h-4 w-4" /> Pause
                </button>
                <button type="button" disabled={busy} onClick={() => act('complete')} className={`${btn.dark} px-4 py-2.5`}>
                  <Square className="h-4 w-4" /> Complete
                </button>
              </>
            )}
            {wsStatus === 'PAUSED' && (
              <>
                <button type="button" disabled={busy} onClick={() => act('resume')} className={`${btn.primary} px-4 py-2.5`}>
                  <Play className="h-4 w-4" /> Resume
                </button>
                <button type="button" disabled={busy} onClick={() => act('complete')} className={`${btn.dark} px-4 py-2.5`}>
                  <Square className="h-4 w-4" /> Complete
                </button>
              </>
            )}
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader title="Session History" subtitle={`${history.length} session${history.length === 1 ? '' : 's'}`} />
        {history.length === 0 ? (
          <EmptyState icon={Clock} title="No sessions yet" text="Completed sessions will be listed here." />
        ) : (
          <>
          <ul className="divide-y divide-slate-100 sm:hidden">
            {history.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">{fmtDate(s.startedAt)}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {fmtClock(s.startedAt)} → {s.endedAt ? fmtClock(s.endedAt) : 'Ongoing'} · {duration(s.startedAt, s.endedAt)}
                  </p>
                </div>
                <StatusBadge status={s.status} />
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-2.5">Date</th>
                  <th className="px-5 py-2.5">Start</th>
                  <th className="px-5 py-2.5">End</th>
                  <th className="px-5 py-2.5">Duration</th>
                  <th className="px-5 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-medium text-slate-900">{fmtDate(s.startedAt)}</td>
                    <td className="px-5 py-3 text-slate-600">{fmtClock(s.startedAt)}</td>
                    <td className="px-5 py-3 text-slate-600">{s.endedAt ? fmtClock(s.endedAt) : 'Ongoing'}</td>
                    <td className="px-5 py-3 text-slate-600">{duration(s.startedAt, s.endedAt)}</td>
                    <td className="px-5 py-3"><StatusBadge status={s.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </Card>
    </Page>
  );
}
