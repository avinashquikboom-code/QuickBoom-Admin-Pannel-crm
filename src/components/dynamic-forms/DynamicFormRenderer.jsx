'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eraser,
  FileText,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Star,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { evaluateClientCondition } from '@/modules/dynamic-forms/field-catalog';

const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'https://api.qbapp.online/api/v1'
).replace(/\/$/, '');

function SignaturePad({ value, onChange, disabled, accentColor = '#04913c' }) {
  const canvasRef = useRef(null);
  const drawingRef = useRef(false);

  const getCoords = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const startDraw = (e) => {
    if (disabled) return;
    drawingRef.current = true;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const { x, y } = getCoords(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const draw = (e) => {
    if (!drawingRef.current || disabled) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const { x, y } = getCoords(e);
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#0f172a';
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const endDraw = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    if (canvasRef.current && onChange) {
      onChange(canvasRef.current.toDataURL('image/png'));
    }
  };

  const clear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
    onChange?.('');
  };

  return (
    <div className="space-y-2">
      <div className="relative overflow-hidden rounded-xl border border-slate-300 bg-white">
        <canvas
          ref={canvasRef}
          width={560}
          height={150}
          onMouseDown={startDraw}
          onMouseMove={draw}
          onMouseUp={endDraw}
          onMouseLeave={endDraw}
          onTouchStart={startDraw}
          onTouchMove={draw}
          onTouchEnd={endDraw}
          className="h-36 w-full cursor-crosshair touch-none"
        />
        {!value && (
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-slate-400">
            Sign here using mouse or touch
          </span>
        )}
      </div>
      <div className="flex items-center justify-between text-xs text-slate-500">
        <span style={{ color: value ? accentColor : undefined }}>
          {value ? 'Signature captured' : 'Awaiting signature'}
        </span>
        {!disabled && (
          <button
            type="button"
            onClick={clear}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-slate-600 hover:bg-slate-100"
          >
            <Eraser className="h-3.5 w-3.5" />
            Clear
          </button>
        )}
      </div>
    </div>
  );
}

export default function DynamicFormRenderer({
  form,
  previewMode = false,
  onSubmitted,
}) {
  const formTopRef = useRef(null);
  const sections = useMemo(() => {
    const raw = form?.sections || form?.currentVersion?.sections || [];
    return [...raw].sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0));
  }, [form]);

  const design = form?.designJson || form?.currentVersion?.designJson || {};
  const settings = form?.settingsJson || form?.currentVersion?.settingsJson || {};
  const layoutMode = form?.layoutMode || settings.layoutMode || 'SINGLE_PAGE';
  const themeColor = design.themeColor || '#04913c';
  const accentColor = design.accentColor || '#0b1547';
  const draftStorageKey =
    !previewMode && form?.slug ? `hopkid_form_draft_${form.slug}` : null;

  const buildInitialAnswers = () => {
    const init = {};
    sections.forEach((sec) => {
      (sec.fields || []).forEach((f) => {
        if (f.fieldType === 'consent_checkbox') {
          init[f.fieldKey] = false;
        } else if (f.defaultValue !== undefined && f.defaultValue !== null) {
          init[f.fieldKey] = f.defaultValue;
        }
      });
    });
    return init;
  };

  const [answers, setAnswers] = useState(buildInitialAnswers);
  const [uploadedFiles, setUploadedFiles] = useState([]);
  const [uploadingKey, setUploadingKey] = useState(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [savingStep, setSavingStep] = useState(false);
  const [draftRestored, setDraftRestored] = useState(false);
  const [draftSavedNotice, setDraftSavedNotice] = useState(false);
  const [receipt, setReceipt] = useState(null);

  useEffect(() => {
    if (!draftStorageKey || typeof window === 'undefined') return;
    try {
      const raw = window.localStorage.getItem(draftStorageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
      if (parsed?.savedAt && Date.now() - parsed.savedAt > sevenDaysMs) {
        window.localStorage.removeItem(draftStorageKey);
        return;
      }
      if (parsed?.answers && typeof parsed.answers === 'object') {
        setAnswers((prev) => ({ ...prev, ...parsed.answers }));
        if (typeof parsed.stepIndex === 'number' && parsed.stepIndex >= 0) {
          setStepIndex(parsed.stepIndex);
        }
        setDraftRestored(true);
      }
    } catch {
      // Ignore corrupt draft
    }
  }, [draftStorageKey]);

  const persistDraft = (nextAnswers, nextStep) => {
    if (!draftStorageKey || typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        draftStorageKey,
        JSON.stringify({
          answers: nextAnswers,
          stepIndex: nextStep,
          savedAt: Date.now(),
        }),
      );
      setDraftSavedNotice(true);
      window.setTimeout(() => setDraftSavedNotice(false), 2000);
    } catch {
      // Ignore storage quota errors
    }
  };

  const clearDraft = () => {
    if (draftStorageKey && typeof window !== 'undefined') {
      window.localStorage.removeItem(draftStorageKey);
    }
    setAnswers(buildInitialAnswers());
    setStepIndex(0);
    setErrors({});
    setDraftRestored(false);
  };

  const visibleSections = useMemo(
    () =>
      sections.filter(
        (sec) => sec.isVisible !== false && evaluateClientCondition(sec.conditionalLogic, answers),
      ),
    [sections, answers],
  );

  const activeSections =
    layoutMode === 'MULTI_STEP' && visibleSections.length > 0
      ? [visibleSections[Math.min(stepIndex, visibleSections.length - 1)]]
      : visibleSections;

  const setFieldValue = (key, val) => {
    setAnswers((prev) => {
      const next = { ...prev, [key]: val };
      // Auto-calculate age when a Date of Birth field changes
      const changedField = sections
        .flatMap((s) => s.fields || [])
        .find((f) => f.fieldKey === key);
      if (
        changedField &&
        (changedField.fieldType === 'dob' ||
          key.toLowerCase().includes('dob') ||
          key.toLowerCase().includes('birth'))
      ) {
        const dobDate = new Date(val);
        if (!Number.isNaN(dobDate.getTime())) {
          const today = new Date();
          let age = today.getFullYear() - dobDate.getFullYear();
          const m = today.getMonth() - dobDate.getMonth();
          if (m < 0 || (m === 0 && today.getDate() < dobDate.getDate())) {
            age -= 1;
          }
          if (age >= 0 && age <= 120) {
            const ageField = sections
              .flatMap((s) => s.fields || [])
              .find(
                (f) =>
                  f.fieldType === 'age' ||
                  f.fieldKey.toLowerCase() === 'age' ||
                  f.fieldKey.toLowerCase().includes('child_age'),
              );
            if (ageField) {
              next[ageField.fieldKey] = String(age);
            }
          }
        }
      }
      return next;
    });
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handleFileUpload = async (field, fileList) => {
    const file = fileList?.[0];
    if (!file) return;
    if (previewMode) {
      const mockRef = {
        fieldKey: field.fieldKey,
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        fileSize: file.size,
        storageKey: `preview/${file.name}`,
        storageUrl: URL.createObjectURL(file),
      };
      setUploadedFiles((prev) => [
        ...prev.filter((f) => f.fieldKey !== field.fieldKey),
        mockRef,
      ]);
      setFieldValue(field.fieldKey, file.name);
      return;
    }

    setUploadingKey(field.fieldKey);
    setSubmitError('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch(
        `${API_BASE}/public/forms/${encodeURIComponent(form.slug)}/upload?fieldKey=${encodeURIComponent(field.fieldKey)}`,
        { method: 'POST', body: fd },
      );
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.message || 'File upload failed');
      }
      const uploaded = json?.data || json;
      setUploadedFiles((prev) => [
        ...prev.filter((f) => f.fieldKey !== field.fieldKey),
        uploaded,
      ]);
      setFieldValue(field.fieldKey, uploaded.storageUrl);
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        [field.fieldKey]: err?.message || 'Upload failed',
      }));
    } finally {
      setUploadingKey(null);
    }
  };

  const validateSections = (targetSections) => {
    const nextErrors = {};
    targetSections.forEach((sec) => {
      (sec.fields || []).forEach((f) => {
        if (['section_heading', 'description', 'divider'].includes(f.fieldType)) return;
        if (f.isHidden && f.fieldType !== 'hidden') return;
        if (!evaluateClientCondition(f.conditionalLogic, answers)) return;

        const val = answers[f.fieldKey];
        if (f.fieldType === 'consent_checkbox') {
          if (f.isRequired && val !== true) {
            nextErrors[f.fieldKey] = 'Please confirm this required consent.';
          }
          return;
        }
        const empty =
          val === undefined ||
          val === null ||
          (typeof val === 'string' && val.trim() === '') ||
          (Array.isArray(val) && val.length === 0);

        if (f.isRequired && empty) {
          nextErrors[f.fieldKey] = `${f.label} is required.`;
        }
      });
    });
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const scrollToTop = () => {
    formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleNextStep = () => {
    if (savingStep || submitting) return;
    if (!validateSections(activeSections)) {
      scrollToTop();
      return;
    }
    setSavingStep(true);
    const nextStep = Math.min(stepIndex + 1, visibleSections.length - 1);
    persistDraft(answers, nextStep);
    setStepIndex(nextStep);
    setSavingStep(false);
    scrollToTop();
  };

  const handlePrevStep = () => {
    if (savingStep || submitting) return;
    const prevStep = Math.max(0, stepIndex - 1);
    persistDraft(answers, prevStep);
    setStepIndex(prevStep);
    scrollToTop();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitError('');

    // Validate all visible steps before final submission
    for (let i = 0; i < visibleSections.length; i++) {
      if (!validateSections([visibleSections[i]])) {
        if (layoutMode === 'MULTI_STEP') {
          setStepIndex(i);
        }
        scrollToTop();
        return;
      }
    }

    if (previewMode) {
      setReceipt({
        submissionCode: 'PREVIEW-MODE',
        thankYouTitle: settings.thankYouTitle || 'Preview Submission Validated!',
        thankYouMessage:
          settings.thankYouMessage ||
          'All required fields, conditional logic, and consents passed validation.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(
        `${API_BASE}/public/forms/${encodeURIComponent(form.slug)}/submit`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            answers,
            files: uploadedFiles,
            metadata: { layoutMode },
          }),
        },
      );
      const json = await res.json();
      if (!res.ok) {
        if (Array.isArray(json?.errors)) {
          const mapped = {};
          json.errors.forEach((err) => {
            mapped[err.fieldKey] = err.message;
          });
          setErrors(mapped);
        }
        throw new Error(json?.message || 'Unable to submit form.');
      }
      const data = json?.data || json;
      if (draftStorageKey && typeof window !== 'undefined') {
        window.localStorage.removeItem(draftStorageKey);
      }
      setDraftRestored(false);
      setReceipt(data);
      onSubmitted?.(data);
    } catch (err) {
      setSubmitError(err?.message || 'Submission failed. Please review your entries.');
    } finally {
      setSubmitting(false);
    }
  };

  if (receipt) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-emerald-200 bg-white p-8 text-center shadow-sm">
        <div
          className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full"
          style={{ backgroundColor: `${themeColor}15`, color: themeColor }}
        >
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <h2 className="text-2xl font-bold text-slate-900">{receipt.thankYouTitle}</h2>
        <p className="mt-2 text-sm text-slate-600">{receipt.thankYouMessage}</p>
        {receipt.submissionCode && (
          <div className="mt-5 inline-flex items-center gap-2 rounded-lg bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-700">
            Reference ID: <span className="font-mono text-slate-900">{receipt.submissionCode}</span>
          </div>
        )}
      </div>
    );
  }

  const renderFieldInput = (field) => {
    const val = answers[field.fieldKey];
    const baseInput =
      'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15';
    const options = Array.isArray(field.optionsJson) ? field.optionsJson : [];
    const uploaded = uploadedFiles.find((f) => f.fieldKey === field.fieldKey);

    switch (field.fieldType) {
      case 'section_heading':
        return (
          <div className="border-b border-slate-200 pb-2 pt-2">
            <h4 className="text-base font-bold text-slate-900">{field.label}</h4>
            {field.description && <p className="mt-0.5 text-xs text-slate-500">{field.description}</p>}
          </div>
        );
      case 'description':
        return (
          <div className="rounded-xl bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-600">
            {field.description || field.label}
          </div>
        );
      case 'divider':
        return <hr className="my-2 border-slate-200" />;
      case 'hidden':
        return null;
      case 'long_text':
      case 'address':
        return (
          <textarea
            rows={field.fieldType === 'address' ? 2 : 3}
            value={val || ''}
            placeholder={field.placeholder || ''}
            readOnly={field.isReadOnly}
            onChange={(e) => setFieldValue(field.fieldKey, e.target.value)}
            className={baseInput}
          />
        );
      case 'email':
        return (
          <input
            type="email"
            value={val || ''}
            placeholder={field.placeholder || 'name@example.com'}
            onChange={(e) => setFieldValue(field.fieldKey, e.target.value)}
            className={baseInput}
          />
        );
      case 'phone':
        return (
          <input
            type="tel"
            value={val || ''}
            placeholder={field.placeholder || '+91 9876543210'}
            onChange={(e) => setFieldValue(field.fieldKey, e.target.value)}
            className={baseInput}
          />
        );
      case 'number':
      case 'age':
        return (
          <input
            type="number"
            value={val ?? ''}
            min={field.validationJson?.min}
            max={field.validationJson?.max}
            placeholder={field.placeholder || ''}
            onChange={(e) => setFieldValue(field.fieldKey, e.target.value)}
            className={baseInput}
          />
        );
      case 'date':
      case 'dob':
        return (
          <input
            type="date"
            value={val || ''}
            onChange={(e) => setFieldValue(field.fieldKey, e.target.value)}
            className={baseInput}
          />
        );
      case 'time':
        return (
          <input
            type="time"
            value={val || ''}
            onChange={(e) => setFieldValue(field.fieldKey, e.target.value)}
            className={baseInput}
          />
        );
      case 'url':
        return (
          <input
            type="url"
            value={val || ''}
            placeholder={field.placeholder || 'https://...'}
            onChange={(e) => setFieldValue(field.fieldKey, e.target.value)}
            className={baseInput}
          />
        );
      case 'dropdown':
      case 'single_select':
        return (
          <select
            value={val || ''}
            onChange={(e) => setFieldValue(field.fieldKey, e.target.value)}
            className={baseInput}
          >
            <option value="">Select {field.label}</option>
            {options.map((opt) => (
              <option key={String(opt)} value={String(opt)}>
                {String(opt)}
              </option>
            ))}
          </select>
        );
      case 'radio':
      case 'yes_no': {
        const list = options.length > 0 ? options : ['Yes', 'No'];
        return (
          <div className="flex flex-wrap gap-2.5 pt-1">
            {list.map((opt) => {
              const selected = String(val) === String(opt);
              return (
                <button
                  key={String(opt)}
                  type="button"
                  onClick={() => setFieldValue(field.fieldKey, String(opt))}
                  className={`rounded-xl border px-4 py-2 text-sm font-medium transition ${
                    selected
                      ? 'border-transparent text-white shadow-sm'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                  style={selected ? { backgroundColor: themeColor } : undefined}
                >
                  {String(opt)}
                </button>
              );
            })}
          </div>
        );
      }
      case 'multi_select':
      case 'checkbox': {
        const current = Array.isArray(val) ? val : [];
        const toggle = (opt) => {
          const exists = current.includes(opt);
          setFieldValue(
            field.fieldKey,
            exists ? current.filter((i) => i !== opt) : [...current, opt],
          );
        };
        return (
          <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
            {options.map((opt) => {
              const checked = current.includes(String(opt));
              return (
                <label
                  key={String(opt)}
                  className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-sm transition ${
                    checked ? 'border-emerald-500 bg-emerald-50/60 text-slate-900' : 'border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggle(String(opt))}
                    className="h-4 w-4 rounded accent-emerald-600"
                  />
                  <span>{String(opt)}</span>
                </label>
              );
            })}
          </div>
        );
      }
      case 'rating':
        return (
          <div className="flex items-center gap-2 pt-1">
            {[1, 2, 3, 4, 5].map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => setFieldValue(field.fieldKey, num)}
                className="rounded-lg p-1 transition hover:scale-110"
              >
                <Star
                  className="h-6 w-6"
                  fill={Number(val) >= num ? '#f59e0b' : 'none'}
                  stroke={Number(val) >= num ? '#f59e0b' : '#94a3b8'}
                />
              </button>
            ))}
          </div>
        );
      case 'linear_scale':
        return (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => {
              const active = Number(val) === num;
              return (
                <button
                  key={num}
                  type="button"
                  onClick={() => setFieldValue(field.fieldKey, num)}
                  className={`h-9 w-9 rounded-lg border text-xs font-semibold transition ${
                    active ? 'border-transparent text-white' : 'border-slate-300 bg-white text-slate-700'
                  }`}
                  style={active ? { backgroundColor: themeColor } : undefined}
                >
                  {num}
                </button>
              );
            })}
          </div>
        );
      case 'image_upload':
      case 'video_upload':
      case 'audio_upload':
      case 'file_upload': {
        const accept =
          field.fieldType === 'image_upload'
            ? 'image/*'
            : field.fieldType === 'video_upload'
              ? 'video/*'
              : field.fieldType === 'audio_upload'
                ? 'audio/*'
                : '*/*';
        return (
          <div className="space-y-2">
            <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-4 py-5 text-center transition hover:border-emerald-500 hover:bg-emerald-50/30">
              {uploadingKey === field.fieldKey ? (
                <Loader2 className="h-6 w-6 animate-spin text-emerald-600" />
              ) : (
                <UploadCloud className="h-6 w-6 text-slate-400" />
              )}
              <span className="text-xs font-medium text-slate-700">
                {uploaded ? `Uploaded: ${uploaded.fileName}` : 'Click to upload file'}
              </span>
              <input
                type="file"
                accept={accept}
                className="hidden"
                onChange={(e) => handleFileUpload(field, e.target.files)}
              />
            </label>
            {uploaded && field.fieldType === 'image_upload' && uploaded.storageUrl && (
              <img
                src={uploaded.storageUrl}
                alt={uploaded.fileName}
                className="h-24 w-24 rounded-lg border border-slate-200 object-cover"
              />
            )}
          </div>
        );
      }
      case 'terms':
        return (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed whitespace-pre-line text-slate-700">
            <div className="mb-1 flex items-center gap-1.5 font-semibold text-slate-900">
              <FileText className="h-4 w-4 text-emerald-600" />
              {field.label}
            </div>
            {field.description}
          </div>
        );
      case 'consent_checkbox':
        return (
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 text-sm text-slate-800">
            <input
              type="checkbox"
              checked={val === true}
              onChange={(e) => setFieldValue(field.fieldKey, e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 rounded accent-emerald-600"
            />
            <span>
              {field.label}
              {field.isRequired && <span className="ml-1 text-rose-500">*</span>}
            </span>
          </label>
        );
      case 'signature':
        return (
          <SignaturePad
            value={val}
            onChange={(dataUrl) => setFieldValue(field.fieldKey, dataUrl)}
            accentColor={themeColor}
          />
        );
      case 'repeater': {
        const entries = Array.isArray(val) ? val : [''];
        return (
          <div className="space-y-2">
            {entries.map((item, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  type="text"
                  value={item}
                  placeholder={`Entry #${idx + 1}`}
                  onChange={(e) => {
                    const next = [...entries];
                    next[idx] = e.target.value;
                    setFieldValue(field.fieldKey, next);
                  }}
                  className={baseInput}
                />
                {entries.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setFieldValue(
                        field.fieldKey,
                        entries.filter((_, i) => i !== idx),
                      )
                    }
                    className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
            <button
              type="button"
              onClick={() => setFieldValue(field.fieldKey, [...entries, ''])}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Another Entry
            </button>
          </div>
        );
      }
      default:
        return (
          <input
            type="text"
            value={val || ''}
            placeholder={field.placeholder || ''}
            readOnly={field.isReadOnly}
            onChange={(e) => setFieldValue(field.fieldKey, e.target.value)}
            className={baseInput}
          />
        );
    }
  };

  const safeStepIndex = Math.min(stepIndex, Math.max(0, visibleSections.length - 1));
  const isLastStep = safeStepIndex >= visibleSections.length - 1;

  return (
    <form
      ref={formTopRef}
      onSubmit={handleSubmit}
      className="mx-auto w-full max-w-3xl space-y-5 pb-6"
    >
      {/* Branded HOPKID Form Header */}
      <div
        className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm"
        style={{ borderTop: `5px solid ${themeColor}` }}
      >
        {design.bannerUrl && (
          <img
            src={design.bannerUrl}
            alt={form?.name || 'Form Banner'}
            className="h-36 w-full object-cover sm:h-44"
          />
        )}
        <div className="bg-gradient-to-br from-emerald-50/60 via-white to-pink-50/40 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2">
              <span
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-xs font-extrabold text-white shadow-xs"
                style={{ backgroundColor: themeColor }}
              >
                HK
              </span>
              <span
                className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wide"
                style={{ backgroundColor: `${themeColor}18`, color: themeColor }}
              >
                <Sparkles className="h-3 w-3" />
                {design.headerBadge || 'HOPKID Official Form'}
              </span>
            </div>

            {(draftRestored || draftSavedNotice) && (
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                  <Save className="h-3 w-3" />
                  {draftSavedNotice ? 'Draft saved' : 'Draft restored'}
                </span>
                {draftRestored && (
                  <button
                    type="button"
                    onClick={clearDraft}
                    className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset
                  </button>
                )}
              </div>
            )}
          </div>

          <h1
            className="mt-3 text-xl font-extrabold tracking-tight sm:text-2xl"
            style={{ color: accentColor }}
          >
            {form?.name || 'Untitled Form'}
          </h1>
          {form?.description && (
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              {form.description}
            </p>
          )}

          {/* Multi-step Stepper: Horizontal on Desktop, Compact on Mobile */}
          {layoutMode === 'MULTI_STEP' && visibleSections.length > 1 && (
            <div className="mt-5 border-t border-slate-200/70 pt-4">
              {/* Desktop Horizontal Stepper */}
              <div className="hidden items-start justify-between gap-2 sm:flex">
                {visibleSections.map((sec, idx) => {
                  const completed = idx < safeStepIndex;
                  const active = idx === safeStepIndex;
                  return (
                    <button
                      key={sec.sectionKey}
                      type="button"
                      disabled={idx > safeStepIndex}
                      onClick={() => {
                        if (idx <= safeStepIndex) {
                          setStepIndex(idx);
                          scrollToTop();
                        }
                      }}
                      className={`group flex flex-1 flex-col items-center text-center transition ${
                        idx <= safeStepIndex ? 'cursor-pointer' : 'cursor-default opacity-60'
                      }`}
                    >
                      <div className="flex w-full items-center">
                        <div
                          className={`h-0.5 flex-1 ${
                            idx === 0 ? 'bg-transparent' : idx <= safeStepIndex ? '' : 'bg-slate-200'
                          }`}
                          style={{
                            backgroundColor:
                              idx > 0 && idx <= safeStepIndex ? themeColor : undefined,
                          }}
                        />
                        <div
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold transition ${
                            completed || active
                              ? 'text-white shadow-xs'
                              : 'border border-slate-300 bg-white text-slate-500'
                          }`}
                          style={{
                            backgroundColor: completed || active ? themeColor : undefined,
                          }}
                        >
                          {completed ? <Check className="h-4 w-4" /> : idx + 1}
                        </div>
                        <div
                          className={`h-0.5 flex-1 ${
                            idx === visibleSections.length - 1
                              ? 'bg-transparent'
                              : idx < safeStepIndex
                                ? ''
                                : 'bg-slate-200'
                          }`}
                          style={{
                            backgroundColor:
                              idx < safeStepIndex ? themeColor : undefined,
                          }}
                        />
                      </div>
                      <span
                        className={`mt-1.5 line-clamp-2 text-[11px] leading-tight ${
                          active
                            ? 'font-bold text-slate-900'
                            : completed
                              ? 'font-semibold text-emerald-700'
                              : 'font-medium text-slate-500'
                        }`}
                      >
                        {sec.title}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Mobile Compact Progress Indicator */}
              <div className="sm:hidden">
                <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-700">
                  <span>
                    Step {safeStepIndex + 1} of {visibleSections.length}
                  </span>
                  <span className="truncate pl-2 text-emerald-700">
                    {activeSections[0]?.title}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${((safeStepIndex + 1) / visibleSections.length) * 100}%`,
                      backgroundColor: themeColor,
                    }}
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {submitError && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{submitError}</span>
        </div>
      )}

      {activeSections.map((section, sIdx) => {
        const displayIdx =
          layoutMode === 'MULTI_STEP' ? safeStepIndex + 1 : sIdx + 1;
        const fields = [...(section.fields || [])].sort(
          (a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0),
        );
        return (
          <div
            key={section.sectionKey}
            className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm sm:p-6"
          >
            <div className="mb-5 flex items-start gap-3 border-b border-slate-100 pb-3.5">
              <span
                className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-white"
                style={{ backgroundColor: themeColor }}
              >
                {displayIdx}
              </span>
              <div>
                <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                  {section.title}
                </h2>
                {section.description && (
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                    {section.description}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-6">
              {fields.map((field) => {
                if (!evaluateClientCondition(field.conditionalLogic, answers)) {
                  return null;
                }
                const spanClass =
                  field.width === 'third'
                    ? 'md:col-span-2'
                    : field.width === 'half'
                      ? 'md:col-span-3'
                      : 'md:col-span-6';
                const hideLabel = [
                  'section_heading',
                  'description',
                  'divider',
                  'terms',
                  'consent_checkbox',
                  'hidden',
                ].includes(field.fieldType);

                return (
                  <div key={field.fieldKey} className={spanClass}>
                    {!hideLabel && (
                      <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                        {field.label}
                        {field.isRequired && (
                          <span className="ml-1 text-rose-500">*</span>
                        )}
                      </label>
                    )}
                    {renderFieldInput(field)}
                    {field.helpText && (
                      <p className="mt-1 text-xs text-slate-500">{field.helpText}</p>
                    )}
                    {errors[field.fieldKey] && (
                      <p className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-rose-600">
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                        {errors[field.fieldKey]}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}

      {/* Navigation Footer */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm">
        <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          {layoutMode === 'MULTI_STEP' && safeStepIndex > 0 ? (
            <button
              type="button"
              disabled={savingStep || submitting}
              onClick={handlePrevStep}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 sm:w-auto sm:py-2.5"
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </button>
          ) : (
            <div className="hidden sm:block" />
          )}

          {layoutMode === 'MULTI_STEP' && !isLastStep ? (
            <button
              type="button"
              disabled={savingStep || submitting}
              onClick={handleNextStep}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60 sm:w-auto sm:py-2.5"
              style={{ backgroundColor: themeColor }}
            >
              {savingStep && <Loader2 className="h-4 w-4 animate-spin" />}
              Save &amp; Next
              <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={submitting || savingStep}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl px-7 py-3 text-sm font-bold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60 sm:w-auto"
              style={{ backgroundColor: themeColor }}
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {design.buttonText || 'Submit Registration'}
            </button>
          )}
        </div>
      </div>
    </form>
  );
}
