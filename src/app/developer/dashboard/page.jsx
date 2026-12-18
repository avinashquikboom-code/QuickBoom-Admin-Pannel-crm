'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Bell,
  Bug,
  CalendarClock,
  CalendarCheck2,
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
  Badge,
  Card,
  CardHeader,
  EmptyState,
  Page,
  StatCard,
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
  if (typeof ws.totalSeconds === 'number' && ws.status !== 'ACTIVE' && ws.status !== 'WORKING') {
    return ws.totalSeconds;
  }
  const base = Number(ws.accumulatedSeconds ?? ws.elapsedSeconds ?? ws.totalSeconds ?? 0);
  if ((ws.status === 'ACTIVE' || ws.status === 'WORKING') && ws.startedAt) {
    const startMs = new Date(ws.lastResumedAt || ws.startedAt).getTime();
    if (!Number.isNaN(startMs)) {
      return Math.max(base, Math.floor((nowMs - startMs) / 1000) + (ws.lastResumedAt ? base : 0));
    }
  }
  if (typeof ws.durationMinutes === 'number') return ws.durationMinutes * 60;
  return base;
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
      <div className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white p-6" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="h-56 animate-pulse rounded-xl border border-slate-200 bg-white" />
        <div className="h-56 animate-pulse rounded-xl border border-slate-200 bg-white" />
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
        <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
      </div>
    </Page>
  );
}

export default function DeveloperHomePage() {
  const [profile, setProfile] = useState(null);
  const [attendance, setAttendance] = useState(null);
  const [attendanceHistory, setAttendanceHistory] = useState([]);
  const [workSession, setWorkSession] = useState(null);
  const [workSessionHistory, setWorkSessionHistory] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [issues, setIssues] = useState([]);
  const [activities, setActivities] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [punchBusy, setPunchBusy] = useState(false);
  const [sessionBusy, setSessionBusy] = useState(false);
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
        wsRes,
        wsHistRes,
        tasksRes,
        projectsRes,
        issuesRes,
        actRes,
        notifRes,
      ] = await Promise.all([
        devApiGet('/dev-app/me'),
        devApiGet('/attendance/me').catch(() => null),
        devApiGet(
          `/attendance/history?dateFrom=${dateFrom}&dateTo=${dateTo}&limit=31`,
        ).catch(() => ({ items: [] })),
        devApiGet('/dev-app/work-sessions/current').catch(() => null),
        devApiGet('/dev-app/work-sessions/history').catch(() => ({ items: [] })),
        devApiGet('/dev-app/tasks').catch(() => ({ items: [] })),
        devApiGet('/dev-app/projects').catch(() => ({ items: [] })),
        devApiGet('/dev-app/issues').catch(() => ({ items: [] })),
        devApiGet('/dev-app/activity').catch(() => ({ items: [] })),
        devApiGet('/dev-app/notifications').catch(() => ({ items: [] })),
      ]);
      setProfile(meRes);
      setAttendance(normalizeAttendanceMe(attRes));
      setAttendanceHistory(extractList(attHistRes, ['items', 'records', 'data']));
      setWorkSession(wsRes?.session || wsRes || null);
      setWorkSessionHistory(extractList(wsHistRes, ['items', 'sessions', 'data']));
      setTasks(extractList(tasksRes, ['items', 'tasks', 'data']));
      setProjects(extractList(projectsRes, ['items', 'projects', 'data']));
      setIssues(extractList(issuesRes, ['items', 'issues', 'data']));
      setActivities(extractList(actRes, ['items', 'activities', 'data']));
      setNotifications(extractList(notifRes, ['items', 'notifications', 'data']));
    } catch (err) {
      setError(err?.message || 'Unable to load Developer Home.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadHome(false);
  }, [loadHome]);

  const wsStatus = String(workSession?.status || 'NONE').toUpperCase();
  const wsRunning = wsStatus === 'ACTIVE' || wsStatus === 'WORKING';

  useEffect(() => {
    if (!wsRunning) return undefined;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [wsRunning]);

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
      await loadHome(true);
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
      await loadHome(true);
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
      await loadHome(true);
    } catch (err) {
      toast.error(err?.message || `Could not ${action} work session`);
    } finally {
      setSessionBusy(false);
    }
  };

  const upcomingDeadlines = useMemo(() => {
    return tasks
      .filter((t) => t.dueDate && !['COMPLETED', 'DONE', 'CANCELLED'].includes(String(t.status).toUpperCase()))
      .slice()
      .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())
      .slice(0, 5);
  }, [tasks]);

  if (loading) return <DashboardSkeleton />;

  const fullName = profile
    ? [profile.firstName, profile.lastName].filter(Boolean).join(' ') || profile.email || 'Developer'
    : 'Developer';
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
  const liveDuration = formatDuration(computeSessionSeconds(workSession, nowMs));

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

      {/* Welcome Header */}
      <Card className="relative overflow-hidden p-5 sm:p-6">
        <div aria-hidden className="absolute inset-y-0 left-0 w-1 bg-emerald-600" />
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              {getGreeting()}
            </p>
            <h2 className="mt-0.5 break-words text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              {fullName}
            </h2>
            <p className="mt-1 break-words text-sm text-slate-600">
              {profile?.designation?.name || 'Developer'} · {profile?.department?.name || 'Development Department'}
              {profile?.employeeCode ? ` · ID: ${profile.employeeCode}` : ''}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Badge tone={attTone} dot>
              {attLabel}
            </Badge>
            <button
              type="button"
              disabled={refreshing}
              onClick={() => loadHome(true)}
              className={btn.ghost}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>
      </Card>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Open Tasks"
          value={openTasks.length}
          icon={CheckSquare}
          href="/developer/tasks"
          hint={`${doneTasks} completed`}
        />
        <StatCard
          label="Projects"
          value={projects.length}
          icon={FolderKanban}
          tone="sky"
          href="/developer/projects"
          hint="Assigned to you"
        />
        <StatCard
          label="Issues & Bugs"
          value={issues.length}
          icon={Bug}
          tone="amber"
          href="/developer/issues"
          hint="Tracked items"
        />
        <StatCard
          label="Task Progress"
          value={`${donePct}%`}
          icon={CheckCircle2}
          tone="violet"
          hint={`${doneTasks} of ${tasks.length} done`}
        />
      </div>

      {/* Attendance + Work Session */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="flex flex-col">
          <CardHeader
            icon={CalendarCheck2}
            title="Today's Attendance"
            subtitle={new Date().toLocaleDateString('en-IN', { weekday: 'long', day: '2-digit', month: 'short' })}
            action={<Badge tone={attTone} dot>{attLabel}</Badge>}
          />
          <div className="flex flex-1 flex-col justify-between gap-4 p-5">
            <div className="grid grid-cols-2 divide-x divide-slate-200 rounded-lg border border-slate-200 bg-slate-50/70 py-3.5 text-center">
              <div>
                <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Punch In</div>
                <div className="mt-1 font-mono text-lg font-bold text-slate-900">{formatClock(punchInVal)}</div>
              </div>
              <div>
                <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Punch Out</div>
                <div className="mt-1 font-mono text-lg font-bold text-slate-900">{formatClock(punchOutVal)}</div>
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
            subtitle={workSession?.startedAt ? `Started at ${formatClock(workSession.startedAt)}` : 'Track your active development time'}
            action={
              <Badge tone={wsRunning ? 'emerald' : wsStatus === 'PAUSED' ? 'amber' : 'slate'} dot>
                {wsStatus === 'NONE' ? 'Not Started' : pretty(wsStatus)}
              </Badge>
            }
          />
          <div className="flex flex-1 flex-col justify-between gap-4 p-5">
            <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3">
              <div>
                <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Session Duration</div>
                <div className="mt-0.5 font-mono text-xl font-bold text-slate-900">{liveDuration}</div>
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
                  Complete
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
                  Complete
                </button>
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Recent Tasks + Attendance Log */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader
            icon={CheckSquare}
            title="Recent Tasks"
            subtitle={`${openTasks.length} open`}
            action={<Link href="/developer/tasks" className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline">See all <ArrowRight className="h-3 w-3" /></Link>}
          />
          {tasks.length === 0 ? (
            <EmptyState icon={CheckSquare} title="No tasks yet" text="Tasks assigned to you will show up here." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {tasks.slice(0, 5).map((t) => (
                <li key={t.id}>
                  <Link href={`/developer/tasks?taskId=${t.id}`} className="flex items-center justify-between gap-3 px-5 py-3 transition hover:bg-slate-50/80">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-900">{t.title}</p>
                      <p className="mt-0.5 truncate text-xs text-slate-500">
                        {t.project?.name || 'General'} · Due {fmtDate(t.dueDate)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {t.priority && (
                        <Badge tone={priorityTone(t.priority)}>{pretty(t.priority)}</Badge>
                      )}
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
            icon={CalendarCheck2}
            title="Attendance Log"
            subtitle="This month"
            action={<Link href="/developer/attendance" className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline">See all <ArrowRight className="h-3 w-3" /></Link>}
          />
          {attendanceHistory.length === 0 ? (
            <EmptyState icon={CalendarCheck2} title="No records this month" text="Your punches will be listed here." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {attendanceHistory.slice(0, 5).map((row, idx) => (
                <li key={row.id || idx} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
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

      {/* Upcoming Deadlines + Recent Issues + Activity & Notifications */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card>
          <CardHeader
            icon={CalendarClock}
            title="Upcoming Deadlines"
            subtitle={`${upcomingDeadlines.length} scheduled`}
            action={<Link href="/developer/tasks" className="text-xs font-semibold text-emerald-700 hover:underline">Tasks</Link>}
          />
          {upcomingDeadlines.length === 0 ? (
            <EmptyState icon={CalendarClock} title="No upcoming deadlines" text="Tasks with due dates appear here." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {upcomingDeadlines.map((t) => {
                const overdue = new Date(t.dueDate).getTime() < Date.now();
                return (
                  <li key={t.id} className="flex items-center justify-between gap-2 px-5 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-slate-900">{t.title}</p>
                      <p className="truncate text-[11px] text-slate-500">{t.project?.name || 'General'}</p>
                    </div>
                    <Badge tone={overdue ? 'rose' : 'amber'}>{fmtDate(t.dueDate)}</Badge>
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
            action={<Link href="/developer/issues" className="text-xs font-semibold text-emerald-700 hover:underline">See all</Link>}
          />
          {issues.length === 0 ? (
            <EmptyState icon={Bug} title="No issues reported" text="Assigned or reported bugs appear here." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {issues.slice(0, 5).map((iss) => (
                <li key={iss.id} className="flex items-center justify-between gap-2 px-5 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-slate-900">{iss.title || iss.summary}</p>
                    <p className="truncate text-[11px] text-slate-500">{iss.project?.name || 'Project'}</p>
                  </div>
                  <StatusBadge status={iss.status || 'OPEN'} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader
            icon={activities.length > 0 ? Activity : Bell}
            title={activities.length > 0 ? 'Recent Activity' : 'Notifications'}
            subtitle={activities.length > 0 ? 'Project updates' : `${notifications.length} alerts`}
          />
          {activities.length === 0 && notifications.length === 0 ? (
            <EmptyState icon={Bell} title="All caught up" text="Recent project activity and notifications will appear here." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {(activities.length > 0 ? activities : notifications).slice(0, 5).map((item, idx) => (
                <li key={item.id || idx} className="px-5 py-3">
                  <p className="truncate text-xs font-semibold text-slate-900">
                    {item.title || item.description || item.message || pretty(item.action || 'Update')}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {item.createdAt ? fmtDate(item.createdAt) : 'Recent'}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </Page>
  );
}
