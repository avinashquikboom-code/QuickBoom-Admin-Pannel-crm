'use client';

import React from 'react';
import { Clock, Loader2, Pause, Play, Square } from 'lucide-react';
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
import { formatHms, useWorkSession } from '@/components/developer/WorkSessionContext';
import { DevDataTable } from '@/components/developer/DevDataTable';

export default function DeveloperWorkSessionsPage() {
  const {
    session: current,
    history,
    status: wsStatus,
    isRunning: running,
    isPaused,
    loading,
    busy,
    formattedWorkTime,
    formattedPauseTime,
    performAction,
  } = useWorkSession();

  if (loading) return <LoadingState label="Loading work sessions…" />;

  const startedAt = current?.startTime || current?.startedAt;

  return (
    <Page>
      <PageHeader eyebrow="Work Sessions" title="Work Sessions" subtitle="Real-time server-synced active and paused development tracking." />

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-4 p-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-5 sm:p-6">
          <div className="flex items-center gap-4">
            <span
              className={`flex h-14 w-14 items-center justify-center rounded-2xl ${
                running ? 'bg-emerald-600 text-white' : isPaused ? 'bg-amber-500 text-white' : 'bg-slate-100 text-slate-500'
              }`}
            >
              <Clock className="h-6 w-6" />
            </span>
            <div>
              <Badge tone={running ? 'emerald' : isPaused ? 'amber' : 'slate'} dot>
                {wsStatus === 'NONE' ? 'Not Started' : pretty(wsStatus)}
              </Badge>
              <p className="mt-1.5 font-mono text-2xl font-bold tracking-tight text-slate-900">
                {formattedWorkTime}
              </p>
              <p className="text-xs text-slate-500">
                {startedAt ? `Started ${fmtDate(startedAt)} at ${fmtClock(startedAt)}` : 'No active session running'}
                {(running || isPaused) ? ` · Paused ${formattedPauseTime}` : ''}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 [&>button]:max-sm:flex-1">
            {(wsStatus === 'NONE' || wsStatus === 'COMPLETED') && (
              <button type="button" disabled={busy} onClick={() => performAction('start')} className={`${btn.primary} px-5 py-2.5`}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />} Start Work Session
              </button>
            )}
            {running && (
              <>
                <button type="button" disabled={busy} onClick={() => performAction('pause')} className={`${btn.warn} px-4 py-2.5`}>
                  <Pause className="h-4 w-4" /> Pause
                </button>
                <button type="button" disabled={busy} onClick={() => performAction('complete')} className={`${btn.dark} px-4 py-2.5`}>
                  <Square className="h-4 w-4" /> Complete Session
                </button>
              </>
            )}
            {isPaused && (
              <>
                <button type="button" disabled={busy} onClick={() => performAction('resume')} className={`${btn.primary} px-4 py-2.5`}>
                  <Play className="h-4 w-4" /> Resume
                </button>
                <button type="button" disabled={busy} onClick={() => performAction('complete')} className={`${btn.dark} px-4 py-2.5`}>
                  <Square className="h-4 w-4" /> Complete Session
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
              {history.map((s) => {
                const start = s.startTime || s.startedAt;
                const end = s.endTime || s.endedAt;
                const activeSec = Number(s.liveWorkSeconds ?? s.accumulatedWorkSeconds ?? 0);
                const pauseSec = Number(s.livePauseSeconds ?? s.accumulatedPauseSeconds ?? 0);
                return (
                  <li key={s.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900">{fmtDate(start)}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {fmtClock(start)} → {end ? fmtClock(end) : 'Ongoing'} · Active {formatHms(activeSec)} · Paused {formatHms(pauseSec)}
                      </p>
                    </div>
                    <StatusBadge status={s.status} />
                  </li>
                );
              })}
            </ul>
            <div className="hidden sm:block">
              <DevDataTable
                data={history}
                pageSize={10}
                columns={[
                  {
                    id: 'date',
                    header: 'Date',
                    accessorFn: (s) => s.startTime || s.startedAt || '',
                    cell: ({ getValue }) => (
                      <span className="font-medium text-slate-900">{fmtDate(getValue())}</span>
                    ),
                  },
                  {
                    id: 'start',
                    header: 'Start',
                    accessorFn: (s) => s.startTime || s.startedAt || '',
                    cell: ({ getValue }) => (
                      <span className="text-slate-600">{fmtClock(getValue())}</span>
                    ),
                  },
                  {
                    id: 'end',
                    header: 'End',
                    accessorFn: (s) => s.endTime || s.endedAt || '',
                    cell: ({ getValue }) => (
                      <span className="text-slate-600">{getValue() ? fmtClock(getValue()) : 'Ongoing'}</span>
                    ),
                  },
                  {
                    id: 'activeDuration',
                    header: 'Active Duration',
                    accessorFn: (s) => Number(s.liveWorkSeconds ?? s.accumulatedWorkSeconds ?? 0),
                    cell: ({ getValue }) => (
                      <span className="font-mono text-slate-800">{formatHms(getValue())}</span>
                    ),
                  },
                  {
                    id: 'pausedDuration',
                    header: 'Paused Duration',
                    accessorFn: (s) => Number(s.livePauseSeconds ?? s.accumulatedPauseSeconds ?? 0),
                    cell: ({ getValue }) => (
                      <span className="font-mono text-slate-500">{formatHms(getValue())}</span>
                    ),
                  },
                  {
                    accessorKey: 'status',
                    header: 'Status',
                    cell: ({ row }) => <StatusBadge status={row.original.status} />,
                  },
                ]}
              />
            </div>
          </>
        )}
      </Card>
    </Page>
  );
}
