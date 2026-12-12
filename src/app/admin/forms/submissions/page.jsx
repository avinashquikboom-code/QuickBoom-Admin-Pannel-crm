'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Download, Eye, Loader2, Search } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import {
  dynamicFormsError,
  exportFormSubmissionsCsv,
  getFormSubmissionDetail,
  listDynamicForms,
  listFormSubmissions,
} from '@/modules/dynamic-forms/dynamic-forms-api';
import SubmissionDetailDrawer from '@/components/dynamic-forms/SubmissionDetailDrawer';

export default function FormSubmissionsPage() {
  const searchParams = useSearchParams();
  const initialFormId = searchParams?.get('formId') || '';

  const [forms, setForms] = useState([]);
  const [selectedFormId, setSelectedFormId] = useState(initialFormId);
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [detail, setDetail] = useState(null);

  useEffect(() => {
    listDynamicForms({ limit: 100 })
      .then((res) => {
        const list = res?.items || [];
        setForms(list);
        if (!selectedFormId && list.length > 0) {
          setSelectedFormId(String(list[0].id));
        }
      })
      .catch(() => {});
  }, [selectedFormId]);

  const loadSubmissions = useCallback(async () => {
    if (!selectedFormId) return;
    setLoading(true);
    try {
      const res = await listFormSubmissions(selectedFormId, {
        search: search.trim() || undefined,
        status: status || undefined,
        limit: 50,
      });
      setSubmissions(res?.items || []);
    } catch (err) {
      toast({
        title: 'Failed to load submissions',
        description: dynamicFormsError(err),
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }, [selectedFormId, search, status]);

  useEffect(() => {
    loadSubmissions();
  }, [loadSubmissions]);

  const openDetail = async (id) => {
    try {
      const res = await getFormSubmissionDetail(id);
      setDetail(res);
    } catch (err) {
      toast({
        title: 'Failed to load submission detail',
        description: dynamicFormsError(err),
        variant: 'destructive',
      });
    }
  };

  const handleExport = async () => {
    if (!selectedFormId) return;
    try {
      const res = await exportFormSubmissionsCsv(selectedFormId, {
        status: status || undefined,
      });
      const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `form-${selectedFormId}-submissions.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast({
        title: 'CSV export failed',
        description: dynamicFormsError(err),
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="space-y-5 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Form Submissions</h1>
          <p className="text-sm text-slate-500">
            Review applicants, verify parent/guardian consents, inspect uploaded media, and export CSVs.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          disabled={!selectedFormId}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <Download className="h-4 w-4" />
          Export CSV
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <select
          value={selectedFormId}
          onChange={(e) => setSelectedFormId(e.target.value)}
          className="min-w-[220px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-800"
        >
          <option value="">Select a Form</option>
          {forms.map((f) => (
            <option key={f.id} value={String(f.id)}>
              {f.name} ({f.submissionCount || 0})
            </option>
          ))}
        </select>
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by code, name, email, or phone..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none focus:border-emerald-600 focus:bg-white"
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
        >
          <option value="">All Statuses</option>
          <option value="PENDING">Pending</option>
          <option value="UNDER_REVIEW">Under Review</option>
          <option value="SHORTLISTED">Shortlisted</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-600" />
            Loading submissions...
          </div>
        ) : submissions.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-500">
            No submissions found for this selection.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Applicant / Parent</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Files</th>
                  <th className="px-4 py-3">Submitted</th>
                  <th className="px-4 py-3 text-right">View</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {submissions.map((sub) => (
                  <tr
                    key={sub.id}
                    onClick={() => openDetail(sub.id)}
                    className="cursor-pointer hover:bg-slate-50"
                  >
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-700">
                      {sub.submissionCode}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {sub.submittedByName || '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <div>{sub.submittedByEmail || '—'}</div>
                      <div>{sub.submittedByPhone || ''}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                        {sub.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {sub._count?.files || 0}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {new Date(sub.submittedAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openDetail(sub.id);
                        }}
                        className="rounded-lg p-1.5 text-emerald-700 hover:bg-emerald-50"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {detail && (
        <SubmissionDetailDrawer
          submission={detail}
          onClose={() => setDetail(null)}
          onUpdated={() => {
            openDetail(detail.id);
            loadSubmissions();
          }}
        />
      )}
    </div>
  );
}
