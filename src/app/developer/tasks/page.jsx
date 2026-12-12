'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2, Search } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { devApiGet } from '@/lib/api/developer-client';

const TASK_VIEWS = [
  { id: 'all', label: 'All Tasks', path: '/dev-app/tasks' },
  { id: 'assigned', label: 'Assigned to Me', path: '/dev-app/tasks/assigned-to-me' },
  { id: 'created', label: 'Created by Me', path: '/dev-app/tasks/created-by-me' },
  { id: 'transferred-to', label: 'Transferred to Me', path: '/dev-app/tasks/transferred-to-me' },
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
      setTasks(Array.isArray(res?.items) ? res.items : Array.isArray(res) ? res : []);
    } catch (err) {
      toast.error(err?.message || 'Failed to load tasks');
    } finally {
      setLoading(false);
    }
  }, [view]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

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

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-wrap gap-2">
        {TASK_VIEWS.map((v) => (
          <button
            key={v.id}
            type="button"
            onClick={() => setView(v.id)}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              view === v.id
                ? 'bg-[#04913c] text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {v.label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks or project..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none focus:border-[#04913c] focus:bg-white"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
        >
          <option value="">All Statuses</option>
          <option value="TODO">To Do</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="IN_REVIEW">In Review</option>
          <option value="TESTING">Testing</option>
          <option value="COMPLETED">Completed</option>
          <option value="BLOCKED">Blocked</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#04913c]" />
            Loading tasks...
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-500">No tasks found.</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((t) => (
              <div key={t.id} className="flex flex-wrap items-center justify-between gap-3 p-4 hover:bg-slate-50">
                <div>
                  <div className="font-semibold text-slate-900">{t.title}</div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    {t.project?.name || 'General'} • Priority: {t.priority || 'MEDIUM'} •{' '}
                    {t.dueDate ? `Due ${new Date(t.dueDate).toLocaleDateString()}` : 'No due date'}
                  </div>
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-700">
                  {t.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
