'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  Bug,
  CheckSquare,
  Code2,
  FolderKanban,
  Loader2,
  LogOut,
  RefreshCw,
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { clearCachedDevToken, devApiGet } from '@/lib/api/developer-client';
import { logoutDeveloper } from '@/lib/auth/developer-login';

export default function DeveloperDashboardPage() {
  const router = useRouter();
  const [tab, setTab] = useState('overview');
  const [profile, setProfile] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadPortal = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [meRes, tasksRes, projectsRes, issuesRes] = await Promise.all([
        devApiGet('/dev-app/me'),
        devApiGet('/dev-app/tasks').catch(() => ({ items: [] })),
        devApiGet('/dev-app/projects').catch(() => ({ items: [] })),
        devApiGet('/dev-app/issues').catch(() => ({ items: [] })),
      ]);
      setProfile(meRes);
      console.info(
        `[DEV_PORTAL] auth state initialized=true profileLoaded=${Boolean(meRes?.employeeId)}`,
      );
      setTasks(Array.isArray(tasksRes?.items) ? tasksRes.items : Array.isArray(tasksRes) ? tasksRes : []);
      setProjects(Array.isArray(projectsRes?.items) ? projectsRes.items : Array.isArray(projectsRes) ? projectsRes : []);
      setIssues(Array.isArray(issuesRes?.items) ? issuesRes.items : Array.isArray(issuesRes) ? issuesRes : []);
    } catch (err) {
      if (err?.status === 401 || err?.status === 403) {
        clearCachedDevToken();
        router.replace('/login?mode=developer&reason=session_expired');
        return;
      }
      setError(err?.message || 'Failed to load Developer Portal.');
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadPortal();
  }, [loadPortal]);

  const handleLogout = async () => {
    clearCachedDevToken();
    await logoutDeveloper();
    toast.success('Signed out from Developer Portal');
    router.replace('/login?mode=developer');
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-600">
        <Loader2 className="mr-2 h-6 w-6 animate-spin text-emerald-600" />
        Loading Developer Portal...
      </div>
    );
  }

  return (
    <div className="h-dvh overflow-y-auto bg-slate-50">
      {/* Top Bar */}
      <header className="border-b border-slate-200 bg-white px-6 py-4">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <Code2 className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">
                QB Suite Developer Portal
              </h1>
              <p className="text-xs text-slate-500">
                {profile
                  ? `${profile.firstName || ''} ${profile.lastName || ''} • ${profile.employeeCode || ''} • ${profile.department?.name || 'Development'}`
                  : 'Development Department'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadPortal}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 p-6">
        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'overview', label: 'Overview', icon: Code2 },
            { id: 'tasks', label: `My Tasks (${tasks.length})`, icon: CheckSquare },
            { id: 'projects', label: `Projects (${projects.length})`, icon: FolderKanban },
            { id: 'issues', label: `Issues & Bugs (${issues.length})`, icon: Bug },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                  active
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Overview KPIs */}
        {tab === 'overview' && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="text-xs font-semibold text-slate-500">Assigned Tasks</div>
              <div className="mt-2 text-3xl font-bold text-slate-900">{tasks.length}</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="text-xs font-semibold text-slate-500">Active Projects</div>
              <div className="mt-2 text-3xl font-bold text-emerald-700">{projects.length}</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="text-xs font-semibold text-slate-500">Open Issues</div>
              <div className="mt-2 text-3xl font-bold text-amber-600">{issues.length}</div>
            </div>
          </div>
        )}

        {/* Tasks List */}
        {(tab === 'overview' || tab === 'tasks') && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="mb-3 text-sm font-bold text-slate-900">My Development Tasks</h2>
            {tasks.length === 0 ? (
              <p className="text-xs text-slate-500">No tasks assigned yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {tasks.slice(0, tab === 'overview' ? 5 : 50).map((t) => (
                  <div key={t.id} className="flex items-center justify-between py-2.5 text-sm">
                    <div>
                      <div className="font-semibold text-slate-900">{t.title}</div>
                      <div className="text-xs text-slate-500">
                        {t.project?.name || 'General'} • Priority: {t.priority || 'MEDIUM'}
                      </div>
                    </div>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                      {t.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Projects List */}
        {tab === 'projects' && (
          <section className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {projects.length === 0 ? (
              <p className="text-xs text-slate-500">No assigned projects.</p>
            ) : (
              projects.map((p) => (
                <div key={p.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                  <div className="font-bold text-slate-900">{p.name}</div>
                  <div className="mt-1 text-xs text-slate-500">{p.projectCode || p.status}</div>
                </div>
              ))
            )}
          </section>
        )}

        {/* Issues List */}
        {tab === 'issues' && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="mb-3 text-sm font-bold text-slate-900">Issues & Bugs</h2>
            {issues.length === 0 ? (
              <p className="text-xs text-slate-500">No issues found.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {issues.map((iss) => (
                  <div key={iss.id} className="flex items-center justify-between py-2.5 text-sm">
                    <div>
                      <div className="font-semibold text-slate-900">{iss.title}</div>
                      <div className="text-xs text-slate-500">
                        {iss.issueCode || `#${iss.id}`} • Severity: {iss.severity || 'MEDIUM'}
                      </div>
                    </div>
                    <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
                      {iss.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
