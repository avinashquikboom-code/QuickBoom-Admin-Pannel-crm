'use client';

import React, { useEffect, useState } from 'react';
import { FolderKanban, Loader2 } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { devApiGet } from '@/lib/api/developer-client';

export default function DeveloperProjectsPage() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    devApiGet('/dev-app/projects')
      .then((res) =>
        setProjects(Array.isArray(res?.items) ? res.items : Array.isArray(res) ? res : []),
      )
      .catch((err) => toast.error(err?.message || 'Failed to load projects'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#04913c]" />
        Loading projects...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl">
      {projects.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white py-16 text-center text-sm text-slate-500">
          No projects assigned yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {projects.map((p) => (
            <div key={p.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-[#04913c]">
                  <FolderKanban className="h-3.5 w-3.5" />
                  {p.projectCode || `PRJ-${p.id}`}
                </span>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                  {p.status || 'ACTIVE'}
                </span>
              </div>
              <h2 className="text-base font-bold text-slate-900">{p.name}</h2>
              {p.description && (
                <p className="mt-1.5 line-clamp-2 text-xs text-slate-600">{p.description}</p>
              )}
              <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
                <span>Priority: {p.priority || 'MEDIUM'}</span>
                <span>{p.expectedEndDate ? new Date(p.expectedEndDate).toLocaleDateString() : ''}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
