'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  Bug,
  CalendarCheck2,
  CheckCircle2,
  CheckSquare,
  Clock,
  Coffee,
  FolderKanban,
  Loader2,
  LogIn,
  LogOut,
  Pause,
  Play,
  RefreshCw,
  Square,
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { devApiGet, devApiPost } from '@/lib/api/developer-client';

function getGreeting() {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good Morning';
  if (hr < 17) return 'Good Afternoon';
  return 'Good Evening';
}

function formatClock(val) {
  if (!val) return '--:--';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function getBrowserLocation() {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Location is required by the browser to punch attendance.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        }),
      () =>
        reject(
          new Error('Please allow browser location access to record Punch In / Punch Out.'),
        ),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  });
}

export default function DeveloperHomePage() {
  const [profile, setProfile] = useState(null);
  const [attendance, setAttendance] = useState(null);
  const [attendanceHistory, setAttendanceHistory] = useState([]);
  const [workSession, setWorkSession] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [punchBusy, setPunchBusy] = useState(false);
  const [sessionBusy, setSessionBusy] = useState(false);
  const [error, setError] = useState('');

  const loadHome = useCallback(async () => {
    setLoading(true);
    setError('');
    const now = new Date();
    try {
      const [meRes, attRes, attHistRes, wsRes, tasksRes, projectsRes, issuesRes] =
        await Promise.all([
          devApiGet('/dev-app/me'),
          devApiGet('/attendance/me').catch(() => null),
          devApiGet(
            `/attendance/history?month=${now.getMonth() + 1}&year=${now.getFullYear()}`,
          ).catch(() => ({ items: [] })),
          devApiGet('/dev-app/work-sessions/current').catch(() => null),
          devApiGet('/dev-app/tasks').catch(() => ({ items: [] })),
          devApiGet('/dev-app/projects').catch(() => ({ items: [] })),
          devApiGet('/dev-app/issues').catch(() => ({ items: [] })),
        ]);
      setProfile(meRes);
      setAttendance(attRes?.attendance || attRes || null);
      const histList = Array.isArray(attHistRes?.records)
        ? attHistRes.records
        : Array.isArray(attHistRes?.items)
          ? attHistRes.items
          : Array.isArray(attHistRes)
            ? attHistRes
            : [];
      setAttendanceHistory(histList);
      setWorkSession(wsRes?.session || wsRes || null);
      setTasks(Array.isArray(tasksRes?.items) ? tasksRes.items : Array.isArray(tasksRes) ? tasksRes : []);
      setProjects(Array.isArray(projectsRes?.items) ? projectsRes.items : Array.isArray(projectsRes) ? projectsRes : []);
      setIssues(Array.isArray(issuesRes?.items) ? issuesRes.items : Array.isArray(issuesRes) ? issuesRes : []);
    } catch (err) {
      setError(err?.message || 'Unable to load Developer Home.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHome();
  }, [loadHome]);

  const handlePunch = async (type) => {
    if (
      type === 'check-out' &&
      !window.confirm(
        'Are you sure you want to Punch Out? This will finalize your attendance for today.',
      )
    ) {
      return;
    }
    setPunchBusy(true);
    try {
      const coords = await getBrowserLocation();
      await devApiPost(`/attendance/${type}`, coords);
      toast.success(
        type === 'check-in' ? 'Punched In successfully' : 'Punched Out successfully',
      );
      await loadHome();
    } catch (err) {
      toast.error(err?.message || 'Unable to record attendance');
    } finally {
      setPunchBusy(false);
    }
  };

  const handleBreak = async (action) => {
    setPunchBusy(true);
    try {
      await devApiPost(`/attendance/break/${action}`, {});
      toast.success(action === 'start' ? 'Break started' : 'Break ended');
      await loadHome();
    } catch (err) {
      toast.error(err?.message || 'Unable to update break');
    } finally {
      setPunchBusy(false);
    }
  };

  const handleWorkAction = async (action) => {
    setSessionBusy(true);
    try {
      await devApiPost(`/dev-app/work-sessions/${action}`, {});
      toast.success(`Work session ${action}ed`);
      await loadHome();
    } catch (err) {
      toast.error(err?.message || `Could not ${action} work session`);
    } finally {
      setSessionBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#04913c]" />
        Loading Home...
      </div>
    );
  }

  const fullName = profile
    ? [profile.firstName, profile.lastName].filter(Boolean).join(' ') || 'Developer'
    : 'Developer';
  const wsStatus = String(workSession?.status || 'NONE').toUpperCase();

  const punchInVal = attendance?.punchInTime || attendance?.checkIn || attendance?.punchIn;
  const punchOutVal = attendance?.punchOutTime || attendance?.checkOut || attendance?.punchOut;
  const punchedIn = Boolean(punchInVal);
  const checkedOut = Boolean(punchOutVal);
  const onBreak = Boolean(attendance?.onBreak || attendance?.activeBreak);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Home Greeting Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-gradient-to-r from-[#04913c] to-[#0b7a36] p-6 text-white shadow-sm">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-100">
            {getGreeting()}
          </p>
          <h2 className="mt-1 text-2xl font-bold">{fullName}</h2>
          <p className="mt-1 text-xs text-emerald-100">
            {profile?.designation?.name || 'Developer'} • {profile?.department?.name || 'Development Department'} • {profile?.employeeCode || ''}
          </p>
        </div>
        <button
          type="button"
          onClick={loadHome}
          className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-xs hover:bg-white/25"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>

      {/* Punch In / Punch Out & Work Session Cards */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Punch In / Out Attendance Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-[#04913c]">
                <CalendarCheck2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Today&apos;s Attendance</h3>
                <p className="text-xs text-slate-500">
                  {new Date().toLocaleDateString('en-IN', {
                    weekday: 'short',
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                </p>
              </div>
            </div>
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

          <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 text-center">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Punch In
              </div>
              <div className="mt-0.5 text-base font-bold text-slate-900">
                {formatClock(punchInVal)}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Punch Out
              </div>
              <div className="mt-0.5 text-base font-bold text-slate-900">
                {formatClock(punchOutVal)}
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {!punchedIn && (
              <button
                type="button"
                disabled={punchBusy}
                onClick={() => handlePunch('check-in')}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#04913c] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#037831] disabled:opacity-50"
              >
                {punchBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
                Punch In
              </button>
            )}
            {punchedIn && !checkedOut && (
              <>
                {!onBreak ? (
                  <button
                    type="button"
                    disabled={punchBusy}
                    onClick={() => handleBreak('start')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                  >
                    <Coffee className="h-4 w-4" />
                    Start Break
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={punchBusy}
                    onClick={() => handleBreak('end')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-amber-700"
                  >
                    <Coffee className="h-4 w-4" />
                    End Break
                  </button>
                )}
                <button
                  type="button"
                  disabled={punchBusy}
                  onClick={() => handlePunch('check-out')}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                >
                  <LogOut className="h-4 w-4 text-white" />
                  Punch Out
                </button>
              </>
            )}
            {checkedOut && (
              <div className="w-full rounded-xl bg-emerald-50 py-2 text-center text-xs font-semibold text-[#04913c]">
                Attendance completed for today
              </div>
            )}
          </div>
        </div>

        {/* Work Session Card */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-[#04913c]">
                <Clock className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Work Session</h3>
                <p className="text-xs text-slate-500">
                  {workSession?.startedAt
                    ? `Started at ${formatClock(workSession.startedAt)}`
                    : 'Start your work session to track active development time'}
                </p>
              </div>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                wsStatus === 'ACTIVE' || wsStatus === 'WORKING'
                  ? 'bg-emerald-100 text-emerald-700'
                  : wsStatus === 'PAUSED'
                    ? 'bg-amber-100 text-amber-700'
                    : 'bg-slate-100 text-slate-600'
              }`}
            >
              {wsStatus === 'NONE' ? 'Not Started' : wsStatus}
            </span>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 pt-2">
            {(wsStatus === 'NONE' || wsStatus === 'COMPLETED') && (
              <button
                type="button"
                disabled={sessionBusy}
                onClick={() => handleWorkAction('start')}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#04913c] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#037831] disabled:opacity-50"
              >
                <Play className="h-4 w-4 text-white" />
                Start Work Session
              </button>
            )}
            {(wsStatus === 'ACTIVE' || wsStatus === 'WORKING') && (
              <>
                <button
                  type="button"
                  disabled={sessionBusy}
                  onClick={() => handleWorkAction('pause')}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                >
                  <Pause className="h-4 w-4" />
                  Pause Work
                </button>
                <button
                  type="button"
                  disabled={sessionBusy}
                  onClick={() => handleWorkAction('complete')}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <Square className="h-4 w-4" />
                  Complete Work
                </button>
              </>
            )}
            {wsStatus === 'PAUSED' && (
              <>
                <button
                  type="button"
                  disabled={sessionBusy}
                  onClick={() => handleWorkAction('resume')}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#04913c] px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-[#037831]"
                >
                  <Play className="h-4 w-4" />
                  Resume Work
                </button>
                <button
                  type="button"
                  disabled={sessionBusy}
                  onClick={() => handleWorkAction('complete')}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Complete Work
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Link
          href="/developer/tasks"
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-emerald-400"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>My Tasks</span>
            <CheckSquare className="h-4 w-4 text-[#04913c]" />
          </div>
          <div className="mt-2 text-3xl font-bold text-slate-900">{tasks.length}</div>
          <div className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#04913c]">
            View Tasks <ArrowRight className="h-3 w-3" />
          </div>
        </Link>

        <Link
          href="/developer/projects"
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-emerald-400"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Assigned Projects</span>
            <FolderKanban className="h-4 w-4 text-[#04913c]" />
          </div>
          <div className="mt-2 text-3xl font-bold text-slate-900">{projects.length}</div>
          <div className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#04913c]">
            Open Projects <ArrowRight className="h-3 w-3" />
          </div>
        </Link>

        <Link
          href="/developer/issues"
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-emerald-400"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Issues &amp; Bugs</span>
            <Bug className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 text-3xl font-bold text-slate-900">{issues.length}</div>
          <div className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#04913c]">
            View Issues <ArrowRight className="h-3 w-3" />
          </div>
        </Link>
      </div>

      {/* Recent Attendance Log & Recent Tasks */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">My Attendance Log</h3>
            <Link href="/developer/attendance" className="text-xs font-semibold text-[#04913c] hover:underline">
              See all
            </Link>
          </div>
          {attendanceHistory.length === 0 ? (
            <p className="text-xs text-slate-500">No attendance records for this month yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {attendanceHistory.slice(0, 5).map((row, idx) => (
                <div key={row.id || idx} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <div className="font-semibold text-slate-900">
                      {row.date
                        ? new Date(row.date).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })
                        : 'Today'}
                    </div>
                    <div className="text-xs text-slate-500">
                      In: {formatClock(row.punchInTime || row.checkIn || row.punchIn)} • Out:{' '}
                      {formatClock(row.punchOutTime || row.checkOut || row.punchOut)}
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#04913c]">
                    {row.status || 'PRESENT'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Recent Tasks</h3>
            <Link href="/developer/tasks" className="text-xs font-semibold text-[#04913c] hover:underline">
              See all
            </Link>
          </div>
          {tasks.length === 0 ? (
            <p className="text-xs text-slate-500">No tasks assigned yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {tasks.slice(0, 5).map((t) => (
                <div key={t.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div className="min-w-0 pr-3">
                    <div className="truncate font-semibold text-slate-900">{t.title}</div>
                    <div className="text-xs text-slate-500">
                      {t.project?.name || 'General'} • {t.priority || 'MEDIUM'}
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                    {t.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
