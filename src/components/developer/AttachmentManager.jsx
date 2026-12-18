'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Loader2,
  Paperclip,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { devApiGet, devApiUpload } from '@/lib/api/developer-client';

function isImageAttachment(att) {
  const name = String(att?.fileName || att?.name || att?.key || att?.url || '').toLowerCase();
  const mime = String(att?.mimeType || att?.fileType || '').toLowerCase();
  return mime.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(name);
}

export function AttachmentManager({
  attachments = [],
  onChange,
  onAttachImmediate,
  editable = true,
  label = 'Attachments (PNG, JPG, WEBP, PDF)',
}) {
  const [signedUrls, setSignedUrls] = useState({});
  const [uploading, setUploading] = useState(false);
  const [failedFile, setFailedFile] = useState(null);
  const [lightbox, setLightbox] = useState(null);
  const inputRef = useRef(null);

  const list = Array.isArray(attachments) ? attachments : [];

  useEffect(() => {
    let active = true;
    const keys = list
      .map((a) => (typeof a === 'string' ? a : a?.key || a?.url))
      .filter((k) => k && !signedUrls[k] && !String(k).startsWith('blob:'));

    if (keys.length === 0) return undefined;

    Promise.all(
      keys.map(async (k) => {
        try {
          const res = await devApiGet(`/dev-app/attachments/signed-url?key=${encodeURIComponent(k)}`);
          return [k, res?.url || k];
        } catch {
          return [k, null];
        }
      }),
    ).then((pairs) => {
      if (!active) return;
      setSignedUrls((prev) => {
        const next = { ...prev };
        for (const [k, u] of pairs) {
          if (u) next[k] = u;
        }
        return next;
      });
    });

    return () => {
      active = false;
    };
  }, [list, signedUrls]);

  const uploadSingleFile = async (file) => {
    setUploading(true);
    setFailedFile(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const uploaded = await devApiUpload('/dev-app/attachments', fd);
      const item = {
        key: uploaded.key || uploaded.url,
        url: uploaded.url || uploaded.key,
        fileName: uploaded.fileName || file.name,
        mimeType: uploaded.mimeType || file.type,
        fileSize: uploaded.fileSize || file.size,
      };
      if (onAttachImmediate) {
        await onAttachImmediate([item]);
      } else if (onChange) {
        onChange([...list, item]);
      }
      toast.success(`Uploaded ${file.name}`);
    } catch (err) {
      setFailedFile(file);
      toast.error(err?.message || `Failed to upload ${file.name}`);
    } finally {
      setUploading(false);
    }
  };

  const handleFiles = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    for (const f of files) {
      await uploadSingleFile(f);
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
          <Paperclip className="h-3.5 w-3.5 text-emerald-600" />
          {label} ({list.length})
        </span>
        {editable && (
          <>
            <input
              ref={inputRef}
              type="file"
              multiple
              accept=".png,.jpg,.jpeg,.webp,.pdf,image/png,image/jpeg,image/webp,application/pdf"
              className="hidden"
              onChange={handleFiles}
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-50"
            >
              {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
              {uploading ? 'Uploading…' : 'Attach Image / File'}
            </button>
          </>
        )}
      </div>

      {failedFile && (
        <div className="flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          <span className="truncate">Upload failed: {failedFile.name}</span>
          <button
            type="button"
            onClick={() => uploadSingleFile(failedFile)}
            className="inline-flex items-center gap-1 font-semibold underline"
          >
            <RefreshCw className="h-3 w-3" /> Retry
          </button>
        </div>
      )}

      {list.length > 0 && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {list.map((att, idx) => {
            const key = typeof att === 'string' ? att : att?.key || att?.url;
            const resolvedUrl = signedUrls[key] || (String(key).startsWith('http') ? key : null);
            const name = typeof att === 'string' ? `Attachment ${idx + 1}` : att?.fileName || att?.name || `File ${idx + 1}`;
            const isImg = isImageAttachment(att);

            return (
              <div key={`${key}-${idx}`} className="group relative overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                {isImg && resolvedUrl ? (
                  <button
                    type="button"
                    onClick={() => setLightbox({ url: resolvedUrl, name })}
                    className="block h-24 w-full overflow-hidden bg-slate-100"
                  >
                    <img src={resolvedUrl} alt={name} className="h-full w-full object-cover transition group-hover:scale-105" />
                  </button>
                ) : (
                  <div className="flex h-24 flex-col items-center justify-center gap-1 p-2 text-slate-500">
                    {isImg ? <ImageIcon className="h-6 w-6" /> : <FileText className="h-6 w-6" />}
                    <span className="max-w-full truncate text-[10px]">{name}</span>
                  </div>
                )}

                <div className="flex items-center justify-between gap-1 border-t border-slate-200 bg-white px-2 py-1">
                  <span className="truncate text-[10px] font-medium text-slate-700">{name}</span>
                  <div className="flex shrink-0 items-center gap-1">
                    {resolvedUrl && (
                      <a
                        href={resolvedUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Open / Download"
                        className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-emerald-700"
                      >
                        <Download className="h-3 w-3" />
                      </a>
                    )}
                    {editable && onChange && (
                      <button
                        type="button"
                        title="Remove"
                        onClick={() => onChange(list.filter((_, i) => i !== idx))}
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setLightbox(null)}
        >
          <div className="relative max-h-[90vh] max-w-4xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-2 flex items-center justify-between text-white">
              <span className="truncate text-sm font-semibold">{lightbox.name}</span>
              <div className="flex items-center gap-2">
                <a
                  href={lightbox.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg bg-white/15 px-2.5 py-1 text-xs hover:bg-white/25 inline-flex items-center gap-1"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Open
                </a>
                <button
                  type="button"
                  onClick={() => setLightbox(null)}
                  className="rounded-lg bg-white/15 p-1.5 hover:bg-white/25"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <img src={lightbox.url} alt={lightbox.name} className="max-h-[82vh] rounded-lg object-contain" />
          </div>
        </div>
      )}
    </div>
  );
}
