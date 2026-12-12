'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { LayoutTemplate, Loader2, Search, Sparkles } from 'lucide-react';
import FormsSectionHeader from '@/components/dynamic-forms/FormsSectionHeader';
import { toast } from '@/hooks/use-toast';
import {
  createFormFromTemplate,
  dynamicFormsError,
  listFormTemplates,
} from '@/modules/dynamic-forms/dynamic-forms-api';

export default function FormTemplatesPage() {
  const router = useRouter();
  const [templates, setTemplates] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [creatingId, setCreatingId] = useState(null);

  useEffect(() => {
    listFormTemplates()
      .then((res) => setTemplates(Array.isArray(res) ? res : []))
      .catch((err) => {
        toast({
          title: 'Failed to load templates',
          description: dynamicFormsError(err),
          variant: 'destructive',
        });
      })
      .finally(() => setLoading(false));
  }, []);

  const handleUseTemplate = async (tpl) => {
    setCreatingId(tpl.id);
    try {
      const form = await createFormFromTemplate({
        templateId: tpl.id,
        templateSlug: tpl.slug,
      });
      toast({ title: `Created draft from "${tpl.name}"` });
      router.push(`/admin/forms/${form.id}/edit`);
    } catch (err) {
      toast({
        title: 'Unable to create form from template',
        description: dynamicFormsError(err),
        variant: 'destructive',
      });
    } finally {
      setCreatingId(null);
    }
  };

  const visibleTemplates = templates.filter((tpl) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      String(tpl.name || '').toLowerCase().includes(q) ||
      String(tpl.category || '').toLowerCase().includes(q) ||
      String(tpl.description || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5 p-6">
      <FormsSectionHeader
        title="Form Templates"
        subtitle="Launch ready-to-use, customizable templates such as HOPKID Kids Audition & Model Registration."
      />

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search templates by name or category..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none focus:border-emerald-600 focus:bg-white"
          />
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-20 text-slate-500 shadow-xs">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-600" />
          Loading templates...
        </div>
      ) : visibleTemplates.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center text-sm text-slate-500">
          No templates match your search.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {visibleTemplates.map((tpl) => {
            const sectionCount = tpl.schemaJson?.sections?.length || 0;
            const fieldCount = (tpl.schemaJson?.sections || []).reduce(
              (acc, s) => acc + (s.fields?.length || 0),
              0,
            );
            return (
              <div
                key={tpl.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-emerald-400"
              >
                <div>
                  <div className="mb-3 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                      <LayoutTemplate className="h-3 w-3" />
                      {tpl.category}
                    </span>
                    {tpl.isSystem && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                        <Sparkles className="h-3 w-3" />
                        Official Template
                      </span>
                    )}
                  </div>
                  <h2 className="text-base font-bold text-slate-900">{tpl.name}</h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    {tpl.description}
                  </p>
                  <div className="mt-4 flex items-center gap-3 text-[11px] font-medium text-slate-500">
                    <span>{sectionCount} Sections</span>
                    <span>•</span>
                    <span>{fieldCount} Configurable Fields</span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={creatingId === tpl.id}
                  onClick={() => handleUseTemplate(tpl)}
                  className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {creatingId === tpl.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Use Template & Customize
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
