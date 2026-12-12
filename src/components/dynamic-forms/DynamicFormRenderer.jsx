'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eraser,
  FileText,
  Loader2,
  Plus,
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
  const sections = useMemo(() => {
    const raw = form?.sections || form?.currentVersion?.sections || [];
    return [...raw].sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0));
  }, [form]);

  const design = form?.designJson || form?.currentVersion?.designJson || {};
  const settings = form?.settingsJson || form?.currentVersion?.settingsJson || {};
  const layoutMode = form?.layoutMode || settings.layoutMode || 'SINGLE_PAGE';
  const themeColor = design.themeColor || '#04913c';
  const accentColor = design.accentColor || '#0b1547';

  const [answers, setAnswers] = useState(() => {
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
  });

  const [uploadedFiles, setUploadedFiles] = useState([]);
  const [uploadingKey, setUploadingKey] = useState(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState(null);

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
    setAnswers((prev) => ({ ...prev, [key]: val }));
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

  const handleNextStep = () => {
    if (!validateSections(activeSections)) return;
    setStepIndex((prev) => Math.min(prev + 1, visibleSections.length - 1));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    if (!validateSections(activeSections)) return;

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

  const isLastStep = stepIndex >= visibleSections.length - 1;

  return (
    <form onSubmit={handleSubmit} className="mx-auto w-full max-w-3xl space-y-6">
      <div
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        style={{ borderTop: `5px solid ${themeColor}` }}
      >
        {design.headerBadge && (
          <span
            className="mb-2 inline-block rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-wide"
            style={{ backgroundColor: `${themeColor}18`, color: themeColor }}
          >
            {design.headerBadge}
          </span>
        )}
        <h1 className="text-2xl font-bold" style={{ color: accentColor }}>
          {form?.name || 'Untitled Form'}
        </h1>
        {form?.description && (
          <p className="mt-1.5 text-sm text-slate-600">{form.description}</p>
        )}

        {layoutMode === 'MULTI_STEP' && visibleSections.length > 1 && (
          <div className="mt-5">
            <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-500">
              <span>
                Step {Math.min(stepIndex + 1, visibleSections.length)} of {visibleSections.length}
              </span>
              <span>{activeSections[0]?.title}</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${((stepIndex + 1) / visibleSections.length) * 100}%`,
                  backgroundColor: themeColor,
                }}
              />
            </div>
          </div>
        )}
      </div>

      {submitError && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{submitError}</span>
        </div>
      )}

      {activeSections.map((section) => {
        const fields = [...(section.fields || [])].sort(
          (a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0),
        );
        return (
          <div
            key={section.sectionKey}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <div className="mb-5 border-b border-slate-100 pb-3">
              <h2 className="text-lg font-semibold text-slate-900">{section.title}</h2>
              {section.description && (
                <p className="mt-1 text-xs text-slate-500">{section.description}</p>
              )}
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
                      <label className="mb-1.5 block text-sm font-medium text-slate-800">
                        {field.label}
                        {field.isRequired && <span className="ml-1 text-rose-500">*</span>}
                      </label>
                    )}
                    {renderFieldInput(field)}
                    {field.helpText && (
                      <p className="mt-1 text-xs text-slate-500">{field.helpText}</p>
                    )}
                    {errors[field.fieldKey] && (
                      <p className="mt-1 text-xs font-medium text-rose-600">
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

      <div className="flex items-center justify-between gap-3 pt-1">
        {layoutMode === 'MULTI_STEP' && stepIndex > 0 ? (
          <button
            type="button"
            onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <ChevronLeft className="h-4 w-4" />
            Previous
          </button>
        ) : (
          <div />
        )}

        {layoutMode === 'MULTI_STEP' && !isLastStep ? (
          <button
            type="button"
            onClick={handleNextStep}
            className="inline-flex items-center gap-1.5 rounded-xl px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-95"
            style={{ backgroundColor: themeColor }}
          >
            Next Step
            <ChevronRight className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl px-7 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60"
            style={{ backgroundColor: themeColor }}
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {design.buttonText || 'Submit Form'}
          </button>
        )}
      </div>
    </form>
  );
}
