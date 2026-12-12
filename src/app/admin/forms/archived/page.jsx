'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Loader2, RotateCcw, Trash2 } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import {
  deleteDynamicForm,
  dynamicFormsError,
  listDynamicForms,
  restoreDynamicForm,
} from '@/modules/dynamic-forms/dynamic-forms-api';

export default function ArchivedFormsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listDynamicForms({ status: 'ARCHIVED', includeArchived: true });
      setItems(res?.items || []);
    } catch (err) {
      toast({
        title: 'Failed to load archived forms',
        description: dynamicFormsError(err),
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleRestore = async (id) => {
    try {
      await restoreDynamicForm(id);
      toast({ title: 'Form restored to Draft' });
      load();
    } catch (err) {
      toast({
        title: 'Restore failed',
        description: dynamicFormsError(err),
        variant: 'destructive',
      });
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteDynamicForm(id);
      toast({ title: 'Form permanently deleted' });
      load();
    } catch (err) {
      toast({
        title: 'Delete failed',
        description: dynamicFormsError(err),
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="space-y-5 p-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Archived Forms</h1>
        <p className="text-sm text-slate-500">
          Restore archived forms back to Draft or permanently remove unused forms.
        </p>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-600" />
            Loading archived forms...
          </div>
        ) : items.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-500">
            No archived forms.
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Form Name</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Submissions</th>
                <th className="px-4 py-3">Archived Date</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="px-4 py-3 font-semibold text-slate-900">{item.name}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{item.category}</td>
                  <td className="px-4 py-3 font-semibold text-slate-800">
                    {item.submissionCount || 0}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {item.archivedAt ? new Date(item.archivedAt).toLocaleDateString() : '—'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => handleRestore(item.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Restore
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
