'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  Bug,
  CheckCircle2,
  CheckSquare,
  Clock,
  FolderKanban,
  Loader2,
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

export default function DeveloperHomePage() {
  const [profile, setProfile] = useState(null);
  const [workSession, setWorkSession] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sessionBusy, setSessionBusy] = useState(false);
  const [error, setError] = useState('');

  const loadHome = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [meRes, wsRes, tasksRes, projectsRes, issuesRes] = await Promise.all([
        devApiGet('/dev-app/me'),
        devApiGet('/dev-app/work-sessions/current').catch(() => null),
        devApiGet('/dev-app/tasks').catch(() => ({ items: [] })),
        devApiGet('/dev-app/projects').catch(() => ({ items: [] })),
        devApiGet('/dev-app/issues').catch(() => ({ items: [] })),
      ]);
      setProfile(meRes);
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

      {/* Work Session Card (like Mobile Home) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-[#04913c]">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900">Work Session</h3>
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
              <p className="text-xs text-slate-500">
                {workSession?.startedAt
                  ? `Started at ${new Date(workSession.startedAt).toLocaleTimeString()}`
                  : 'Start your work session to track active development time'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(wsStatus === 'NONE' || wsStatus === 'COMPLETED') && (
              <button
                type="button"
                disabled={sessionBusy}
                onClick={() => handleWorkAction('start')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#04913c] px-4 py-2 text-xs font-semibold text-white hover:bg-[#037831] disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" />
                Start Work
              </button>
            )}
            {(wsStatus === 'ACTIVE' || wsStatus === 'WORKING') && (
              <>
                <button
                  type="button"
                  disabled={sessionBusy}
                  onClick={() => handleWorkAction('pause')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                >
                  <Pause className="h-3.5 w-3.5" />
                  Pause Work
                </button>
                <button
                  type="button"
                  disabled={sessionBusy}
                  onClick={() => handleWorkAction('complete')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <Square className="h-3.5 w-3.5" />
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
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#04913c] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#037831]"
                >
                  <Play className="h-3.5 w-3.5" />
                  Resume Work
                </button>
                <button
                  type="button"
                  disabled={sessionBusy}
                  onClick={() => handleWorkAction('complete')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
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

      {/* Recent Tasks & Projects */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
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

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Active Projects</h3>
            <Link href="/developer/projects" className="text-xs font-semibold text-[#04913c] hover:underline">
              See all
            </Link>
          </div>
          {projects.length === 0 ? (
            <p className="text-xs text-slate-500">No projects assigned yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {projects.slice(0, 5).map((p) => (
                <div key={p.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div className="min-w-0 pr-3">
                    <div className="truncate font-semibold text-slate-900">{p.name}</div>
                    <div className="text-xs text-slate-500">{p.projectCode || 'Project'}</div>
                  </div>
                  <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#04913c]">
                    {p.status || 'ACTIVE'}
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
