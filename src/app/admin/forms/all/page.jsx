'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Archive,
  Copy,
  Edit3,
  ExternalLink,
  FilePlus2,
  Globe,
  Loader2,
  Search,
  Trash2,
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import {
  archiveDynamicForm,
  closeDynamicForm,
  deleteDynamicForm,
  duplicateDynamicForm,
  dynamicFormsError,
  listDynamicForms,
  publishDynamicForm,
} from '@/modules/dynamic-forms/dynamic-forms-api';

export default function AllFormsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listDynamicForms({
        search: search.trim() || undefined,
        status: status || undefined,
        page,
        limit: 20,
      });
      setItems(res?.items || []);
      setPagination(res?.pagination || { total: 0, totalPages: 1 });
    } catch (err) {
      toast({
        title: 'Failed to load forms',
        description: dynamicFormsError(err),
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }, [search, status, page]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAction = async (fn, successMsg) => {
    try {
      await fn();
      toast({ title: successMsg });
      load();
    } catch (err) {
      toast({
        title: 'Action failed',
        description: dynamicFormsError(err),
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="space-y-5 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">All Forms</h1>
          <p className="text-sm text-slate-500">
            Create, publish, share, and manage universal dynamic forms without coding.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/admin/forms/templates"
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Browse Templates
          </Link>
          <Link
            href="/admin/forms/create"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <FilePlus2 className="h-4 w-4" />
            Create Form
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="relative min-w-[240px] flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by form name, slug, or category..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none focus:border-emerald-600 focus:bg-white"
          />
        </div>
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
        >
          <option value="">All Active Statuses</option>
          <option value="DRAFT">Draft</option>
          <option value="PUBLISHED">Published</option>
          <option value="CLOSED">Closed</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-600" />
            Loading forms...
          </div>
        ) : items.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-sm font-medium text-slate-600">No forms found.</p>
            <p className="mt-1 text-xs text-slate-400">
              Start from scratch or use the Kids Audition template.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Form Name</th>
                  <th className="px-4 py-3">Category & Type</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Submissions</th>
                  <th className="px-4 py-3">Public URL</th>
                  <th className="px-4 py-3">Updated</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{item.name}</div>
                      <div className="font-mono text-xs text-slate-400">/{item.slug}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <div className="font-medium text-slate-800">{item.category}</div>
                      <div>{item.formType}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          item.status === 'PUBLISHED'
                            ? 'bg-emerald-100 text-emerald-700'
                            : item.status === 'CLOSED'
                              ? 'bg-amber-100 text-amber-700'
                              : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      <Link
                        href={`/admin/forms/submissions?formId=${item.id}`}
                        className="text-emerald-700 hover:underline"
                      >
                        {item.submissionCount || 0}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      {item.status === 'PUBLISHED' ? (
                        <Link
                          href={`/forms/${item.slug}`}
                          target="_blank"
                          className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline"
                        >
                          Open Form
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      ) : (
                        <span className="text-xs text-slate-400">Publish to share</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {new Date(item.updatedAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          href={`/admin/forms/${item.id}/edit`}
                          className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
                          title="Edit"
                        >
                          <Edit3 className="h-4 w-4" />
                        </Link>
                        <button
                          type="button"
                          onClick={() =>
                            handleAction(
                              () => duplicateDynamicForm(item.id),
                              'Form duplicated as draft',
                            )
                          }
                          className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
                          title="Duplicate"
                        >
                          <Copy className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleAction(
                              () =>
                                item.status === 'PUBLISHED'
                                  ? closeDynamicForm(item.id)
                                  : publishDynamicForm(item.id),
                              item.status === 'PUBLISHED'
                                ? 'Form closed'
                                : 'Form published',
                            )
                          }
                          className="rounded-lg p-1.5 text-emerald-700 hover:bg-emerald-50"
                          title={item.status === 'PUBLISHED' ? 'Close Form' : 'Publish Form'}
                        >
                          <Globe className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleAction(
                              () => archiveDynamicForm(item.id),
                              'Form archived',
                            )
                          }
                          className="rounded-lg p-1.5 text-amber-600 hover:bg-amber-50"
                          title="Archive"
                        >
                          <Archive className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleAction(
                              () => deleteDynamicForm(item.id),
                              'Form deleted',
                            )
                          }
                          className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                          title="Delete"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-end gap-2 text-xs">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 disabled:opacity-50"
          >
            Previous
          </button>
          <span className="text-slate-600">
            Page {page} of {pagination.totalPages}
          </span>
          <button
            type="button"
            disabled={page >= pagination.totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 disabled:opacity-50"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
