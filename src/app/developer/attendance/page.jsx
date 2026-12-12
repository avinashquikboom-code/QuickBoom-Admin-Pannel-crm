'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CalendarCheck2, Loader2, LogIn, LogOut } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { devApiGet, devApiPost } from '@/lib/api/developer-client';

function formatClock(val) {
  if (!val) return '--:--';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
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
      const [meRes, histRes] = await Promise.all([
        devApiGet('/attendance/me').catch(() => null),
        devApiGet(`/attendance/history?month=${month}&year=${year}`).catch(() => ({
          items: [],
        })),
      ]);
      setToday(meRes?.attendance || meRes || null);
      const list = Array.isArray(histRes?.records)
        ? histRes.records
        : Array.isArray(histRes?.items)
          ? histRes.items
          : Array.isArray(histRes)
            ? histRes
            : [];
      setRecords(list);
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

  const punchInVal = today?.punchInTime || today?.checkIn || today?.punchIn;
  const punchOutVal = today?.punchOutTime || today?.checkOut || today?.punchOut;
  const punchedIn = Boolean(punchInVal);
  const checkedOut = Boolean(punchOutVal);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Today Card */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-[#04913c]">
            <CalendarCheck2 className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Today&apos;s Attendance</h2>
            <p className="text-xs text-slate-500">
              Punch In: <strong>{formatClock(punchInVal)}</strong> • Punch Out:{' '}
              <strong>{formatClock(punchOutVal)}</strong>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!punchedIn && (
            <button
              type="button"
              disabled={busy}
              onClick={() => handlePunch('check-in')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#04913c] px-4 py-2 text-xs font-semibold text-white hover:bg-[#037831] disabled:opacity-50"
            >
              <LogIn className="h-4 w-4 text-white" />
              Punch In
            </button>
          )}
          {punchedIn && !checkedOut && (
            <button
              type="button"
              disabled={busy}
              onClick={() => handlePunch('check-out')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
            >
              <LogOut className="h-4 w-4 text-white" />
              Punch Out
            </button>
          )}
        </div>
      </div>

      {/* Filter + History */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-slate-900">My Attendance Log</h3>
          <div className="flex items-center gap-2">
            <select
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700"
            >
              {[
                'January', 'February', 'March', 'April', 'May', 'June',
                'July', 'August', 'September', 'October', 'November', 'December',
              ].map((m, i) => (
                <option key={m} value={i + 1}>
                  {m}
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
          <div className="flex items-center justify-center py-14 text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#04913c]" />
            Loading attendance history...
          </div>
        ) : records.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">
            No attendance records found for this month.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Punch In</th>
                  <th className="px-4 py-3">Punch Out</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.map((r, idx) => (
                  <tr key={r.id || idx}>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {r.date
                        ? new Date(r.date).toLocaleDateString('en-IN', {
                            weekday: 'short',
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })
                        : '—'}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {formatClock(r.punchInTime || r.checkIn || r.punchIn)}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {formatClock(r.punchOutTime || r.checkOut || r.punchOut)}
                    </td>
                    <td className="px-4 py-3">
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
