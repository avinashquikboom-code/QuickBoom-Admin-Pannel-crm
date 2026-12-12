'use client';

import React, { useEffect, useState } from 'react';
import { BarChart3, Eye, FileCheck2, Loader2, Percent } from 'lucide-react';
import FormsSectionHeader from '@/components/dynamic-forms/FormsSectionHeader';
import { toast } from '@/hooks/use-toast';
import {
  dynamicFormsError,
  getFormAnalytics,
  listDynamicForms,
} from '@/modules/dynamic-forms/dynamic-forms-api';

export default function FormAnalyticsPage() {
  const [forms, setForms] = useState([]);
  const [selectedFormId, setSelectedFormId] = useState('');
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    listDynamicForms({ limit: 100 })
      .then((res) => {
        const list = res?.items || [];
        setForms(list);
        if (list.length > 0) setSelectedFormId(String(list[0].id));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedFormId) return;
    setLoading(true);
    getFormAnalytics(selectedFormId)
      .then(setAnalytics)
      .catch((err) => {
        toast({
          title: 'Failed to load analytics',
          description: dynamicFormsError(err),
          variant: 'destructive',
        });
      })
      .finally(() => setLoading(false));
  }, [selectedFormId]);

  return (
    <div className="space-y-5 p-6">
      <FormsSectionHeader
        title="Form Analytics"
        subtitle="Track views, conversion rates, review status distribution, and daily submission trends."
        rightSlot={
          <select
            value={selectedFormId}
            onChange={(e) => setSelectedFormId(e.target.value)}
            className="min-w-[220px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-emerald-600 focus:bg-white"
          >
            <option value="">Select Form</option>
            {forms.map((f) => (
              <option key={f.id} value={String(f.id)}>
                {f.name}
              </option>
            ))}
          </select>
        }
      />

      {loading ? (
        <div className="flex items-center justify-center py-20 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-600" />
          Loading analytics...
        </div>
      ) : analytics ? (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>Total Views</span>
                <Eye className="h-4 w-4 text-slate-400" />
              </div>
              <div className="mt-2 text-3xl font-bold text-slate-900">
                {analytics.totalViews ?? 0}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>Total Submissions</span>
                <FileCheck2 className="h-4 w-4 text-emerald-600" />
              </div>
              <div className="mt-2 text-3xl font-bold text-emerald-700">
                {analytics.totalSubmissions ?? 0}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>Conversion Rate</span>
                <Percent className="h-4 w-4 text-indigo-600" />
              </div>
              <div className="mt-2 text-3xl font-bold text-slate-900">
                {analytics.conversionRate ?? 0}%
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="mb-4 flex items-center gap-2 text-sm font-bold text-slate-900">
                <BarChart3 className="h-4 w-4 text-emerald-600" />
                Submission Status Breakdown
              </h2>
              <div className="space-y-3">
                {Object.entries(analytics.statusBreakdown || {}).length === 0 ? (
                  <p className="text-xs text-slate-400">No submissions recorded yet.</p>
                ) : (
                  Object.entries(analytics.statusBreakdown || {}).map(([st, count]) => {
                    const total = Number(analytics.totalSubmissions) || 1;
                    const pct = Math.round(((Number(count) || 0) / total) * 100);
                    return (
                      <div key={st} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-700">{st}</span>
                          <span className="font-bold text-slate-900">
                            {count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-emerald-600 transition-all"
                            style={{ width: `${Math.min(100, pct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="mb-4 text-sm font-bold text-slate-900">Daily Submissions</h2>
              <div className="space-y-2.5">
                {(analytics.dailyTrend || []).length === 0 ? (
                  <p className="text-xs text-slate-400">No daily data available yet.</p>
                ) : (
                  analytics.dailyTrend.map((d) => (
                    <div key={d.date} className="flex items-center justify-between text-xs">
                      <span className="font-mono text-slate-600">{d.date}</span>
                      <span className="font-bold text-emerald-700">{d.count} submissions</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white py-16 text-center text-sm text-slate-500">
          Select a form to view analytics.
        </div>
      )}
    </div>
  );
}
