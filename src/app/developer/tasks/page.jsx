'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckSquare, Search } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { devApiGet, extractList } from '@/lib/api/developer-client';
import {
  Badge,
  Card,
  EmptyState,
  LoadingState,
  Page,
  PageHeader,
  Segmented,
  StatCard,
  StatusBadge,
  fmtDate,
  inputCls,
  priorityTone,
  pretty,
} from '@/components/developer/ui';

const TASK_VIEWS = [
  { id: 'all', label: 'All Tasks', path: '/dev-app/tasks' },
  { id: 'assigned', label: 'Assigned to Me', path: '/dev-app/tasks/assigned-to-me' },
  { id: 'created', label: 'Created by Me', path: '/dev-app/tasks/created-by-me' },
  { id: 'transferred-to', label: 'Transferred to Me', path: '/dev-app/tasks/transferred-to-me' },
];

const STATUSES = [
  { id: '', label: 'All' },
  { id: 'TODO', label: 'To Do' },
  { id: 'IN_PROGRESS', label: 'In Progress' },
  { id: 'IN_REVIEW', label: 'In Review' },
  { id: 'TESTING', label: 'Testing' },
  { id: 'COMPLETED', label: 'Completed' },
  { id: 'BLOCKED', label: 'Blocked' },
];

export default function DeveloperTasksPage() {
  const [view, setView] = useState('all');
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const target = TASK_VIEWS.find((v) => v.id === view)?.path || '/dev-app/tasks';
      const res = await devApiGet(target);
      setTasks(extractList(res, ['items', 'tasks', 'data']));
    } catch (err) {
      toast.error(err?.message || 'Failed to load tasks');
    } finally {
      setLoading(false);
    }
  }, [view]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  const count = (st) => tasks.filter((t) => String(t.status || '').toUpperCase() === st).length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (statusFilter && String(t.status || '').toUpperCase() !== statusFilter) return false;
      if (!q) return true;
      return (
        String(t.title || '').toLowerCase().includes(q) ||
        String(t.project?.name || '').toLowerCase().includes(q)
      );
    });
  }, [tasks, search, statusFilter]);

  const isOverdue = (t) =>
    t.dueDate && new Date(t.dueDate) < new Date() && !['COMPLETED', 'DONE'].includes(String(t.status).toUpperCase());

  return (
    <Page>
      <PageHeader eyebrow="Tasks" title="My Tasks" subtitle="Everything assigned to, created by or transferred to you." />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Total" value={tasks.length} icon={CheckSquare} tone="slate" />
        <StatCard label="In Progress" value={count('IN_PROGRESS')} icon={CheckSquare} tone="amber" />
        <StatCard label="Completed" value={count('COMPLETED')} icon={CheckSquare} />
        <StatCard label="Blocked" value={count('BLOCKED')} icon={CheckSquare} tone="rose" />
      </div>

      <Segmented options={TASK_VIEWS} value={view} onChange={setView} />

      <Card>
        <div className="flex flex-col gap-3 border-b border-slate-100 p-3 sm:p-4 lg:flex-row lg:items-center">
          <div className="relative w-full lg:max-w-xs lg:flex-1">
            <Search className="absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks or project…"
              className={`${inputCls} pl-9`}
            />
          </div>
          <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {STATUSES.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStatusFilter(s.id)}
                className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold transition ${
                  statusFilter === s.id
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <LoadingState label="Loading tasks…" />
        ) : filtered.length === 0 ? (
          <EmptyState icon={CheckSquare} title="No tasks found" text="Adjust your filters or check another view." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {filtered.map((t) => (
              <li key={t.id} className="flex flex-col gap-2.5 px-4 py-3.5 transition hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-5 sm:py-4">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900 sm:truncate">{t.title}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                    <span>{t.project?.name || 'General'}</span>
                    <span className={isOverdue(t) ? 'font-semibold text-rose-600' : ''}>
                      {t.dueDate ? `Due ${fmtDate(t.dueDate)}${isOverdue(t) ? ' · Overdue' : ''}` : 'No due date'}
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={priorityTone(t.priority)}>{pretty(t.priority || 'MEDIUM')}</Badge>
                  <StatusBadge status={t.status} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </Page>
  );
}
