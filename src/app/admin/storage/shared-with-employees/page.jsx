'use client';

import * as React from 'react';
import { Lock, RefreshCw, Search, ShieldOff, Users } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { toast } from '@/hooks/use-toast';
import { listStorageShares, revokeStorageShare, storageError } from '@/modules/storage/storage-api';
import { formatBytes, formatDateTime } from '@/modules/storage/storage-utils';

export default function SharedWithEmployeesPage() {
  const [rows, setRows] = React.useState([]);
  const [searchInput, setSearchInput] = React.useState('');
  const [search, setSearch] = React.useState('');
  const [loading, setLoading] = React.useState(true);
  const [revokingId, setRevokingId] = React.useState(null);

  React.useEffect(() => {
    const t = setTimeout(() => setSearch(searchInput.trim()), 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await listStorageShares(search);
      setRows(Array.isArray(res) ? res : []);
    } catch (err) {
      toast.error(storageError(err));
    } finally {
      setLoading(false);
    }
  }, [search]);

  React.useEffect(() => { load(); }, [load]);

  const handleRevoke = async (shareId) => {
    setRevokingId(shareId);
    try {
      await revokeStorageShare(shareId);
      toast.success('Employee access revoked immediately.');
      load();
    } catch (err) {
      toast.error(storageError(err));
    } finally {
      setRevokingId(null);
    }
  };

  return (
    <div className="space-y-5 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-xl bg-emerald-50 text-[#16A34A]">
            <Users className="size-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Shared With Employees</h1>
            <p className="text-sm text-slate-500">Audit and revoke internal employee access to shared files and folders.</p>
          </div>
        </div>
        <Button type="button" onClick={load} disabled={loading} className="h-10 rounded-xl bg-[#16A34A] px-4 text-sm font-semibold text-white">
          <RefreshCw className={`mr-1.5 size-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </Button>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Search by file, employee name, code, or email..." className="h-10 rounded-xl pl-9" />
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="p-12 text-center text-sm text-slate-500">Loading shared records...</div>
        ) : rows.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">No shared files or folders found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-emerald-50/60 text-xs font-bold uppercase tracking-wider text-slate-600">
                  <th className="px-4 py-3">Item</th>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Permission</th>
                  <th className="px-4 py-3">Shared By</th>
                  <th className="px-4 py-3">Shared Date</th>
                  <th className="px-4 py-3">Last Accessed</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-emerald-50/30">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                        {r.itemName}
                        {r.isPasswordProtected ? <Lock className="size-3.5 text-amber-600" /> : null}
                      </div>
                      <div className="text-xs text-slate-500">{r.itemType} {r.sizeBytes ? `· ${formatBytes(r.sizeBytes)}` : ''}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-800">{r.sharedWithEmployeeName}</div>
                      <div className="text-xs text-slate-500">{r.sharedWithEmployeeCode || ''} {r.departmentName ? `· ${r.departmentName}` : ''}</div>
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold text-slate-700">{r.permission}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{r.sharedByName || 'Admin'}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{formatDateTime(r.createdAt)}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{formatDateTime(r.lastAccessedAt)}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-bold ${r.accessStatus === 'ACTIVE' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-rose-200 bg-rose-50 text-rose-700'}`}>
                        {r.accessStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {r.accessStatus === 'ACTIVE' ? (
                        <Button
                          type="button"
                          variant="outline"
                          disabled={revokingId === r.id}
                          onClick={() => handleRevoke(r.id)}
                          className="h-8 rounded-lg border-rose-200 bg-rose-50 px-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          <ShieldOff className="mr-1 size-3.5" />
                          {revokingId === r.id ? 'Revoking...' : 'Revoke'}
                        </Button>
                      ) : (
                        <span className="text-xs text-slate-400">Revoked</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
