'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { AlertCircle, Loader2 } from 'lucide-react';
import DynamicFormRenderer from '@/components/dynamic-forms/DynamicFormRenderer';

const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'https://api.qbapp.online/api/v1'
).replace(/\/$/, '');

export default function PublicDynamicFormPage() {
  const params = useParams();
  const slug = params?.slug;
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setLoading(true);
    setError('');
    fetch(`${API_BASE}/public/forms/${encodeURIComponent(slug)}`, {
      cache: 'no-store',
    })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(json?.message || 'Form is unavailable.');
        }
        return json?.data || json;
      })
      .then((data) => {
        if (active) setForm(data);
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Unable to load form.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  return (
    <div className="h-dvh w-full overflow-y-auto overflow-x-hidden bg-gradient-to-b from-emerald-50/40 via-slate-50 to-white px-4 py-8 sm:py-12">
      {loading ? (
        <div className="flex flex-col items-center justify-center py-28 text-slate-500">
          <Loader2 className="mb-3 h-7 w-7 animate-spin text-emerald-600" />
          <p className="text-sm font-medium">Loading form...</p>
        </div>
      ) : error ? (
        <div className="mx-auto max-w-lg rounded-2xl border border-amber-200 bg-white p-8 text-center shadow-sm">
          <AlertCircle className="mx-auto mb-3 h-10 w-10 text-amber-500" />
          <h1 className="text-lg font-bold text-slate-900">Form Unavailable</h1>
          <p className="mt-2 text-sm text-slate-600">{error}</p>
        </div>
      ) : (
        <div className="mx-auto max-w-4xl space-y-6">
          <DynamicFormRenderer form={form} />
          <p className="text-center text-xs text-slate-400">
            Powered by HOPKID – Little Laugh, Big Smiles!
          </p>
        </div>
      )}
    </div>
  );
}
