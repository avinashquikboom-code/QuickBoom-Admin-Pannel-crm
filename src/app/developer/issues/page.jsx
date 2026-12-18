'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Bug, CheckCircle2, CircleDot, Flame, Search } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { devApiGet, extractList } from '@/lib/api/developer-client';
import {
  Badge,
  Card,
  EmptyState,
  LoadingState,
  Page,
  PageHeader,
  StatCard,
  StatusBadge,
  fmtDate,
  inputCls,
  priorityTone,
  pretty,
} from '@/components/developer/ui';

export default function DeveloperIssuesPage() {
  const [issues, setIssues] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    Promise.all([
      devApiGet('/dev-app/issues'),
      devApiGet('/dev-app/issues/stats').catch(() => null),
    ])
      .then(([listRes, statsRes]) => {
        setIssues(extractList(listRes, ['items', 'issues', 'data']));
        setStats(statsRes);
      })
      .catch((err) => toast.error(err?.message || 'Failed to load issues'))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q
      ? issues.filter((i) => `${i.title} ${i.issueCode} ${i.project?.name}`.toLowerCase().includes(q))
      : issues;
  }, [issues, search]);

  if (loading) return <LoadingState label="Loading issues…" />;

  return (
    <Page>
      <PageHeader eyebrow="Issues" title="Issues & Bugs" subtitle="Track bugs and problems reported across your projects." />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Total" value={stats?.total ?? issues.length} icon={Bug} tone="slate" />
        <StatCard label="Open" value={stats?.open ?? 0} icon={CircleDot} tone="sky" />
        <StatCard label="In Progress" value={stats?.inProgress ?? 0} icon={CheckCircle2} tone="amber" />
        <StatCard label="Critical" value={stats?.critical ?? 0} icon={Flame} tone="rose" />
      </div>

      <Card>
        <div className="border-b border-slate-100 p-3 sm:p-4">
          <div className="relative w-full sm:max-w-sm">
            <Search className="absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by title, code or project…"
              className={`${inputCls} pl-9`}
            />
          </div>
        </div>
        {filtered.length === 0 ? (
          <EmptyState icon={Bug} title="No issues found" text="Great news — nothing is reported right now." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {filtered.map((iss) => (
              <li key={iss.id} className="flex flex-col gap-2.5 px-4 py-3.5 transition hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-5 sm:py-4">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                    <Bug className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 sm:truncate">{iss.title}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      <span className="font-mono">{iss.issueCode || `#${iss.id}`}</span> · {iss.project?.name || 'General'}
                      {iss.createdAt ? ` · ${fmtDate(iss.createdAt)}` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 max-sm:pl-11">
                  <Badge tone={priorityTone(iss.severity)}>{pretty(iss.severity || 'MEDIUM')}</Badge>
                  <StatusBadge status={iss.status} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </Page>
  );
}
