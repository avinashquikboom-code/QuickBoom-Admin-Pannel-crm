'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Copy,
  Eye,
  Globe,
  GripVertical,
  Layers,
  Loader2,
  Monitor,
  Palette,
  Plus,
  Redo2,
  Save,
  Search,
  Settings2,
  Share2,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import {
  closeDynamicForm,
  createDynamicForm,
  dynamicFormsError,
  publishDynamicForm,
  updateDynamicForm,
} from '@/modules/dynamic-forms/dynamic-forms-api';
import {
  CONDITION_OPERATORS,
  FIELD_COMPONENT_GROUPS,
} from '@/modules/dynamic-forms/field-catalog';
import DynamicFormRenderer from './DynamicFormRenderer';

function makeKey(prefix) {
  return `${prefix}_${Math.random().toString(36).slice(2, 7)}`;
}

function normalizeFormState(initialForm) {
  if (!initialForm) {
    return {
      id: null,
      name: 'Untitled Form',
      slug: '',
      description: '',
      category: 'General',
      formType: 'General',
      status: 'DRAFT',
      layoutMode: 'SINGLE_PAGE',
      designJson: {
        themeColor: '#04913c',
        accentColor: '#0b1547',
        buttonText: 'Submit Form',
        headerBadge: 'HOPKID Form',
      },
      settingsJson: {
        layoutMode: 'SINGLE_PAGE',
        childSafetyMode: false,
        thankYouTitle: 'Submission Received',
        thankYouMessage: 'Thank you! Your response has been recorded.',
      },
      sections: [
        {
          sectionKey: 'section_1',
          title: 'General Information',
          description: 'Please fill out the details below.',
          orderIndex: 0,
          isCollapsible: false,
          isVisible: true,
          conditionalLogic: null,
          fields: [],
        },
      ],
    };
  }

  const ver = initialForm.currentVersion || {};
  const sections = (ver.sections || []).map((sec, sIdx) => ({
    sectionKey: sec.sectionKey,
    title: sec.title,
    description: sec.description || '',
    orderIndex: sec.orderIndex ?? sIdx,
    isCollapsible: Boolean(sec.isCollapsible),
    isVisible: sec.isVisible !== false,
    conditionalLogic: sec.conditionalLogic || null,
    fields: (sec.fields || []).map((f, fIdx) => ({
      fieldKey: f.fieldKey,
      fieldType: f.fieldType,
      label: f.label,
      placeholder: f.placeholder || '',
      helpText: f.helpText || '',
      description: f.description || '',
      isRequired: Boolean(f.isRequired),
      defaultValue: f.defaultValue || '',
      optionsJson: Array.isArray(f.optionsJson) ? f.optionsJson : [],
      validationJson: f.validationJson || {},
      conditionalLogic: f.conditionalLogic || null,
      width: f.width || 'full',
      orderIndex: f.orderIndex ?? fIdx,
      isHidden: Boolean(f.isHidden),
      isReadOnly: Boolean(f.isReadOnly),
    })),
  }));

  return {
    id: initialForm.id,
    name: initialForm.name,
    slug: initialForm.slug,
    description: initialForm.description || '',
    category: initialForm.category || 'General',
    formType: initialForm.formType || 'General',
    status: initialForm.status || 'DRAFT',
    layoutMode: initialForm.layoutMode || ver.layoutMode || 'SINGLE_PAGE',
    designJson: initialForm.designJson || ver.designJson || {},
    settingsJson: initialForm.settingsJson || ver.settingsJson || {},
    sections: sections.length
      ? sections
      : [
          {
            sectionKey: 'section_1',
            title: 'Section 1',
            description: '',
            orderIndex: 0,
            isVisible: true,
            fields: [],
          },
        ],
  };
}

export default function FormBuilderWorkspace({ initialForm = null, onSaved }) {
  const router = useRouter();
  const [form, setFormRaw] = useState(() => normalizeFormState(initialForm));
  const [savedSnapshot, setSavedSnapshot] = useState(() =>
    JSON.stringify(normalizeFormState(initialForm)),
  );
  const [undoStack, setUndoStack] = useState([]);
  const [redoStack, setRedoStack] = useState([]);
  const [mobilePanel, setMobilePanel] = useState('canvas');
  const [paletteQuery, setPaletteQuery] = useState('');
  const [selectedSectionIdx, setSelectedSectionIdx] = useState(0);
  const [selectedFieldKey, setSelectedFieldKey] = useState(null);
  const [inspectorTab, setInspectorTab] = useState('field');
  const [viewport, setViewport] = useState('desktop');
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [copiedSlug, setCopiedSlug] = useState(false);

  const setForm = (updater, { recordHistory = true } = {}) => {
    setFormRaw((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      if (recordHistory && JSON.stringify(next) !== JSON.stringify(prev)) {
        setUndoStack((u) => [...u.slice(-24), prev]);
        setRedoStack([]);
      }
      return next;
    });
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((u) => u.slice(0, -1));
    setRedoStack((r) => [...r, form]);
    setFormRaw(prev);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((u) => [...u, form]);
    setFormRaw(next);
  };

  const isDirty = useMemo(
    () => JSON.stringify(form) !== savedSnapshot,
    [form, savedSnapshot],
  );

  const selectedSection = form.sections[selectedSectionIdx] || form.sections[0];
  const selectedField = useMemo(() => {
    if (!selectedFieldKey) return null;
    for (const sec of form.sections) {
      const found = (sec.fields || []).find((f) => f.fieldKey === selectedFieldKey);
      if (found) return found;
    }
    return null;
  }, [form.sections, selectedFieldKey]);

  const allFields = useMemo(
    () => form.sections.flatMap((s) => s.fields || []),
    [form.sections],
  );

  const filteredPalette = useMemo(() => {
    const q = paletteQuery.trim().toLowerCase();
    if (!q) return FIELD_COMPONENT_GROUPS;
    return FIELD_COMPONENT_GROUPS.map((grp) => ({
      ...grp,
      items: grp.items.filter(
        (i) => i.label.toLowerCase().includes(q) || i.fieldType.toLowerCase().includes(q),
      ),
    })).filter((grp) => grp.items.length > 0);
  }, [paletteQuery]);

  const addFieldToSection = (component, sectionIdx = selectedSectionIdx) => {
    const newField = {
      fieldKey: makeKey(component.fieldType),
      fieldType: component.fieldType,
      label: component.label,
      placeholder: component.defaultPlaceholder || '',
      helpText: '',
      description: '',
      isRequired: false,
      defaultValue: component.fieldType === 'consent_checkbox' ? 'false' : '',
      optionsJson: component.optionsJson ? [...component.optionsJson] : [],
      validationJson: {},
      conditionalLogic: null,
      width: 'full',
      orderIndex: (form.sections[sectionIdx]?.fields || []).length,
      isHidden: component.fieldType === 'hidden',
      isReadOnly: false,
    };

    setForm((prev) => {
      const nextSections = prev.sections.map((sec, idx) =>
        idx === sectionIdx
          ? { ...sec, fields: [...(sec.fields || []), newField] }
          : sec,
      );
      return { ...prev, sections: nextSections };
    });
    setSelectedSectionIdx(sectionIdx);
    setSelectedFieldKey(newField.fieldKey);
    setInspectorTab('field');
  };

  const updateField = (fieldKey, patch) => {
    setForm((prev) => ({
      ...prev,
      sections: prev.sections.map((sec) => ({
        ...sec,
        fields: (sec.fields || []).map((f) =>
          f.fieldKey === fieldKey ? { ...f, ...patch } : f,
        ),
      })),
    }));
    if (patch.fieldKey && patch.fieldKey !== fieldKey) {
      setSelectedFieldKey(patch.fieldKey);
    }
  };

  const moveField = (sectionIdx, fieldIdx, dir) => {
    setForm((prev) => {
      const nextSections = prev.sections.map((sec, sIdx) => {
        if (sIdx !== sectionIdx) return sec;
        const arr = [...(sec.fields || [])];
        const target = fieldIdx + dir;
        if (target < 0 || target >= arr.length) return sec;
        [arr[fieldIdx], arr[target]] = [arr[target], arr[fieldIdx]];
        return {
          ...sec,
          fields: arr.map((f, i) => ({ ...f, orderIndex: i })),
        };
      });
      return { ...prev, sections: nextSections };
    });
  };

  const removeField = (sectionIdx, fieldKey) => {
    setForm((prev) => ({
      ...prev,
      sections: prev.sections.map((sec, sIdx) =>
        sIdx === sectionIdx
          ? {
              ...sec,
              fields: (sec.fields || []).filter((f) => f.fieldKey !== fieldKey),
            }
          : sec,
      ),
    }));
    if (selectedFieldKey === fieldKey) setSelectedFieldKey(null);
  };

  const addSection = () => {
    const idx = form.sections.length;
    setForm((prev) => ({
      ...prev,
      sections: [
        ...prev.sections,
        {
          sectionKey: makeKey('section'),
          title: `Section ${idx + 1}`,
          description: '',
          orderIndex: idx,
          isVisible: true,
          fields: [],
        },
      ],
    }));
    setSelectedSectionIdx(idx);
    setInspectorTab('section');
  };

  const updateSection = (idx, patch) => {
    setForm((prev) => ({
      ...prev,
      sections: prev.sections.map((s, i) => (i === idx ? { ...s, ...patch } : s)),
    }));
  };

  const handleSave = async () => {
    if (!form.name.trim()) {
      toast({ title: 'Form name is required', variant: 'destructive' });
      return null;
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        slug: form.slug || undefined,
        description: form.description || undefined,
        category: form.category || 'General',
        formType: form.formType || 'General',
        layoutMode: form.layoutMode || 'SINGLE_PAGE',
        designJson: form.designJson,
        settingsJson: { ...form.settingsJson, layoutMode: form.layoutMode },
        sections: form.sections.map((sec, sIdx) => ({
          ...sec,
          orderIndex: sIdx,
          fields: (sec.fields || []).map((f, fIdx) => ({
            ...f,
            orderIndex: fIdx,
          })),
        })),
      };

      const saved = form.id
        ? await updateDynamicForm(form.id, payload)
        : await createDynamicForm(payload);

      setForm(normalizeFormState(saved));
      const normalized = normalizeFormState(saved);
      setFormRaw(normalized);
      setSavedSnapshot(JSON.stringify(normalized));
      toast({ title: 'Form saved successfully' });
      onSaved?.(saved);
      return saved;
    } catch (err) {
      toast({
        title: 'Save failed',
        description: dynamicFormsError(err),
        variant: 'destructive',
      });
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handlePublishToggle = async () => {
    setPublishing(true);
    try {
      let targetId = form.id;
      if (!targetId) {
        const saved = await handleSave();
        if (!saved) return;
        targetId = saved.id;
      } else {
        await handleSave();
      }
      const res =
        form.status === 'PUBLISHED'
          ? await closeDynamicForm(targetId)
          : await publishDynamicForm(targetId);
      const normalized = normalizeFormState(res);
      setFormRaw(normalized);
      setSavedSnapshot(JSON.stringify(normalized));
      toast({
        title:
          res.status === 'PUBLISHED'
            ? 'Form published and live!'
            : 'Form closed for new submissions',
      });
      if (res.status === 'PUBLISHED' && res.id) {
        router.push(`/admin/forms/${res.id}/share`);
      }
    } catch (err) {
      toast({
        title: 'Action failed',
        description: dynamicFormsError(err),
        variant: 'destructive',
      });
    } finally {
      setPublishing(false);
    }
  };

  const publicUrl =
    typeof window !== 'undefined' && form.slug
      ? `${window.location.origin}/forms/${form.slug}`
      : form.slug
        ? `/forms/${form.slug}`
        : '';

  const copyPublicUrl = () => {
    if (!publicUrl) return;
    navigator.clipboard.writeText(publicUrl);
    setCopiedSlug(true);
    setTimeout(() => setCopiedSlug(false), 1800);
    toast({ title: 'Public form URL copied' });
  };

  const canvasMaxWidth =
    viewport === 'mobile' ? 'max-w-sm' : viewport === 'tablet' ? 'max-w-xl' : 'max-w-3xl';

  return (
    <div className="flex flex-col gap-4">
      {/* Sticky Top Toolbar */}
      <div className="sticky top-2 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white/95 px-4 py-3 shadow-sm backdrop-blur-xs">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
          <Link
            href="/admin/forms/all"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
            title="Back to All Forms"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <input
            type="text"
            value={form.name}
            onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            placeholder="Form Name"
            className="min-w-[180px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-bold text-slate-900 outline-none focus:border-emerald-600 focus:bg-white sm:text-base"
          />
          <select
            value={form.category}
            onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
          >
            <option value="General">General</option>
            <option value="Kids Audition">Kids Audition</option>
            <option value="Registration">Registration</option>
            <option value="Feedback">Feedback</option>
            <option value="Lead Capture">Lead Capture</option>
            <option value="Event">Event</option>
          </select>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
              form.status === 'PUBLISHED'
                ? 'bg-emerald-100 text-emerald-700'
                : form.status === 'CLOSED'
                  ? 'bg-amber-100 text-amber-700'
                  : 'bg-slate-100 text-slate-600'
            }`}
          >
            {form.status}
          </span>
          {isDirty && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 ring-1 ring-amber-600/20">
              Unsaved changes
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={handleUndo}
              disabled={undoStack.length === 0}
              title="Undo"
              className="rounded-lg p-1.5 text-slate-600 transition hover:bg-white disabled:opacity-35"
            >
              <Undo2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={redoStack.length === 0}
              title="Redo"
              className="rounded-lg p-1.5 text-slate-600 transition hover:bg-white disabled:opacity-35"
            >
              <Redo2 className="h-4 w-4" />
            </button>
          </div>
          <div className="hidden items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5 sm:flex">
            {[
              { id: 'desktop', icon: Monitor },
              { id: 'tablet', icon: Tablet },
              { id: 'mobile', icon: Smartphone },
            ].map((v) => {
              const Icon = v.icon;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setViewport(v.id)}
                  className={`rounded-lg p-1.5 ${
                    viewport === v.id ? 'bg-white text-emerald-600 shadow-xs' : 'text-slate-500'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </button>
              );
            })}
          </div>

          {form.status === 'PUBLISHED' && form.id && (
            <Link
              href={`/admin/forms/${form.id}/share`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
            >
              <Share2 className="h-3.5 w-3.5" />
              Share & QR
            </Link>
          )}

          {form.slug && (
            <button
              type="button"
              onClick={copyPublicUrl}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              {copiedSlug ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              Copy Link
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowPreviewModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Eye className="h-3.5 w-3.5" />
            Preview
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-600 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            Save Draft
          </button>

          <button
            type="button"
            onClick={handlePublishToggle}
            disabled={publishing}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            {publishing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Globe className="h-3.5 w-3.5" />}
            {form.status === 'PUBLISHED' ? 'Close Form' : 'Publish'}
          </button>
        </div>
      </div>

      {/* Mobile / Tablet Panel Switcher */}
      <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-slate-200 bg-white p-1 lg:hidden">
        {[
          { id: 'components', label: 'Components' },
          { id: 'canvas', label: 'Canvas' },
          { id: 'properties', label: 'Properties' },
        ].map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setMobilePanel(p.id)}
            className={`rounded-lg py-2 text-xs font-semibold transition ${
              mobilePanel === p.id
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* 3-Panel Builder */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* LEFT PANEL - Components */}
        <div
          className={`rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm lg:col-span-3 lg:block ${
            mobilePanel === 'components' ? 'block' : 'hidden'
          }`}
        >
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Components
            </h3>
            <button
              type="button"
              onClick={addSection}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100"
            >
              <Plus className="h-3 w-3" />
              Section
            </button>
          </div>

          <div className="relative mb-3">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={paletteQuery}
              onChange={(e) => setPaletteQuery(e.target.value)}
              placeholder="Search fields..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs outline-none focus:border-emerald-600 focus:bg-white"
            />
          </div>

          <div className="max-h-[650px] space-y-4 overflow-y-auto pr-1">
            {filteredPalette.map((grp) => (
              <div key={grp.group}>
                <div className="mb-1.5 text-[11px] font-semibold text-slate-400">
                  {grp.group}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {grp.items.map((item) => (
                    <button
                      key={item.fieldType}
                      type="button"
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('application/json', JSON.stringify(item));
                      }}
                      onClick={() => addFieldToSection(item)}
                      className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 py-2 text-left text-[11px] font-medium text-slate-700 transition hover:border-emerald-400 hover:bg-emerald-50/50"
                    >
                      <GripVertical className="h-3 w-3 shrink-0 text-slate-400" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* CENTER PANEL - Live Builder Canvas */}
        <div
          className={`rounded-2xl border border-slate-200 bg-slate-100/70 p-4 lg:col-span-6 lg:block ${
            mobilePanel === 'canvas' ? 'block' : 'hidden'
          }`}
        >
          <div className={`mx-auto space-y-4 transition-all ${canvasMaxWidth}`}>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="text-lg font-bold text-slate-900">{form.name || 'Untitled Form'}</div>
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="Add form description or instructions for applicants..."
                className="mt-2 w-full resize-none rounded-lg border border-transparent bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600 outline-none focus:border-slate-300 focus:bg-white"
              />
            </div>

            {form.sections.map((section, sIdx) => {
              const isSelectedSection = selectedSectionIdx === sIdx;
              return (
                <div
                  key={section.sectionKey}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    try {
                      const raw = e.dataTransfer.getData('application/json');
                      if (raw) {
                        addFieldToSection(JSON.parse(raw), sIdx);
                      }
                    } catch {
                      // ignore invalid drag payload
                    }
                  }}
                  onClick={() => {
                    setSelectedSectionIdx(sIdx);
                    if (!selectedFieldKey) setInspectorTab('section');
                  }}
                  className={`rounded-2xl border bg-white p-4 shadow-xs transition ${
                    isSelectedSection ? 'border-emerald-500 ring-2 ring-emerald-500/15' : 'border-slate-200'
                  }`}
                >
                  <div className="mb-3 flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                    <div>
                      <div className="text-sm font-bold text-slate-900">{section.title}</div>
                      {section.description && (
                        <div className="text-xs text-slate-500">{section.description}</div>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedSectionIdx(sIdx);
                          setSelectedFieldKey(null);
                          setInspectorTab('section');
                        }}
                        className="rounded-lg px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
                      >
                        Edit Section
                      </button>
                      {form.sections.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setForm((p) => ({
                              ...p,
                              sections: p.sections.filter((_, idx) => idx !== sIdx),
                            }));
                            setSelectedSectionIdx(0);
                          }}
                          className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {(section.fields || []).length === 0 ? (
                    <div className="rounded-xl border-2 border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">
                      Drag or click components from the left panel to add fields here
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-2.5 md:grid-cols-6">
                      {(section.fields || []).map((field, fIdx) => {
                        const active = selectedFieldKey === field.fieldKey;
                        const colSpan =
                          field.width === 'third'
                            ? 'md:col-span-2'
                            : field.width === 'half'
                              ? 'md:col-span-3'
                              : 'md:col-span-6';
                        return (
                          <div
                            key={field.fieldKey}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedSectionIdx(sIdx);
                              setSelectedFieldKey(field.fieldKey);
                              setInspectorTab('field');
                            }}
                            className={`${colSpan} cursor-pointer rounded-xl border p-3 transition ${
                              active
                                ? 'border-emerald-600 bg-emerald-50/40 ring-1 ring-emerald-600'
                                : 'border-slate-200 bg-slate-50/40 hover:border-slate-300'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                                  <span className="truncate">{field.label}</span>
                                  {field.isRequired && <span className="text-rose-500">*</span>}
                                </div>
                                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500">
                                  <span className="rounded bg-slate-200/70 px-1.5 py-0.5 font-mono">
                                    {field.fieldType}
                                  </span>
                                  <span>{field.width}</span>
                                  {field.conditionalLogic?.rules?.length > 0 && (
                                    <span className="rounded bg-amber-100 px-1.5 py-0.5 font-medium text-amber-700">
                                      Conditional
                                    </span>
                                  )}
                                </div>
                              </div>
                              <div className="flex items-center gap-0.5">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    moveField(sIdx, fIdx, -1);
                                  }}
                                  className="rounded p-1 text-slate-400 hover:bg-white hover:text-slate-700"
                                >
                                  <ArrowUp className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    moveField(sIdx, fIdx, 1);
                                  }}
                                  className="rounded p-1 text-slate-400 hover:bg-white hover:text-slate-700"
                                >
                                  <ArrowDown className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    removeField(sIdx, field.fieldKey);
                                  }}
                                  className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* RIGHT PANEL - Inspector */}
        <div
          className={`rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm lg:col-span-3 lg:block ${
            mobilePanel === 'properties' ? 'block' : 'hidden'
          }`}
        >
          <div className="mb-3 grid grid-cols-5 gap-1 rounded-xl bg-slate-100 p-1 text-[11px] font-semibold">
            {[
              { id: 'field', label: 'Field', icon: Layers },
              { id: 'section', label: 'Sec', icon: Layers },
              { id: 'logic', label: 'Logic', icon: Sparkles },
              { id: 'design', label: 'Style', icon: Palette },
              { id: 'settings', label: 'Setup', icon: Settings2 },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setInspectorTab(tab.id)}
                className={`rounded-lg py-1.5 text-center transition ${
                  inspectorTab === tab.id ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-500'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="max-h-[650px] space-y-3 overflow-y-auto pr-1 text-xs">
            {inspectorTab === 'field' && (
              selectedField ? (
                <>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Field Label</label>
                    <input
                      type="text"
                      value={selectedField.label}
                      onChange={(e) => updateField(selectedField.fieldKey, { label: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Internal Field Key</label>
                    <input
                      type="text"
                      value={selectedField.fieldKey}
                      onChange={(e) =>
                        updateField(selectedField.fieldKey, {
                          fieldKey: e.target.value.replace(/[^a-zA-Z0-9_]/g, '_'),
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Placeholder</label>
                    <input
                      type="text"
                      value={selectedField.placeholder || ''}
                      onChange={(e) => updateField(selectedField.fieldKey, { placeholder: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Help Text</label>
                    <input
                      type="text"
                      value={selectedField.helpText || ''}
                      onChange={(e) => updateField(selectedField.fieldKey, { helpText: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">Width</label>
                      <select
                        value={selectedField.width || 'full'}
                        onChange={(e) => updateField(selectedField.fieldKey, { width: e.target.value })}
                        className="w-full rounded-lg border border-slate-200 px-2 py-1.5"
                      >
                        <option value="full">Full Width</option>
                        <option value="half">Half (1/2)</option>
                        <option value="third">Third (1/3)</option>
                      </select>
                    </div>
                    <div className="flex items-end pb-1.5">
                      <label className="flex cursor-pointer items-center gap-2 font-semibold text-slate-700">
                        <input
                          type="checkbox"
                          checked={Boolean(selectedField.isRequired)}
                          onChange={(e) =>
                            updateField(selectedField.fieldKey, { isRequired: e.target.checked })
                          }
                          className="h-4 w-4 rounded accent-emerald-600"
                        />
                        Required
                      </label>
                    </div>
                  </div>
                  {['single_select', 'multi_select', 'dropdown', 'radio', 'checkbox', 'yes_no'].includes(
                    selectedField.fieldType,
                  ) && (
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">
                        Options (one per line)
                      </label>
                      <textarea
                        rows={4}
                        value={(selectedField.optionsJson || []).join('\n')}
                        onChange={(e) =>
                          updateField(selectedField.fieldKey, {
                            optionsJson: e.target.value.split('\n').filter((x) => x.trim() !== ''),
                          })
                        }
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5"
                      />
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-2">
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">Min Length / Val</label>
                      <input
                        type="number"
                        value={selectedField.validationJson?.min ?? selectedField.validationJson?.minLength ?? ''}
                        onChange={(e) => {
                          const v = e.target.value === '' ? undefined : Number(e.target.value);
                          const isNum = ['number', 'age', 'rating', 'linear_scale'].includes(
                            selectedField.fieldType,
                          );
                          updateField(selectedField.fieldKey, {
                            validationJson: {
                              ...(selectedField.validationJson || {}),
                              [isNum ? 'min' : 'minLength']: v,
                            },
                          });
                        }}
                        className="w-full rounded-lg border border-slate-200 px-2 py-1"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">Max Length / Val</label>
                      <input
                        type="number"
                        value={selectedField.validationJson?.max ?? selectedField.validationJson?.maxLength ?? ''}
                        onChange={(e) => {
                          const v = e.target.value === '' ? undefined : Number(e.target.value);
                          const isNum = ['number', 'age', 'rating', 'linear_scale'].includes(
                            selectedField.fieldType,
                          );
                          updateField(selectedField.fieldKey, {
                            validationJson: {
                              ...(selectedField.validationJson || {}),
                              [isNum ? 'max' : 'maxLength']: v,
                            },
                          });
                        }}
                        className="w-full rounded-lg border border-slate-200 px-2 py-1"
                      />
                    </div>
                  </div>
                </>
              ) : (
                <p className="py-6 text-center text-slate-400">
                  Select a field on the canvas to configure its properties.
                </p>
              )
            )}

            {inspectorTab === 'section' && selectedSection && (
              <>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Section Title</label>
                  <input
                    type="text"
                    value={selectedSection.title}
                    onChange={(e) => updateSection(selectedSectionIdx, { title: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Description</label>
                  <textarea
                    rows={3}
                    value={selectedSection.description || ''}
                    onChange={(e) =>
                      updateSection(selectedSectionIdx, { description: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5"
                  />
                </div>
              </>
            )}

            {inspectorTab === 'logic' && (
              selectedField ? (
                <div className="space-y-3">
                  <div className="rounded-lg bg-slate-50 p-2.5 text-[11px] text-slate-600">
                    Show <strong>{selectedField.label}</strong> when:
                  </div>
                  <select
                    value={selectedField.conditionalLogic?.logic || 'AND'}
                    onChange={(e) =>
                      updateField(selectedField.fieldKey, {
                        conditionalLogic: {
                          logic: e.target.value,
                          rules: selectedField.conditionalLogic?.rules || [],
                        },
                      })
                    }
                    className="w-full rounded-lg border border-slate-200 px-2 py-1.5"
                  >
                    <option value="AND">ALL conditions match (AND)</option>
                    <option value="OR">ANY condition matches (OR)</option>
                  </select>

                  {(selectedField.conditionalLogic?.rules || []).map((rule, rIdx) => (
                    <div key={rIdx} className="space-y-1.5 rounded-xl border border-slate-200 p-2.5">
                      <select
                        value={rule.fieldKey}
                        onChange={(e) => {
                          const rules = [...(selectedField.conditionalLogic?.rules || [])];
                          rules[rIdx] = { ...rule, fieldKey: e.target.value };
                          updateField(selectedField.fieldKey, {
                            conditionalLogic: {
                              logic: selectedField.conditionalLogic?.logic || 'AND',
                              rules,
                            },
                          });
                        }}
                        className="w-full rounded-lg border border-slate-200 px-2 py-1"
                      >
                        <option value="">Select trigger field</option>
                        {allFields
                          .filter((f) => f.fieldKey !== selectedField.fieldKey)
                          .map((f) => (
                            <option key={f.fieldKey} value={f.fieldKey}>
                              {f.label}
                            </option>
                          ))}
                      </select>
                      <select
                        value={rule.operator}
                        onChange={(e) => {
                          const rules = [...(selectedField.conditionalLogic?.rules || [])];
                          rules[rIdx] = { ...rule, operator: e.target.value };
                          updateField(selectedField.fieldKey, {
                            conditionalLogic: {
                              logic: selectedField.conditionalLogic?.logic || 'AND',
                              rules,
                            },
                          });
                        }}
                        className="w-full rounded-lg border border-slate-200 px-2 py-1"
                      >
                        {CONDITION_OPERATORS.map((op) => (
                          <option key={op.value} value={op.value}>
                            {op.label}
                          </option>
                        ))}
                      </select>
                      {!['is_empty', 'is_not_empty'].includes(rule.operator) && (
                        <input
                          type="text"
                          value={rule.value ?? ''}
                          placeholder="Expected value"
                          onChange={(e) => {
                            const rules = [...(selectedField.conditionalLogic?.rules || [])];
                            rules[rIdx] = { ...rule, value: e.target.value };
                            updateField(selectedField.fieldKey, {
                              conditionalLogic: {
                                logic: selectedField.conditionalLogic?.logic || 'AND',
                                rules,
                              },
                            });
                          }}
                          className="w-full rounded-lg border border-slate-200 px-2 py-1"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          const rules = (selectedField.conditionalLogic?.rules || []).filter(
                            (_, idx) => idx !== rIdx,
                          );
                          updateField(selectedField.fieldKey, {
                            conditionalLogic: rules.length
                              ? { logic: selectedField.conditionalLogic?.logic || 'AND', rules }
                              : null,
                          });
                        }}
                        className="text-[11px] font-medium text-rose-600 hover:underline"
                      >
                        Remove Rule
                      </button>
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={() => {
                      const rules = [
                        ...(selectedField.conditionalLogic?.rules || []),
                        { fieldKey: '', operator: 'equals', value: '' },
                      ];
                      updateField(selectedField.fieldKey, {
                        conditionalLogic: {
                          logic: selectedField.conditionalLogic?.logic || 'AND',
                          rules,
                        },
                      });
                    }}
                    className="inline-flex w-full items-center justify-center gap-1 rounded-xl border border-dashed border-emerald-500 py-2 font-semibold text-emerald-700 hover:bg-emerald-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Condition Rule
                  </button>
                </div>
              ) : (
                <p className="py-6 text-center text-slate-400">
                  Select a field first to configure conditional visibility.
                </p>
              )
            )}

            {inspectorTab === 'design' && (
              <>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Theme Color</label>
                  <input
                    type="color"
                    value={form.designJson?.themeColor || '#04913c'}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        designJson: { ...p.designJson, themeColor: e.target.value },
                      }))
                    }
                    className="h-9 w-full cursor-pointer rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Header Badge</label>
                  <input
                    type="text"
                    value={form.designJson?.headerBadge || ''}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        designJson: { ...p.designJson, headerBadge: e.target.value },
                      }))
                    }
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Submit Button Label</label>
                  <input
                    type="text"
                    value={form.designJson?.buttonText || 'Submit Form'}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        designJson: { ...p.designJson, buttonText: e.target.value },
                      }))
                    }
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5"
                  />
                </div>
              </>
            )}

            {inspectorTab === 'settings' && (
              <>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Public URL Slug</label>
                  <input
                    type="text"
                    value={form.slug || ''}
                    placeholder="auto-generated-from-name"
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        slug: e.target.value
                          .toLowerCase()
                          .replace(/[^a-z0-9-]+/g, '-')
                          .replace(/^-+/, ''),
                      }))
                    }
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Layout Mode</label>
                  <select
                    value={form.layoutMode}
                    onChange={(e) => setForm((p) => ({ ...p, layoutMode: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5"
                  >
                    <option value="SINGLE_PAGE">Single Page</option>
                    <option value="MULTI_STEP">Multi-Step Wizard</option>
                  </select>
                </div>
                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 p-2.5 font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={Boolean(form.settingsJson?.childSafetyMode)}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        settingsJson: { ...p.settingsJson, childSafetyMode: e.target.checked },
                      }))
                    }
                    className="h-4 w-4 rounded accent-emerald-600"
                  />
                  Child Safety Mode (Parent/Guardian Only)
                </label>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Thank You Title</label>
                  <input
                    type="text"
                    value={form.settingsJson?.thankYouTitle || ''}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        settingsJson: { ...p.settingsJson, thankYouTitle: e.target.value },
                      }))
                    }
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Thank You Message</label>
                  <textarea
                    rows={3}
                    value={form.settingsJson?.thankYouMessage || ''}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        settingsJson: { ...p.settingsJson, thankYouMessage: e.target.value },
                      }))
                    }
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Closed / Expired Message</label>
                  <textarea
                    rows={2}
                    value={form.settingsJson?.closedMessage || ''}
                    placeholder="This form is currently closed and no longer accepting submissions."
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        settingsJson: { ...p.settingsJson, closedMessage: e.target.value },
                      }))
                    }
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Expiry Date (Optional)</label>
                  <input
                    type="datetime-local"
                    value={form.settingsJson?.expiresAt || ''}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        settingsJson: { ...p.settingsJson, expiresAt: e.target.value },
                      }))
                    }
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5"
                  />
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Live Preview Modal */}
      {showPreviewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-slate-100 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-3">
              <div className="flex items-center gap-2">
                <Eye className="h-4 w-4 text-emerald-600" />
                <span className="text-sm font-bold text-slate-900">
                  Live Form Preview
                </span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 capitalize">
                  {viewport}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5">
                  {[
                    { id: 'desktop', icon: Monitor, label: 'Desktop' },
                    { id: 'tablet', icon: Tablet, label: 'Tablet' },
                    { id: 'mobile', icon: Smartphone, label: 'Mobile' },
                  ].map((v) => {
                    const Icon = v.icon;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setViewport(v.id)}
                        title={v.label}
                        className={`rounded-lg p-1.5 transition ${
                          viewport === v.id
                            ? 'bg-white text-emerald-600 shadow-xs'
                            : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => setShowPreviewModal(false)}
                  className="rounded-xl border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              <div className={`mx-auto transition-all duration-200 ${canvasMaxWidth}`}>
                <DynamicFormRenderer form={form} previewMode />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
