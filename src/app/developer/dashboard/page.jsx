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
import {
  Badge,
  Card,
  CardHeader,
  EmptyState,
  LoadingState,
  Page,
  StatCard,
  StatusBadge,
  btn,
  fmtDate,
  pretty,
} from '@/components/developer/ui';
import {
  devApiGet,
  devApiPost,
  extractList,
  monthDateRange,
  normalizeAttendanceMe,
} from '@/lib/api/developer-client';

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
      const { dateFrom, dateTo } = monthDateRange(
        now.getMonth() + 1,
        now.getFullYear(),
      );
      const [meRes, attRes, attHistRes, wsRes, tasksRes, projectsRes, issuesRes] =
        await Promise.all([
          devApiGet('/dev-app/me'),
          devApiGet('/attendance/me').catch(() => null),
          devApiGet(
            `/attendance/history?dateFrom=${dateFrom}&dateTo=${dateTo}&limit=31`,
          ).catch(() => ({ items: [] })),
          devApiGet('/dev-app/work-sessions/current').catch(() => null),
          devApiGet('/dev-app/tasks').catch(() => ({ items: [] })),
          devApiGet('/dev-app/projects').catch(() => ({ items: [] })),
          devApiGet('/dev-app/issues').catch(() => ({ items: [] })),
        ]);
      setProfile(meRes);
      setAttendance(normalizeAttendanceMe(attRes));
      setAttendanceHistory(extractList(attHistRes, ['items', 'records', 'data']));
      setWorkSession(wsRes?.session || wsRes || null);
      setTasks(extractList(tasksRes, ['items', 'tasks', 'data']));
      setProjects(extractList(projectsRes, ['items', 'projects', 'data']));
      setIssues(extractList(issuesRes, ['items', 'issues', 'data']));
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

  if (loading) return <LoadingState label="Loading your workspace…" />;

  const fullName = profile
    ? [profile.firstName, profile.lastName].filter(Boolean).join(' ') || 'Developer'
    : 'Developer';
  const wsStatus = String(workSession?.status || 'NONE').toUpperCase();
  const punchInVal = attendance?.punchInTime;
  const punchOutVal = attendance?.punchOutTime;
  const punchedIn = Boolean(attendance?.isPunchedIn);
  const checkedOut = Boolean(attendance?.isCheckedOut);
  const onBreak = Boolean(attendance?.isOnBreak);
  const openTasks = tasks.filter((t) => !['COMPLETED', 'DONE'].includes(String(t.status).toUpperCase()));
  const doneTasks = tasks.length - openTasks.length;
  const donePct = tasks.length ? Math.round((doneTasks / tasks.length) * 100) : 0;
  const attLabel = checkedOut ? 'Punched Out' : onBreak ? 'On Break' : punchedIn ? 'Punched In' : 'Not Punched In';
  const attTone = checkedOut ? 'slate' : onBreak ? 'amber' : punchedIn ? 'emerald' : 'rose';
  const wsRunning = wsStatus === 'ACTIVE' || wsStatus === 'WORKING';

  return (
    <Page>
      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span className="flex-1">{error}</span>
          <button type="button" onClick={loadHome} className="text-xs font-semibold underline">
            Retry
          </button>
        </div>
      )}

      {/* Greeting */}
      <Card className="relative overflow-hidden p-6">
        <div aria-hidden className="absolute inset-y-0 left-0 w-1 bg-emerald-600" />
        <div
          aria-hidden
          className="pointer-events-none absolute -top-20 -right-16 size-60 rounded-full bg-emerald-100/70 blur-2xl"
        />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-emerald-600">{getGreeting()} 👋</p>
            <h2 className="mt-0.5 text-2xl font-bold tracking-tight text-slate-900">{fullName}</h2>
            <p className="mt-1 text-sm text-slate-500">
              {profile?.designation?.name || 'Developer'} · {profile?.department?.name || 'Development Department'}
              {profile?.employeeCode ? ` · ${profile.employeeCode}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge tone={attTone} dot>
              {attLabel}
            </Badge>
            <button type="button" onClick={loadHome} className={btn.ghost}>
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
          </div>
        </div>
      </Card>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Open Tasks" value={openTasks.length} icon={CheckSquare} href="/developer/tasks" hint={`${doneTasks} completed`} />
        <StatCard label="Projects" value={projects.length} icon={FolderKanban} tone="sky" href="/developer/projects" hint="Assigned to you" />
        <StatCard label="Issues & Bugs" value={issues.length} icon={Bug} tone="amber" href="/developer/issues" hint="Reported" />
        <StatCard label="Task Progress" value={`${donePct}%`} icon={CheckCircle2} tone="violet" hint={`${doneTasks} of ${tasks.length} done`} />
      </div>

      {/* Attendance + Work session */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader
            icon={CalendarCheck2}
            title="Today's Attendance"
            subtitle={new Date().toLocaleDateString('en-IN', { weekday: 'long', day: '2-digit', month: 'short' })}
            action={<Badge tone={attTone} dot>{attLabel}</Badge>}
          />
          <div className="space-y-4 p-5">
            <div className="grid grid-cols-2 divide-x divide-slate-100 rounded-lg border border-slate-100 bg-slate-50/60 py-3 text-center">
              <div>
                <div className="text-[11px] font-medium text-slate-500">Punch In</div>
                <div className="mt-0.5 text-lg font-bold text-slate-900">{formatClock(punchInVal)}</div>
              </div>
              <div>
                <div className="text-[11px] font-medium text-slate-500">Punch Out</div>
                <div className="mt-0.5 text-lg font-bold text-slate-900">{formatClock(punchOutVal)}</div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {!punchedIn && (
                <button type="button" disabled={punchBusy} onClick={() => handlePunch('check-in')} className={`${btn.primary} flex-1 py-2.5`}>
                  {punchBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
                  Punch In
                </button>
              )}
              {punchedIn && !checkedOut && (
                <>
                  <button type="button" disabled={punchBusy} onClick={() => handleBreak(onBreak ? 'end' : 'start')} className={`${btn.warn} py-2.5`}>
                    <Coffee className="h-4 w-4" />
                    {onBreak ? 'End Break' : 'Start Break'}
                  </button>
                  <button type="button" disabled={punchBusy} onClick={() => handlePunch('check-out')} className={`${btn.danger} flex-1 py-2.5`}>
                    <LogOut className="h-4 w-4" />
                    Punch Out
                  </button>
                </>
              )}
              {checkedOut && (
                <div className="w-full rounded-lg bg-emerald-50 py-2.5 text-center text-xs font-semibold text-emerald-700">
                  ✓ Attendance completed for today
                </div>
              )}
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader
            icon={Clock}
            title="Work Session"
            subtitle={workSession?.startedAt ? `Started at ${formatClock(workSession.startedAt)}` : 'Track your active development time'}
            action={
              <Badge tone={wsRunning ? 'emerald' : wsStatus === 'PAUSED' ? 'amber' : 'slate'} dot>
                {wsStatus === 'NONE' ? 'Not Started' : pretty(wsStatus)}
              </Badge>
            }
          />
          <div className="flex min-h-[152px] flex-col justify-end gap-2 p-5">
            {(wsStatus === 'NONE' || wsStatus === 'COMPLETED') && (
              <>
                <p className="mb-auto text-sm text-slate-500">
                  No session running. Start one when you begin working so your hours are logged.
                </p>
                <button type="button" disabled={sessionBusy} onClick={() => handleWorkAction('start')} className={`${btn.primary} w-full py-2.5`}>
                  <Play className="h-4 w-4" />
                  Start Work Session
                </button>
              </>
            )}
            {wsRunning && (
              <div className="flex gap-2">
                <button type="button" disabled={sessionBusy} onClick={() => handleWorkAction('pause')} className={`${btn.warn} flex-1 py-2.5`}>
                  <Pause className="h-4 w-4" />
                  Pause
                </button>
                <button type="button" disabled={sessionBusy} onClick={() => handleWorkAction('complete')} className={`${btn.dark} flex-1 py-2.5`}>
                  <Square className="h-4 w-4" />
                  Complete
                </button>
              </div>
            )}
            {wsStatus === 'PAUSED' && (
              <div className="flex gap-2">
                <button type="button" disabled={sessionBusy} onClick={() => handleWorkAction('resume')} className={`${btn.primary} flex-1 py-2.5`}>
                  <Play className="h-4 w-4" />
                  Resume
                </button>
                <button type="button" disabled={sessionBusy} onClick={() => handleWorkAction('complete')} className={`${btn.dark} flex-1 py-2.5`}>
                  <CheckCircle2 className="h-4 w-4" />
                  Complete
                </button>
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Lists */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Recent Tasks"
            action={<Link href="/developer/tasks" className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:underline">See all <ArrowRight className="h-3 w-3" /></Link>}
          />
          {tasks.length === 0 ? (
            <EmptyState icon={CheckSquare} title="No tasks yet" text="Tasks assigned to you will show up here." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {tasks.slice(0, 5).map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">{t.title}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {t.project?.name || 'General'} · Due {fmtDate(t.dueDate)}
                    </p>
                  </div>
                  <StatusBadge status={t.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader
            title="Attendance Log"
            action={<Link href="/developer/attendance" className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:underline">See all <ArrowRight className="h-3 w-3" /></Link>}
          />
          {attendanceHistory.length === 0 ? (
            <EmptyState icon={CalendarCheck2} title="No records this month" text="Your punches will be listed here." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {attendanceHistory.slice(0, 5).map((row, idx) => (
                <li key={row.id || idx} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{row.date ? fmtDate(row.date) : 'Today'}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      In {formatClock(row.punchInTime || row.checkIn || row.punchIn)} · Out{' '}
                      {formatClock(row.punchOutTime || row.checkOut || row.punchOut)}
                    </p>
                  </div>
                  <StatusBadge status={row.status || 'PRESENT'} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </Page>
  );
}
