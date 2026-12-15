'use client';

import React, { useCallback, useEffect, useState } from 'react';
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

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Today Attendance Card */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#04913c] to-teal-600 text-white shadow-xs">
              <CalendarCheck2 className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">
                  Today&apos;s Attendance
                </h2>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    checkedOut
                      ? 'bg-slate-100 text-slate-700'
                      : onBreak
                        ? 'bg-amber-100 text-amber-800'
                        : punchedIn
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-rose-50 text-rose-700'
                  }`}
                >
                  {checkedOut
                    ? 'Punched Out'
                    : onBreak
                      ? 'On Break'
                      : punchedIn
                        ? 'Punched In'
                        : 'Not Punched In'}
                </span>
              </div>
              <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3 w-3" />
                  {today?.assignedOffice?.name || 'Office'} ({today?.workMode || 'OFFICE'})
                </span>
                {today?.assignedShift?.name && (
                  <span>• Shift: {today.assignedShift.name}</span>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={load}
              disabled={loading || busy}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Sync
            </button>
            {!punchedIn && !checkedOut && (
              <button
                type="button"
                disabled={busy}
                onClick={() => handlePunch('check-in')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#04913c] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#037831] disabled:opacity-50"
              >
                <LogIn className="h-4 w-4 text-white" />
                {busy ? 'Recording...' : 'Punch In'}
              </button>
            )}
            {punchedIn && !checkedOut && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleBreak(onBreak ? 'end' : 'start')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                >
                  <Coffee className="h-4 w-4" />
                  {onBreak ? 'End Break' : 'Start Break'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handlePunch('check-out')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-rose-700 disabled:opacity-50"
                >
                  <LogOut className="h-4 w-4 text-white" />
                  Punch Out
                </button>
              </>
            )}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl bg-slate-50 p-3">
            <div className="text-[11px] font-medium text-slate-500">Punch In</div>
            <div className="mt-1 text-base font-bold text-slate-900">
              {formatClock(today?.punchInTime)}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <div className="text-[11px] font-medium text-slate-500">Punch Out</div>
            <div className="mt-1 text-base font-bold text-slate-900">
              {formatClock(today?.punchOutTime)}
            </div>
          </div>
          <div className="rounded-xl bg-emerald-50/70 p-3">
            <div className="text-[11px] font-medium text-emerald-700">Working Hours</div>
            <div className="mt-1 flex items-center gap-1.5 text-base font-bold text-emerald-900">
              <Clock className="h-4 w-4 text-emerald-600" />
              {today?.workingDuration || '0h 0m'}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <div className="text-[11px] font-medium text-slate-500">Break Time</div>
            <div className="mt-1 text-base font-bold text-slate-900">
              {today?.totalBreakDuration || '0h 0m'}
            </div>
          </div>
        </div>
      </div>

      {/* Filter + History */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">My Attendance Log</h3>
            <p className="text-xs text-slate-500">
              Showing {records.length} attendance record{records.length === 1 ? '' : 's'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700"
            >
              {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => (
                <option key={m} value={m}>
                  {new Date(2026, m - 1, 1).toLocaleString('en-US', { month: 'long' })}
                </option>
              ))}
            </select>
            <select
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700"
            >
              {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12 text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#04913c]" />
            Loading attendance history...
          </div>
        ) : records.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 py-12 text-center text-sm text-slate-500">
            No attendance records found for this month.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="py-2.5 pr-4">Date</th>
                  <th className="py-2.5 pr-4">Punch In</th>
                  <th className="py-2.5 pr-4">Punch Out</th>
                  <th className="py-2.5 pr-4">Working</th>
                  <th className="py-2.5 pr-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.map((r, i) => (
                  <tr key={r.id || i} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-4 font-semibold text-slate-900">
                      {r.date ? new Date(r.date).toLocaleDateString('en-IN') : '—'}
                    </td>
                    <td className="py-3 pr-4 text-slate-700">
                      {formatClock(r.punchIn || r.punchInTime || r.checkIn)}
                    </td>
                    <td className="py-3 pr-4 text-slate-700">
                      {formatClock(r.punchOut || r.punchOutTime || r.checkOut)}
                    </td>
                    <td className="py-3 pr-4 text-slate-700">
                      {r.workingHours ? `${Number(r.workingHours).toFixed(1)}h` : '—'}
                    </td>
                    <td className="py-3 pr-4">
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#04913c]">
                        {r.status || 'PRESENT'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
