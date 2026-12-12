'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  MessageSquarePlus,
  Printer,
  ShieldCheck,
  X,
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import {
  addSubmissionNote,
  dynamicFormsError,
  updateSubmissionStatus,
} from '@/modules/dynamic-forms/dynamic-forms-api';

const STATUS_OPTIONS = [
  'PENDING',
  'UNDER_REVIEW',
  'SHORTLISTED',
  'APPROVED',
  'REJECTED',
  'ARCHIVED',
];

export default function SubmissionDetailDrawer({
  submission,
  onClose,
  onUpdated,
}) {
  const [noteText, setNoteText] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  if (!submission) return null;

  const answers = submission.answersJson || {};
  const sections = submission.version?.sections || [];
  const consents = submission.consentJson?.consents || {};

  const handleStatusChange = async (nextStatus) => {
    setUpdatingStatus(true);
    try {
      await updateSubmissionStatus(submission.id, nextStatus);
      toast({ title: `Submission marked as ${nextStatus}` });
      onUpdated?.();
    } catch (err) {
      toast({
        title: 'Status update failed',
        description: dynamicFormsError(err),
        variant: 'destructive',
      });
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    setSavingNote(true);
    try {
      await addSubmissionNote(submission.id, noteText.trim());
      setNoteText('');
      toast({ title: 'Reviewer note added' });
      onUpdated?.();
    } catch (err) {
      toast({
        title: 'Failed to add note',
        description: dynamicFormsError(err),
        variant: 'destructive',
      });
    } finally {
      setSavingNote(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-slate-900">
                {submission.submittedByName || submission.submissionCode}
              </h2>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600">
                {submission.submissionCode}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              {submission.form?.name} • Version v{submission.version?.versionNumber || 1} •{' '}
              {new Date(submission.submittedAt).toLocaleString()}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
              title="Print Submission"
            >
              <Printer className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          {/* Status Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div>
              <div className="text-xs font-semibold text-slate-500">Review Status</div>
              <div className="text-sm font-bold text-slate-900">{submission.status}</div>
            </div>
            <div className="flex items-center gap-2">
              {updatingStatus && <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />}
              <select
                value={submission.status}
                onChange={(e) => handleStatusChange(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800"
              >
                {STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Section-wise Answers */}
          {sections.map((sec) => (
            <div key={sec.sectionKey} className="rounded-xl border border-slate-200 p-4">
              <h3 className="mb-3 border-b border-slate-100 pb-2 text-sm font-bold text-slate-900">
                {sec.title}
              </h3>
              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(sec.fields || [])
                  .filter((f) => !['section_heading', 'description', 'divider', 'terms'].includes(f.fieldType))
                  .map((field) => {
                    const val = answers[field.fieldKey];
                    const display = Array.isArray(val)
                      ? val.join(', ')
                      : typeof val === 'boolean'
                        ? val
                          ? 'Confirmed'
                          : 'Not Confirmed'
                        : val || '—';
                    return (
                      <div key={field.fieldKey} className="space-y-0.5">
                        <dt className="text-[11px] font-medium text-slate-500">{field.label}</dt>
                        {field.fieldType === 'signature' && typeof val === 'string' && val.startsWith('data:image') ? (
                          <dd>
                            <img
                              src={val}
                              alt="Signature"
                              className="h-16 rounded border border-slate-200 bg-white p-1"
                            />
                          </dd>
                        ) : (
                          <dd className="text-sm font-medium text-slate-900 break-words">{String(display)}</dd>
                        )}
                      </div>
                    );
                  })}
              </dl>
            </div>
          ))}

          {/* Consent Records */}
          {Object.keys(consents).length > 0 && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                <ShieldCheck className="h-4 w-4" />
                Verified Consent Records
              </div>
              <div className="space-y-1.5 text-xs">
                {Object.entries(consents).map(([key, rec]) => (
                  <div key={key} className="flex items-start justify-between gap-2">
                    <span className="text-slate-700">{rec.label}</span>
                    <span className="shrink-0 font-semibold text-emerald-700">
                      {rec.accepted ? (
                        <span className="inline-flex items-center gap-1">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Accepted
                        </span>
                      ) : (
                        'Declined'
                      )}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Uploaded Attachments */}
          {(submission.files || []).length > 0 && (
            <div className="rounded-xl border border-slate-200 p-4">
              <h3 className="mb-3 text-sm font-bold text-slate-900">Uploaded Files & Media</h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {submission.files.map((file) => (
                  <div
                    key={file.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      {file.mimeType?.startsWith('image/') ? (
                        <img
                          src={file.accessUrl || file.storageUrl}
                          alt={file.fileName}
                          className="h-10 w-10 shrink-0 rounded-lg object-cover"
                        />
                      ) : (
                        <FileText className="h-8 w-8 shrink-0 text-slate-400" />
                      )}
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-slate-800">
                          {file.fileName}
                        </div>
                        <div className="text-[10px] text-slate-500">{file.fieldKey}</div>
                      </div>
                    </div>
                    <a
                      href={file.accessUrl || file.storageUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </a>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Internal Notes */}
          <div className="rounded-xl border border-slate-200 p-4">
            <h3 className="mb-3 text-sm font-bold text-slate-900">Internal Reviewer Notes</h3>
            <form onSubmit={handleAddNote} className="mb-4 flex gap-2">
              <input
                type="text"
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Add internal review note..."
                className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-emerald-600"
              />
              <button
                type="submit"
                disabled={savingNote}
                className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <MessageSquarePlus className="h-3.5 w-3.5" />
                Add
              </button>
            </form>
            <div className="space-y-2">
              {(submission.notes || []).length === 0 ? (
                <p className="text-xs text-slate-400">No internal notes yet.</p>
              ) : (
                submission.notes.map((n) => (
                  <div key={n.id} className="rounded-lg bg-slate-50 p-2.5 text-xs">
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span className="font-semibold text-slate-700">{n.authorName}</span>
                      <span>{new Date(n.createdAt).toLocaleString()}</span>
                    </div>
                    <p className="mt-1 text-slate-800">{n.note}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
