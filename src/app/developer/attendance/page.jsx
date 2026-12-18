'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarCheck2,
  Clock,
  Coffee,
  Loader2,
  LogIn,
  LogOut,
  MapPin,
  RefreshCw,
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import {
  Badge,
  Card,
  CardHeader,
  EmptyState,
  LoadingState,
  Page,
  PageHeader,
  StatCard,
  StatusBadge,
  btn,
  fmtDate,
  inputCls,
} from '@/components/developer/ui';
import { DevDataTable } from '@/components/developer/DevDataTable';
import {
  devApiGet,
  devApiPost,
  extractList,
  monthDateRange,
  normalizeAttendanceMe,
} from '@/lib/api/developer-client';

function formatClock(val) {
  if (!val) return '--:--';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

function getBrowserLocation() {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Location is required by the browser to record attendance.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        }),
      () => reject(new Error('Please allow location access to punch attendance.')),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  });
}

export default function DeveloperAttendancePage() {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [today, setToday] = useState(null);
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { dateFrom, dateTo } = monthDateRange(month, year);
      const [meRes, histRes] = await Promise.all([
        devApiGet('/attendance/me').catch(() => null),
        devApiGet(`/attendance/history?dateFrom=${dateFrom}&dateTo=${dateTo}&limit=50`).catch(
          () => ({ items: [] }),
        ),
      ]);
      setToday(normalizeAttendanceMe(meRes));
      setRecords(extractList(histRes, ['items', 'records', 'data']));
    } catch (err) {
      toast.error(err?.message || 'Failed to load attendance');
    } finally {
      setLoading(false);
    }
  }, [month, year]);

  useEffect(() => {
    load();
  }, [load]);

  const handlePunch = async (type) => {
    if (
      type === 'check-out' &&
      !window.confirm('Are you sure you want to Punch Out for today?')
    ) {
      return;
    }
    setBusy(true);
    try {
      const coords = await getBrowserLocation();
      await devApiPost(`/attendance/${type}`, coords);
      toast.success(
        type === 'check-in' ? 'Punched In successfully' : 'Punched Out successfully',
      );
      await load();
    } catch (err) {
      toast.error(err?.message || 'Attendance action failed');
    } finally {
      setBusy(false);
    }
  };

  const handleBreak = async (action) => {
    setBusy(true);
    try {
      await devApiPost(`/attendance/break/${action}`, {});
      toast.success(action === 'start' ? 'Break started' : 'Break ended');
      await load();
    } catch (err) {
      toast.error(err?.message || 'Unable to update break');
    } finally {
      setBusy(false);
    }
  };

  const punchedIn = Boolean(today?.isPunchedIn);
  const checkedOut = Boolean(today?.isCheckedOut);
  const onBreak = Boolean(today?.isOnBreak);
  const label = checkedOut ? 'Punched Out' : onBreak ? 'On Break' : punchedIn ? 'Punched In' : 'Not Punched In';
  const tone = checkedOut ? 'slate' : onBreak ? 'amber' : punchedIn ? 'emerald' : 'rose';
  const presentDays = records.filter((r) => String(r.status || 'PRESENT').toUpperCase() === 'PRESENT').length;
  const totalHours = records.reduce((sum, r) => sum + (Number(r.workingHours) || 0), 0);

  return (
    <Page>
      <PageHeader
        eyebrow="Attendance"
        title="My Attendance"
        subtitle="Punch in, take breaks and review your monthly log."
        actions={
          <button type="button" onClick={load} disabled={loading || busy} className={btn.ghost}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Sync
          </button>
        }
      />

      <Card>
        <CardHeader
          icon={CalendarCheck2}
          title="Today"
          subtitle={`${today?.assignedOffice?.name || 'Office'} (${today?.workMode || 'OFFICE'})${today?.assignedShift?.name ? ` · Shift ${today.assignedShift.name}` : ''}`}
          action={<Badge tone={tone} dot>{label}</Badge>}
        />
        <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4 sm:p-5">
          <div className="rounded-lg bg-slate-50 p-3.5">
            <div className="text-[11px] font-medium text-slate-500">Punch In</div>
            <div className="mt-1 text-lg font-bold text-slate-900">{formatClock(today?.punchInTime)}</div>
          </div>
          <div className="rounded-lg bg-slate-50 p-3.5">
            <div className="text-[11px] font-medium text-slate-500">Punch Out</div>
            <div className="mt-1 text-lg font-bold text-slate-900">{formatClock(today?.punchOutTime)}</div>
          </div>
          <div className="rounded-lg bg-emerald-50 p-3.5">
            <div className="text-[11px] font-medium text-emerald-700">Working Hours</div>
            <div className="mt-1 text-lg font-bold text-emerald-900">{today?.workingDuration || '0h 0m'}</div>
          </div>
          <div className="rounded-lg bg-slate-50 p-3.5">
            <div className="text-[11px] font-medium text-slate-500">Break Time</div>
            <div className="mt-1 text-lg font-bold text-slate-900">{today?.totalBreakDuration || '0h 0m'}</div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 px-4 py-3.5 sm:px-5 [&>button]:max-sm:flex-1">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <span className="mr-auto min-w-0 flex-1 text-xs text-slate-500 max-sm:basis-[calc(100%-1.5rem)]">Location access is required to punch.</span>
          {!punchedIn && !checkedOut && (
            <button type="button" disabled={busy} onClick={() => handlePunch('check-in')} className={btn.primary}>
              <LogIn className="h-4 w-4" />
              {busy ? 'Recording…' : 'Punch In'}
            </button>
          )}
          {punchedIn && !checkedOut && (
            <>
              <button type="button" disabled={busy} onClick={() => handleBreak(onBreak ? 'end' : 'start')} className={btn.warn}>
                <Coffee className="h-4 w-4" />
                {onBreak ? 'End Break' : 'Start Break'}
              </button>
              <button type="button" disabled={busy} onClick={() => handlePunch('check-out')} className={btn.danger}>
                <LogOut className="h-4 w-4" />
                Punch Out
              </button>
            </>
          )}
        </div>
      </Card>

      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <StatCard label="Records" value={records.length} icon={CalendarCheck2} hint="This period" />
        <StatCard label="Present Days" value={presentDays} icon={CalendarCheck2} tone="sky" />
        <StatCard label="Hours Logged" value={`${totalHours.toFixed(1)}h`} icon={Clock} tone="violet" />
      </div>

      <Card>
        <CardHeader
          title="Attendance Log"
          subtitle={`${records.length} record${records.length === 1 ? '' : 's'}`}
          action={
            <div className="flex items-center gap-2 max-sm:w-full [&>select]:max-sm:flex-1">
              <select aria-label="Month" value={month} onChange={(e) => setMonth(Number(e.target.value))} className={`${inputCls} !w-auto !py-1.5 text-xs font-semibold`}>
                {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => (
                  <option key={m} value={m}>
                    {new Date(2026, m - 1, 1).toLocaleString('en-US', { month: 'long' })}
                  </option>
                ))}
              </select>
              <select aria-label="Year" value={year} onChange={(e) => setYear(Number(e.target.value))} className={`${inputCls} !w-auto !py-1.5 text-xs font-semibold`}>
                {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          }
        />
        {loading ? (
          <LoadingState label="Loading attendance history…" />
        ) : records.length === 0 ? (
          <EmptyState icon={CalendarCheck2} title="No records for this month" text="Try another month or punch in today." />
        ) : (
          <>
          <ul className="divide-y divide-slate-100 sm:hidden">
            {records.map((r, i) => (
              <li key={r.id || i} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">{fmtDate(r.date)}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {formatClock(r.punchIn || r.punchInTime || r.checkIn)} → {formatClock(r.punchOut || r.punchOutTime || r.checkOut)}
                    {r.workingHours ? ` · ${Number(r.workingHours).toFixed(1)}h` : ''}
                  </p>
                </div>
                <StatusBadge status={r.status || 'PRESENT'} />
              </li>
            ))}
          </ul>
          <div className="hidden sm:block">
            <DevDataTable
              data={records}
              pageSize={10}
              columns={[
                {
                  accessorKey: 'date',
                  header: 'Date',
                  cell: ({ row }) => (
                    <span className="font-medium text-slate-900">{fmtDate(row.original.date)}</span>
                  ),
                },
                {
                  id: 'punchIn',
                  header: 'Punch In',
                  accessorFn: (r) => r.punchIn || r.punchInTime || r.checkIn || '',
                  cell: ({ getValue }) => (
                    <span className="text-slate-600">{formatClock(getValue())}</span>
                  ),
                },
                {
                  id: 'punchOut',
                  header: 'Punch Out',
                  accessorFn: (r) => r.punchOut || r.punchOutTime || r.checkOut || '',
                  cell: ({ getValue }) => (
                    <span className="text-slate-600">{formatClock(getValue())}</span>
                  ),
                },
                {
                  accessorKey: 'workingHours',
                  header: 'Working',
                  cell: ({ row }) => (
                    <span className="text-slate-600">
                      {row.original.workingHours ? `${Number(row.original.workingHours).toFixed(1)}h` : '—'}
                    </span>
                  ),
                },
                {
                  accessorKey: 'status',
                  header: 'Status',
                  cell: ({ row }) => <StatusBadge status={row.original.status || 'PRESENT'} />,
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
