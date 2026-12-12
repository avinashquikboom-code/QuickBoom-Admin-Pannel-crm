'use client';

import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { devApiGet } from '@/lib/api/developer-client';

export default function DeveloperIssuesPage() {
  const [issues, setIssues] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      devApiGet('/dev-app/issues'),
      devApiGet('/dev-app/issues/stats').catch(() => null),
    ])
      .then(([listRes, statsRes]) => {
        setIssues(
          Array.isArray(listRes?.items)
            ? listRes.items
            : Array.isArray(listRes)
              ? listRes
              : [],
        );
        setStats(statsRes);
      })
      .catch((err) => toast.error(err?.message || 'Failed to load issues'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#04913c]" />
        Loading issues...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      {stats && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: 'Total', val: stats.total ?? issues.length },
            { label: 'Open', val: stats.open ?? 0 },
            { label: 'In Progress', val: stats.inProgress ?? 0 },
            { label: 'Critical', val: stats.critical ?? 0 },
          ].map((k) => (
            <div key={k.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="text-xs font-semibold text-slate-500">{k.label}</div>
              <div className="mt-1 text-2xl font-bold text-slate-900">{k.val}</div>
            </div>
          ))}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        {issues.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-500">No issues reported.</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {issues.map((iss) => (
              <div key={iss.id} className="flex flex-wrap items-center justify-between gap-3 p-4 hover:bg-slate-50">
                <div>
                  <div className="font-semibold text-slate-900">{iss.title}</div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    {iss.issueCode || `#${iss.id}`} • {iss.project?.name || 'General'} • Severity:{' '}
                    {iss.severity || 'MEDIUM'}
                  </div>
                </div>
                <span className="rounded-full bg-amber-50 px-3 py-1 text-[11px] font-semibold text-amber-700">
                  {iss.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
