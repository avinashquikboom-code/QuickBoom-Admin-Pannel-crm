'use client';

import * as React from 'react';
import { AlertTriangle, Folder, HardDrive, PieChart, RefreshCw, Share2, Trash2 } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { getStorageOverview, storageError } from '@/modules/storage/storage-api';
import { TOTAL_QUOTA_BYTES, formatBytes, getFileVisual } from '@/modules/storage/storage-utils';

export default function StorageOverviewPage() {
  const [data, setData] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');

  const load = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await getStorageOverview());
    } catch (err) {
      setError(storageError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => { load(); }, [load]);

  const pct = data?.usagePercentage ?? 0;

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-xl bg-emerald-50 text-[#16A34A]">
            <PieChart className="size-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Storage Overview</h1>
            <p className="text-sm text-slate-500">Live 1 GB (1,073,741,824 bytes) private cloud storage utilization and breakdown.</p>
          </div>
        </div>
        <Button type="button" onClick={load} disabled={loading} className="h-10 rounded-xl bg-[#16A34A] px-4 text-sm font-semibold text-white">
          <RefreshCw className={`mr-1.5 size-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </Button>
      </div>

      {error ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <AlertTriangle className="mx-auto size-10 text-rose-500" />
          <p className="mt-2 text-sm font-semibold text-slate-800">{error}</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
            {[
              ['Total Storage', '1 GB', formatBytes(TOTAL_QUOTA_BYTES)],
              ['Used Storage', formatBytes(data?.usedBytes ?? 0), `${pct}% of quota`],
              ['Available', formatBytes(data?.availableBytes ?? TOTAL_QUOTA_BYTES), 'Remaining capacity'],
              ['Files', String(data?.fileCount ?? 0), 'Active files'],
              ['Folders', String(data?.folderCount ?? 0), '0 B counted'],
              ['Shared Grants', String(data?.sharedCount ?? 0), `${data?.deletedFileCount ?? 0} in trash`],
            ].map(([label, value, sub]) => (
              <div key={label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="text-xs font-semibold text-slate-500">{label}</div>
                <div className="mt-1 text-2xl font-bold text-slate-900">{value}</div>
                <div className="mt-0.5 text-[11px] text-slate-400">{sub}</div>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-sm font-semibold text-slate-800">
              <span className="flex items-center gap-2"><HardDrive className="size-4 text-[#16A34A]" /> Quota Utilization</span>
              <span>{pct}%</span>
            </div>
            <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all duration-500 ${pct >= 95 ? 'bg-rose-600' : pct >= 80 ? 'bg-amber-500' : 'bg-[#16A34A]'}`}
                style={{ width: `${Math.min(100, pct)}%` }}
              />
            </div>
            {data?.deletedBytes > 0 ? (
              <p className="mt-2 flex items-center gap-1.5 text-xs text-amber-700">
                <Trash2 className="size-3.5" />
                {formatBytes(data.deletedBytes)} is currently held in Recently Deleted until permanently deleted.
              </p>
            ) : null}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900">Storage by File Type</h2>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {(data?.categoryBreakdown || []).map((item) => {
                const vis = getFileVisual(item.category);
                const Icon = vis.Icon;
                return (
                  <div key={item.category} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 p-3">
                    <div className="flex items-center gap-3">
                      <div className={`flex size-9 items-center justify-center rounded-lg border ${vis.colorClass}`}>
                        <Icon className="size-4" />
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-slate-800">{vis.label}</div>
                        <div className="text-xs text-slate-500">{item.count} file(s)</div>
                      </div>
                    </div>
                    <div className="text-sm font-bold text-slate-900">{formatBytes(item.sizeBytes)}</div>
                  </div>
                );
              })}
              {(data?.categoryBreakdown || []).length === 0 ? (
                <p className="text-xs text-slate-400">No files uploaded yet.</p>
              ) : null}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
