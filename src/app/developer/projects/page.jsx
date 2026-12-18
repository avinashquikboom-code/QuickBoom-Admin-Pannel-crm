'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, FolderKanban, Search } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { devApiGet, extractList } from '@/lib/api/developer-client';
import {
  Badge,
  Card,
  EmptyState,
  LoadingState,
  Page,
  PageHeader,
  StatusBadge,
  fmtDate,
  inputCls,
  priorityTone,
  pretty,
} from '@/components/developer/ui';

export default function DeveloperProjectsPage() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    devApiGet('/dev-app/projects')
      .then((res) => setProjects(extractList(res, ['items', 'projects', 'data'])))
      .catch((err) => toast.error(err?.message || 'Failed to load projects'))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q
      ? projects.filter((p) => `${p.name} ${p.projectCode}`.toLowerCase().includes(q))
      : projects;
  }, [projects, search]);

  if (loading) return <LoadingState label="Loading projects…" />;

  return (
    <Page>
      <PageHeader
        eyebrow="Projects"
        title="Assigned Projects"
        subtitle={`${projects.length} project${projects.length === 1 ? '' : 's'} you are part of.`}
        actions={
          <div className="relative w-full sm:w-auto">
            <Search className="absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search projects…"
              className={`${inputCls} pl-9 sm:w-60`}
            />
          </div>
        }
      />

      {filtered.length === 0 ? (
        <Card>
          <EmptyState icon={FolderKanban} title="No projects found" text="Projects assigned to you will appear here." />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
          {filtered.map((p) => {
            const pct = Number(p.progress ?? p.completionPercentage);
            return (
              <Card key={p.id} className="flex min-w-0 flex-col p-4 sm:p-5 transition hover:border-emerald-300 hover:shadow-md">
                <div className="flex items-start justify-between gap-2">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                    <FolderKanban className="h-5 w-5" />
                  </span>
                  <StatusBadge status={p.status || 'ACTIVE'} />
                </div>
                <p className="mt-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {p.projectCode || `PRJ-${p.id}`}
                </p>
                <h3 className="mt-0.5 break-words text-base font-semibold text-slate-900">{p.name}</h3>
                <p className="mt-1.5 line-clamp-2 min-h-[2.25rem] text-xs leading-relaxed text-slate-500">
                  {p.description || 'No description provided.'}
                </p>
                {Number.isFinite(pct) ? (
                  <div className="mt-3">
                    <div className="mb-1 flex justify-between text-[11px] text-slate-500">
                      <span>Progress</span>
                      <span className="font-semibold text-slate-700">{Math.round(pct)}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.min(100, pct)}%` }} />
                    </div>
                  </div>
                ) : null}
                <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs text-slate-500 [&]:mt-4">
                  <Badge tone={priorityTone(p.priority)}>{pretty(p.priority || 'MEDIUM')}</Badge>
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays className="h-3.5 w-3.5" />
                    {fmtDate(p.expectedEndDate)}
                  </span>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </Page>
  );
}
