'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  BarChart3,
  Bug,
  CalendarCheck2,
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  Clock,
  Coffee,
  FolderKanban,
  History,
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
  Avatar,
  Badge,
  Card,
  CardHeader,
  EmptyState,
  Page,
  StatusBadge,
  btn,
  fmtDate,
  pretty,
  priorityTone,
} from '@/components/developer/ui';
import {
  devApiGet,
  devApiPost,
  extractList,
  monthDateRange,
  normalizeAttendanceMe,
} from '@/lib/api/developer-client';
import { useWorkSession } from '@/components/developer/WorkSessionContext';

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

function formatDuration(seconds = 0) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, '0')).join(':');
}

function computeSessionSeconds(ws, nowMs) {
  if (!ws) return 0;
  const status = String(ws.status || '').toUpperCase();
  const base = Number(ws.accumulatedSeconds ?? ws.elapsedSeconds ?? ws.totalSeconds ?? 0);
  if (status !== 'ACTIVE' && status !== 'WORKING') {
    if (base > 0) return base;
    if (typeof ws.durationMinutes === 'number') return ws.durationMinutes * 60;
    return 0;
  }
  const anchor = ws.lastResumedAt || ws.startedAt;
  if (anchor) {
    const startMs = new Date(anchor).getTime();
    if (!Number.isNaN(startMs)) {
      const elapsedSinceAnchor = Math.max(0, Math.floor((nowMs - startMs) / 1000));
      return ws.lastResumedAt ? base + elapsedSinceAnchor : Math.max(base, elapsedSinceAnchor);
    }
  }
  return base;
}

function computeAttendanceDuration(punchInTime, punchOutTime, nowMs) {
  if (!punchInTime) return null;
  const start = new Date(punchInTime).getTime();
  if (Number.isNaN(start)) return null;
  const end = punchOutTime ? new Date(punchOutTime).getTime() : nowMs;
  if (Number.isNaN(end) || end <= start) return '00:00:00';
  return formatDuration(Math.floor((end - start) / 1000));
}

function getRemainingDaysLabel(dueDate) {
  if (!dueDate) return { label: 'No due date', overdue: false };
  const due = new Date(dueDate);
  if (Number.isNaN(due.getTime())) return { label: '—', overdue: false };
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const dueDay = new Date(due);
  dueDay.setHours(0, 0, 0, 0);
  const diffDays = Math.round((dueDay.getTime() - today.getTime()) / 86400000);
  if (diffDays < 0) return { label: `${Math.abs(diffDays)}d overdue`, overdue: true };
  if (diffDays === 0) return { label: 'Due today', overdue: false };
  if (diffDays === 1) return { label: '1d left', overdue: false };
  return { label: `${diffDays}d left`, overdue: false };
}

function getWeekStart(date = new Date()) {
  const d = new Date(date);
  const day = d.getDay();
  const diff = (day === 0 ? -6 : 1) - day; // Monday start
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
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

function DashboardSkeleton() {
  return (
    <Page>
      <div className="h-32 animate-pulse rounded-xl border border-slate-200 bg-white p-6" />
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 md:grid-cols-3 lg:[grid-template-columns:repeat(5,minmax(0,1fr))]">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-2">
        <div className="h-52 animate-pulse rounded-xl border border-slate-200 bg-white" />
        <div className="h-52 animate-pulse rounded-xl border border-slate-200 bg-white" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:gap-5 md:grid-cols-2 xl:grid-cols-3">
        <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
        <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
        <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
      </div>
    </Page>
  );
}

export default function DeveloperHomePage() {
  const {
    session: workSession,
    history: workSessionHistory,
    status: wsStatus,
    isRunning: wsRunning,
    busy: sessionBusy,
    formattedWorkTime: liveSessionDuration,
    refresh: refreshWorkSession,
    performAction: performWorkAction,
  } = useWorkSession();

  const [profile, setProfile] = useState(null);
  const [attendance, setAttendance] = useState(null);
  const [attendanceHistory, setAttendanceHistory] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [issues, setIssues] = useState([]);
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [punchBusy, setPunchBusy] = useState(false);
  const [error, setError] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());

  const loadHome = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');
    const now = new Date();
    try {
      const { dateFrom, dateTo } = monthDateRange(
        now.getMonth() + 1,
        now.getFullYear(),
      );
      const [
        meRes,
        attRes,
        attHistRes,
        tasksRes,
        projectsRes,
        issuesRes,
        actRes,
      ] = await Promise.all([
        devApiGet('/dev-app/me'),
        devApiGet('/attendance/me').catch(() => null),
        devApiGet(
          `/attendance/history?dateFrom=${dateFrom}&dateTo=${dateTo}&limit=31`,
        ).catch(() => ({ items: [] })),
        devApiGet('/dev-app/tasks').catch(() => ({ items: [] })),
        devApiGet('/dev-app/projects').catch(() => ({ items: [] })),
        devApiGet('/dev-app/issues').catch(() => ({ items: [] })),
        devApiGet('/dev-app/activity').catch(() => ({ items: [] })),
      ]);
      setProfile(meRes);
      setAttendance(normalizeAttendanceMe(attRes));
      setAttendanceHistory(extractList(attHistRes, ['items', 'records', 'data']));
      setTasks(extractList(tasksRes, ['items', 'tasks', 'data']));
      setProjects(extractList(projectsRes, ['items', 'projects', 'data']));
      setIssues(extractList(issuesRes, ['items', 'issues', 'data']));
      setActivities(extractList(actRes, ['items', 'activities', 'data']));
      if (isRefresh) await refreshWorkSession();
    } catch (err) {
      setError(err?.message || 'Unable to load Developer Dashboard.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [refreshWorkSession]);

  useEffect(() => {
    loadHome(false);
  }, [loadHome]);

  const punchedIn = Boolean(attendance?.isPunchedIn);
  const checkedOut = Boolean(attendance?.isCheckedOut);

  useEffect(() => {
    if (!(punchedIn && !checkedOut)) return undefined;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [punchedIn, checkedOut]);

  const handlePunch = async (type) => {
    if (punchBusy) return;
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
      await loadHome(true);
    } catch (err) {
      toast.error(err?.message || 'Unable to record attendance');
    } finally {
      setPunchBusy(false);
    }
  };

  const handleBreak = async (action) => {
    if (punchBusy) return;
    setPunchBusy(true);
    try {
      await devApiPost(`/attendance/break/${action}`, {});
      toast.success(action === 'start' ? 'Break started' : 'Break ended');
      await loadHome(true);
    } catch (err) {
      toast.error(err?.message || 'Unable to update break');
    } finally {
      setPunchBusy(false);
    }
  };

  const handleWorkAction = async (action) => {
    await performWorkAction(action);
  };

  const kpis = useMemo(() => {
    const taskCounts = { total: tasks.length, completed: 0, inProgress: 0, pending: 0, blocked: 0 };
    for (const t of tasks) {
      const s = String(t.status || '').toUpperCase();
      if (s === 'COMPLETED' || s === 'DONE') taskCounts.completed++;
      else if (s === 'IN_PROGRESS') taskCounts.inProgress++;
      else if (s === 'BLOCKED') taskCounts.blocked++;
      else taskCounts.pending++;
    }
    const taskCompletionPct = taskCounts.total ? Math.round((taskCounts.completed / taskCounts.total) * 100) : 0;

    const issueCounts = { total: issues.length, open: 0, inProgress: 0, resolved: 0 };
    for (const iss of issues) {
      const s = String(iss.status || '').toUpperCase();
      if (s === 'RESOLVED' || s === 'CLOSED') issueCounts.resolved++;
      else if (s === 'IN_PROGRESS' || s === 'UNDER_REVIEW') issueCounts.inProgress++;
      else issueCounts.open++;
    }
    const issueResolutionPct = issueCounts.total ? Math.round((issueCounts.resolved / issueCounts.total) * 100) : 0;

    const projectCounts = { total: projects.length, active: 0, onHold: 0, completed: 0 };
    for (const p of projects) {
      const s = String(p.status || '').toUpperCase();
      if (s === 'COMPLETED' || s === 'DONE') projectCounts.completed++;
      else if (s === 'ON_HOLD' || s === 'PAUSED') projectCounts.onHold++;
      else projectCounts.active++;
    }

    const weekStart = getWeekStart();
    const tasksCompletedThisWeek = tasks.filter((t) => {
      const s = String(t.status || '').toUpperCase();
      if (s !== 'COMPLETED' && s !== 'DONE') return false;
      const d = new Date(t.completedAt || t.updatedAt || t.createdAt);
      return !Number.isNaN(d.getTime()) && d >= weekStart;
    }).length;
    const issuesReportedThisWeek = issues.filter((i) => {
      const d = new Date(i.createdAt || i.reportedAt);
      return !Number.isNaN(d.getTime()) && d >= weekStart;
    }).length;
    const issuesResolvedThisWeek = issues.filter((i) => {
      const s = String(i.status || '').toUpperCase();
      if (s !== 'RESOLVED' && s !== 'CLOSED') return false;
      const d = new Date(i.resolvedAt || i.updatedAt || i.createdAt);
      return !Number.isNaN(d.getTime()) && d >= weekStart;
    }).length;

    return {
      taskCounts,
      taskCompletionPct,
      issueCounts,
      issueResolutionPct,
      projectCounts,
      weekly: {
        tasksCompletedThisWeek,
        issuesReportedThisWeek,
        issuesResolvedThisWeek,
      },
    };
  }, [tasks, issues, projects]);

  const upcomingDeadlines = useMemo(() => {
    return tasks
      .filter((t) => t.dueDate && !['COMPLETED', 'DONE', 'CANCELLED'].includes(String(t.status).toUpperCase()))
      .slice()
      .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())
      .slice(0, 5);
  }, [tasks]);

  const recentProjects = useMemo(() => {
    return projects
      .slice()
      .sort((a, b) => new Date(b.updatedAt || b.createdAt || 0).getTime() - new Date(a.updatedAt || a.createdAt || 0).getTime())
      .slice(0, 5);
  }, [projects]);

  const recentIssues = useMemo(() => {
    return issues
      .slice()
      .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
      .slice(0, 5);
  }, [issues]);

  if (loading) return <DashboardSkeleton />;

  const fullName = profile
    ? [profile.firstName, profile.lastName].filter(Boolean).join(' ') || profile.email || 'Developer'
    : 'Developer';
  const punchInVal = attendance?.punchInTime;
  const punchOutVal = attendance?.punchOutTime;
  const onBreak = Boolean(attendance?.isOnBreak);
  const attLabel = checkedOut ? 'Punched Out' : onBreak ? 'On Break' : punchedIn ? 'Punched In' : 'Not Punched In';
  const attTone = checkedOut ? 'slate' : onBreak ? 'amber' : punchedIn ? 'emerald' : 'rose';
  const attDuration = computeAttendanceDuration(punchInVal, punchOutVal, nowMs);

  return (
    <Page>
      {error && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span className="min-w-0 flex-1">{error}</span>
          <button type="button" onClick={() => loadHome(true)} className="text-xs font-semibold underline">
            Retry
          </button>
        </div>
      )}

      {/* 1. Welcome Banner */}
      <Card className="relative overflow-hidden p-4 sm:p-6">
        <div aria-hidden className="absolute inset-y-0 left-0 w-1.5 bg-emerald-600" />
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <Avatar name={fullName} size="lg" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                {getGreeting()}
              </p>
              <h2 className="mt-0.5 break-words text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                {fullName}
              </h2>
              <p className="mt-0.5 break-words text-sm text-slate-600">
                {profile?.designation?.name || 'Developer'} · {profile?.department?.name || 'Development Department'}
                {profile?.employeeCode ? ` · ID: ${profile.employeeCode}` : ''}
              </p>
              {punchedIn && (
                <p className="mt-1 text-xs font-medium text-slate-500">
                  Punched in at <span className="font-mono text-slate-800">{formatClock(punchInVal)}</span>
                  {attDuration ? (
                    <>
                      {' '}· Duration <span className="font-mono font-semibold text-emerald-700">{attDuration}</span>
                    </>
                  ) : null}
                </p>
              )}
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2.5 [&>button]:max-sm:flex-1">
            <Badge tone={attTone} dot>
              {attLabel}
            </Badge>
            {!punchedIn && (
              <button type="button" disabled={punchBusy} onClick={() => handlePunch('check-in')} className={btn.primary}>
                {punchBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LogIn className="h-3.5 w-3.5" />}
                Punch In
              </button>
            )}
            {punchedIn && !checkedOut && (
              <button type="button" disabled={punchBusy} onClick={() => handlePunch('check-out')} className={btn.danger}>
                {punchBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LogOut className="h-3.5 w-3.5" />}
                Punch Out
              </button>
            )}
            <button type="button" disabled={refreshing} onClick={() => loadHome(true)} className={btn.ghost}>
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>
      </Card>

      {/* 2. Five KPI Cards */}
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 md:grid-cols-3 lg:[grid-template-columns:repeat(5,minmax(0,1fr))]">
        <Link href="/developer/tasks" className="block min-w-0">
          <Card className="flex h-full min-w-0 flex-col justify-between p-3.5 transition hover:border-emerald-300 hover:shadow-md">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[11px] font-semibold uppercase tracking-wide text-slate-500">My Tasks</span>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                  <CheckSquare className="h-3.5 w-3.5" />
                </span>
              </div>
              <div className="mt-1.5 text-2xl font-bold text-slate-900">{kpis.taskCounts.total}</div>
            </div>
            <div className="mt-2 flex flex-wrap gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
              <span>Done: <strong className="text-emerald-700">{kpis.taskCounts.completed}</strong></span>
              <span>Active: <strong className="text-sky-700">{kpis.taskCounts.inProgress}</strong></span>
              <span>Pending: <strong className="text-amber-700">{kpis.taskCounts.pending}</strong></span>
              <span>Blocked: <strong className="text-rose-700">{kpis.taskCounts.blocked}</strong></span>
            </div>
          </Card>
        </Link>

        <Link href="/developer/issues" className="block min-w-0">
          <Card className="flex h-full min-w-0 flex-col justify-between p-3.5 transition hover:border-amber-300 hover:shadow-md">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[11px] font-semibold uppercase tracking-wide text-slate-500">Issues & Bugs</span>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                  <Bug className="h-3.5 w-3.5" />
                </span>
              </div>
              <div className="mt-1.5 text-2xl font-bold text-slate-900">{kpis.issueCounts.total}</div>
            </div>
            <div className="mt-2 flex flex-wrap gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
              <span>Open: <strong className="text-rose-700">{kpis.issueCounts.open}</strong></span>
              <span>Active: <strong className="text-amber-700">{kpis.issueCounts.inProgress}</strong></span>
              <span>Resolved: <strong className="text-emerald-700">{kpis.issueCounts.resolved}</strong></span>
            </div>
          </Card>
        </Link>

        <Link href="/developer/projects" className="block min-w-0">
          <Card className="flex h-full min-w-0 flex-col justify-between p-3.5 transition hover:border-sky-300 hover:shadow-md">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[11px] font-semibold uppercase tracking-wide text-slate-500">Projects</span>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
                  <FolderKanban className="h-3.5 w-3.5" />
                </span>
              </div>
              <div className="mt-1.5 text-2xl font-bold text-slate-900">{kpis.projectCounts.total}</div>
            </div>
            <div className="mt-2 flex flex-wrap gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
              <span>Active: <strong className="text-emerald-700">{kpis.projectCounts.active}</strong></span>
              <span>Hold: <strong className="text-amber-700">{kpis.projectCounts.onHold}</strong></span>
              <span>Done: <strong className="text-slate-700">{kpis.projectCounts.completed}</strong></span>
            </div>
          </Card>
        </Link>

        <Link href="/developer/tasks" className="block min-w-0">
          <Card className="flex h-full min-w-0 flex-col justify-between p-3.5 transition hover:border-emerald-300 hover:shadow-md">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[11px] font-semibold uppercase tracking-wide text-slate-500">Task Completion</span>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                </span>
              </div>
              <div className="mt-1.5 flex items-baseline justify-between gap-2">
                <span className="text-2xl font-bold text-slate-900">{kpis.taskCompletionPct}%</span>
                <span className="shrink-0 text-xs font-medium text-slate-500">
                  {kpis.taskCounts.completed} / {kpis.taskCounts.total}
                </span>
              </div>
            </div>
            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-emerald-600 transition-all" style={{ width: `${kpis.taskCompletionPct}%` }} />
            </div>
          </Card>
        </Link>

        <Link href="/developer/issues" className="block min-w-0">
          <Card className="flex h-full min-w-0 flex-col justify-between p-3.5 transition hover:border-violet-300 hover:shadow-md">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[11px] font-semibold uppercase tracking-wide text-slate-500">Issue Resolution</span>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
                  <BarChart3 className="h-3.5 w-3.5" />
                </span>
              </div>
              <div className="mt-1.5 flex items-baseline justify-between gap-2">
                <span className="text-2xl font-bold text-slate-900">{kpis.issueResolutionPct}%</span>
                <span className="shrink-0 text-xs font-medium text-slate-500">
                  {kpis.issueCounts.resolved} / {kpis.issueCounts.total}
                </span>
              </div>
            </div>
            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-violet-600 transition-all" style={{ width: `${kpis.issueResolutionPct}%` }} />
            </div>
          </Card>
        </Link>
      </div>

      {/* 3. Today's Attendance + Work Session */}
      <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-2">
        <Card className="flex flex-col">
          <CardHeader
            icon={CalendarCheck2}
            title="Today's Attendance"
            subtitle={new Date().toLocaleDateString('en-IN', { weekday: 'long', day: '2-digit', month: 'short', year: 'numeric' })}
            action={<Badge tone={attTone} dot>{attLabel}</Badge>}
          />
          <div className="flex flex-1 flex-col justify-between gap-4 p-4 sm:p-5">
            <div className="grid grid-cols-3 divide-x divide-slate-200 rounded-lg border border-slate-200 bg-slate-50/70 py-3.5 text-center">
              <div>
                <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Punch In</div>
                <div className="mt-1 font-mono text-base font-bold text-slate-900 sm:text-lg">{formatClock(punchInVal)}</div>
              </div>
              <div>
                <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Punch Out</div>
                <div className="mt-1 font-mono text-base font-bold text-slate-900 sm:text-lg">{formatClock(punchOutVal)}</div>
              </div>
              <div>
                <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Duration</div>
                <div className="mt-1 font-mono text-base font-bold text-emerald-700 sm:text-lg">{attDuration || '--:--:--'}</div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {!punchedIn && (
                <button type="button" disabled={punchBusy} onClick={() => handlePunch('check-in')} className={`${btn.primary} min-h-10 flex-1 py-2`}>
                  {punchBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
                  Punch In
                </button>
              )}
              {punchedIn && !checkedOut && (
                <>
                  <button type="button" disabled={punchBusy} onClick={() => handleBreak(onBreak ? 'end' : 'start')} className={`${btn.warn} min-h-10 flex-1 py-2 sm:flex-initial`}>
                    <Coffee className="h-4 w-4" />
                    {onBreak ? 'End Break' : 'Start Break'}
                  </button>
                  <button type="button" disabled={punchBusy} onClick={() => handlePunch('check-out')} className={`${btn.danger} min-h-10 flex-1 py-2`}>
                    <LogOut className="h-4 w-4" />
                    Punch Out
                  </button>
                </>
              )}
              {checkedOut && (
                <div className="w-full rounded-lg border border-emerald-200 bg-emerald-50 py-2.5 text-center text-xs font-semibold text-emerald-700">
                  Attendance completed for today
                </div>
              )}
            </div>
          </div>
        </Card>

        <Card className="flex flex-col">
          <CardHeader
            icon={Clock}
            title="Work Session"
            subtitle={
              workSession?.project?.name
                ? `${workSession.project.name} · Started ${formatClock(workSession.startTime || workSession.startedAt)}`
                : (workSession?.startTime || workSession?.startedAt)
                  ? `Started at ${formatClock(workSession.startTime || workSession.startedAt)}`
                  : 'Track your active development time'
            }
            action={
              <Badge tone={wsRunning ? 'emerald' : wsStatus === 'PAUSED' ? 'amber' : 'slate'} dot>
                {wsStatus === 'NONE' ? 'Not Started' : pretty(wsStatus)}
              </Badge>
            }
          />
          <div className="flex flex-1 flex-col justify-between gap-4 p-4 sm:p-5">
            <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3.5">
              <div>
                <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Live Session Duration</div>
                <div className="mt-0.5 font-mono text-xl font-bold text-slate-900">{liveSessionDuration}</div>
              </div>
              <Link href="/developer/work-sessions" className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline">
                <History className="h-3.5 w-3.5" />
                History ({workSessionHistory.length})
              </Link>
            </div>

            {(wsStatus === 'NONE' || wsStatus === 'COMPLETED') && (
              <button type="button" disabled={sessionBusy} onClick={() => handleWorkAction('start')} className={`${btn.primary} min-h-10 w-full py-2`}>
                {sessionBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                Start Work Session
              </button>
            )}
            {wsRunning && (
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={sessionBusy} onClick={() => handleWorkAction('pause')} className={`${btn.warn} min-h-10 flex-1 py-2`}>
                  <Pause className="h-4 w-4" />
                  Pause
                </button>
                <button type="button" disabled={sessionBusy} onClick={() => handleWorkAction('complete')} className={`${btn.dark} min-h-10 flex-1 py-2`}>
                  <Square className="h-4 w-4" />
                  Complete Session
                </button>
              </div>
            )}
            {wsStatus === 'PAUSED' && (
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={sessionBusy} onClick={() => handleWorkAction('resume')} className={`${btn.primary} min-h-10 flex-1 py-2`}>
                  <Play className="h-4 w-4" />
                  Resume
                </button>
                <button type="button" disabled={sessionBusy} onClick={() => handleWorkAction('complete')} className={`${btn.dark} min-h-10 flex-1 py-2`}>
                  <CheckCircle2 className="h-4 w-4" />
                  Complete Session
                </button>
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* 4. Upcoming Deadlines + Recent Projects + Recent Issues & Bugs */}
      <div className="grid grid-cols-1 gap-4 sm:gap-5 md:grid-cols-2 xl:grid-cols-3">
        <Card>
          <CardHeader
            icon={CalendarClock}
            title="Upcoming Deadlines"
            subtitle={`${upcomingDeadlines.length} nearest`}
            action={<Link href="/developer/tasks" className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline">See all <ArrowRight className="h-3 w-3" /></Link>}
          />
          {upcomingDeadlines.length === 0 ? (
            <EmptyState icon={CalendarClock} title="No upcoming deadlines" text="Open tasks with due dates appear here." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {upcomingDeadlines.map((t) => {
                const rem = getRemainingDaysLabel(t.dueDate);
                return (
                  <li key={t.id}>
                    <Link href={`/developer/tasks?taskId=${t.id}`} className="flex items-center justify-between gap-2.5 px-5 py-3 transition hover:bg-slate-50/80">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-slate-900">{t.title}</p>
                        <p className="mt-0.5 truncate text-[11px] text-slate-500">
                          {t.project?.name || 'General'} · {fmtDate(t.dueDate)}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <Badge tone={rem.overdue ? 'rose' : 'amber'}>{rem.label}</Badge>
                        {t.priority && <Badge tone={priorityTone(t.priority)}>{pretty(t.priority)}</Badge>}
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader
            icon={FolderKanban}
            title="Recent Projects"
            subtitle={`${projects.length} assigned`}
            action={<Link href="/developer/projects" className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline">See all <ArrowRight className="h-3 w-3" /></Link>}
          />
          {recentProjects.length === 0 ? (
            <EmptyState icon={FolderKanban} title="No projects assigned" text="Assigned projects appear here." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentProjects.map((p) => {
                const pct = Math.min(100, Math.max(0, Number(p.progressPercentage ?? p.completionPercentage ?? 0)));
                return (
                  <li key={p.id}>
                    <Link href={`/developer/projects?projectId=${p.id}`} className="block px-5 py-3 transition hover:bg-slate-50/80">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-slate-900">
                            {p.name}
                            {p.code ? <span className="ml-1.5 font-mono text-[10px] text-slate-400">#{p.code}</span> : null}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {p.role || p.memberRole || 'Member'} · Updated {fmtDate(p.updatedAt || p.createdAt)}
                          </p>
                        </div>
                        <StatusBadge status={p.status || 'ACTIVE'} />
                      </div>
                      <div className="mt-2 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                          <div className="h-full rounded-full bg-emerald-600" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="text-[10px] font-semibold text-slate-600">{pct}%</span>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader
            icon={Bug}
            title="Recent Issues & Bugs"
            subtitle={`${issues.length} total`}
            action={<Link href="/developer/issues" className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline">See all <ArrowRight className="h-3 w-3" /></Link>}
          />
          {recentIssues.length === 0 ? (
            <EmptyState icon={Bug} title="No issues reported" text="Reported bugs and issues appear here." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentIssues.map((iss) => (
                <li key={iss.id}>
                  <Link href={`/developer/issues?issueId=${iss.id}`} className="flex items-center justify-between gap-2.5 px-5 py-3 transition hover:bg-slate-50/80">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-slate-900">
                        {iss.issueCode ? <span className="mr-1 font-mono text-slate-400">#{iss.issueCode}</span> : null}
                        {iss.title || iss.summary}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-slate-500">
                        {iss.project?.name || 'Project'} · {fmtDate(iss.createdAt)}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <StatusBadge status={iss.status || 'OPEN'} />
                      {iss.priority && <Badge tone={priorityTone(iss.priority)}>{pretty(iss.priority)}</Badge>}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* 5. Recent Tasks + Recent Activity + Weekly Summary */}
      <div className="grid grid-cols-1 gap-4 sm:gap-5 md:grid-cols-2 xl:grid-cols-3">
        <Card>
          <CardHeader
            icon={CheckSquare}
            title="Recent Tasks"
            subtitle={`${tasks.length} total`}
            action={<Link href="/developer/tasks" className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline">See all <ArrowRight className="h-3 w-3" /></Link>}
          />
          {tasks.length === 0 ? (
            <EmptyState icon={CheckSquare} title="No tasks yet" text="Tasks assigned to you will show up here." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {tasks.slice(0, 5).map((t) => (
                <li key={t.id}>
                  <Link href={`/developer/tasks?taskId=${t.id}`} className="flex items-center justify-between gap-2.5 px-5 py-3 transition hover:bg-slate-50/80">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-slate-900">{t.title}</p>
                      <p className="mt-0.5 truncate text-[11px] text-slate-500">
                        {t.project?.name || 'General'} · Due {fmtDate(t.dueDate)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {t.priority && <Badge tone={priorityTone(t.priority)}>{pretty(t.priority)}</Badge>}
                      <StatusBadge status={t.status} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader
            icon={Activity}
            title="Recent Activity"
            subtitle="Timeline events"
          />
          {activities.length === 0 ? (
            <EmptyState icon={Activity} title="No recent activity" text="Task, issue, and project updates appear here." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {activities.slice(0, 6).map((act, idx) => (
                <li key={act.id || idx} className="flex items-start gap-2.5 px-5 py-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                    <Activity className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-slate-900 line-clamp-2">
                      {act.description || act.title || act.message || pretty(act.action || 'Activity')}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {act.project?.name || act.task?.title || act.entityType || 'Workspace'} · {fmtDate(act.createdAt)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader
            icon={BarChart3}
            title="Weekly Summary"
            subtitle="This week (Mon–Sun)"
          />
          <div className="space-y-4 p-5 text-xs">
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-2">
              <div className="flex items-center justify-between font-semibold text-slate-800">
                <span>Task Summary</span>
                <span className="text-emerald-700">{kpis.taskCompletionPct}%</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded bg-white p-2 border border-slate-100">
                  <div className="text-sm font-bold text-emerald-700">{kpis.weekly.tasksCompletedThisWeek}</div>
                  <div className="text-[10px] text-slate-500">Done (Wk)</div>
                </div>
                <div className="rounded bg-white p-2 border border-slate-100">
                  <div className="text-sm font-bold text-sky-700">{kpis.taskCounts.inProgress}</div>
                  <div className="text-[10px] text-slate-500">In Progress</div>
                </div>
                <div className="rounded bg-white p-2 border border-slate-100">
                  <div className="text-sm font-bold text-amber-700">{kpis.taskCounts.pending}</div>
                  <div className="text-[10px] text-slate-500">Pending</div>
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-2">
              <div className="flex items-center justify-between font-semibold text-slate-800">
                <span>Issue Summary</span>
                <span className="text-violet-700">{kpis.issueResolutionPct}%</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded bg-white p-2 border border-slate-100">
                  <div className="text-sm font-bold text-slate-900">{kpis.weekly.issuesReportedThisWeek}</div>
                  <div className="text-[10px] text-slate-500">Reported (Wk)</div>
                </div>
                <div className="rounded bg-white p-2 border border-slate-100">
                  <div className="text-sm font-bold text-emerald-700">{kpis.weekly.issuesResolvedThisWeek}</div>
                  <div className="text-[10px] text-slate-500">Resolved (Wk)</div>
                </div>
                <div className="rounded bg-white p-2 border border-slate-100">
                  <div className="text-sm font-bold text-rose-700">{kpis.issueCounts.open}</div>
                  <div className="text-[10px] text-slate-500">Open</div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1 text-[11px] text-slate-500">
              <span>Attendance entries this month: <strong className="text-slate-800">{attendanceHistory.length}</strong></span>
              <Link href="/developer/attendance" className="font-semibold text-emerald-700 hover:underline">
                Attendance Log →
              </Link>
            </div>
          </div>
        </Card>
      </div>
    </Page>
  );
}
