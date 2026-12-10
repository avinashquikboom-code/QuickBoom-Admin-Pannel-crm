'use client';

import * as React from 'react';
import { useParams } from 'next/navigation';
import { Download, Eye, FileText, Image, Film, Music, Archive, FileCode, AlertTriangle, Clock, ShieldOff, Loader2 } from 'lucide-react';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';

const FILE_ICONS = {
  PDF: FileText,
  WORD: FileText,
  EXCEL: FileText,
  POWERPOINT: FileText,
  IMAGE: Image,
  VIDEO: Film,
  AUDIO: Music,
  ARCHIVE: Archive,
  TEXT: FileCode,
  OTHER: FileText,
};

function formatBytes(bytes) {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

function isPreviewable(mimeType, extension) {
  if (!mimeType) return false;
  if (mimeType.startsWith('image/')) return true;
  if (mimeType === 'application/pdf') return true;
  if (mimeType.startsWith('text/')) return true;
  if (mimeType.startsWith('video/')) return true;
  if (mimeType.startsWith('audio/')) return true;
  return false;
}

export default function PublicSharedFilePage() {
  const params = useParams();
  const token = params?.token;

  const [data, setData] = React.useState(null);
  const [error, setError] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [previewUrl, setPreviewUrl] = React.useState(null);
  const [previewLoading, setPreviewLoading] = React.useState(false);
  const [downloading, setDownloading] = React.useState(false);

  React.useEffect(() => {
    if (!token) return;
    setLoading(true);
    fetch(`${API_BASE}/api/v1/shared/file/${encodeURIComponent(token)}`)
      .then(async (res) => {
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.message || `Access denied (${res.status})`);
        }
        return res.json();
      })
      .then((res) => {
        const d = res?.data ?? res;
        setData(d);
        if (d.canPreview && isPreviewable(d.mimeType, d.extension)) {
          loadPreview();
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [token]);

  const loadPreview = async () => {
    setPreviewLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/shared/file/${encodeURIComponent(token)}/content?mode=preview`);
      if (!res.ok) throw new Error('Preview unavailable');
      const blob = await res.blob();
      setPreviewUrl(URL.createObjectURL(blob));
    } catch {
      setPreviewUrl(null);
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/shared/file/${encodeURIComponent(token)}/content?mode=download`);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message || 'Download failed');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = data?.fileName || 'download';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      alert(err.message);
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-center">
          <Loader2 className="mx-auto size-8 animate-spin text-slate-400" />
          <p className="mt-3 text-sm text-slate-500">Verifying access...</p>
        </div>
      </div>
    );
  }

  if (error) {
    const isExpired = error.toLowerCase().includes('expired');
    const isRevoked = error.toLowerCase().includes('revoked');
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className={`mx-auto flex size-14 items-center justify-center rounded-2xl ${isExpired ? 'bg-amber-50' : isRevoked ? 'bg-rose-50' : 'bg-slate-100'}`}>
            {isExpired ? <Clock className="size-7 text-amber-600" /> : isRevoked ? <ShieldOff className="size-7 text-rose-600" /> : <AlertTriangle className="size-7 text-slate-500" />}
          </div>
          <h1 className="mt-4 text-xl font-bold text-slate-900">
            {isExpired ? 'Link Expired' : isRevoked ? 'Link Revoked' : 'Access Denied'}
          </h1>
          <p className="mt-2 text-sm text-slate-600">{error}</p>
          <p className="mt-4 text-xs text-slate-400">Contact the file owner to request access.</p>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const FileIcon = FILE_ICONS[data.fileType] || FileText;
  const canPreviewInline = data.canPreview && isPreviewable(data.mimeType, data.extension);

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            {data.orgLogo ? (
              <img src={data.orgLogo} alt="" className="size-8 rounded-lg object-contain" />
            ) : (
              <div className="flex size-8 items-center justify-center rounded-lg bg-slate-900 text-xs font-bold text-white">
                {(data.orgName || 'Q')[0]}
              </div>
            )}
            <span className="text-sm font-semibold text-slate-700">{data.orgName || 'QuikBoom'}</span>
          </div>
          <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-500">
            Shared File
          </span>
        </div>
      </header>

      {/* Content */}
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        {/* File Info Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-start gap-4">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-slate-100">
              <FileIcon className="size-6 text-slate-600" />
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-lg font-bold text-slate-900">{data.fileName}</h1>
              <div className="mt-1 flex flex-wrap gap-3 text-sm text-slate-500">
                <span>{data.extension?.toUpperCase() || data.fileType}</span>
                <span>{formatBytes(data.sizeBytes)}</span>
                <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium">
                  {data.canDownload ? (
                    <><Download className="size-3" /> Download allowed</>
                  ) : (
                    <><Eye className="size-3" /> View only</>
                  )}
                </span>
              </div>
              {data.expiresAt ? (
                <p className="mt-2 text-xs text-amber-600">
                  <Clock className="mr-1 inline size-3" />
                  Link expires: {new Date(data.expiresAt).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}
                </p>
              ) : null}
            </div>
            {data.canDownload ? (
              <button
                type="button"
                onClick={handleDownload}
                disabled={downloading}
                className="flex h-10 shrink-0 items-center gap-2 rounded-xl bg-slate-900 px-5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-50"
              >
                {downloading ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
                {downloading ? 'Downloading...' : 'Download'}
              </button>
            ) : null}
          </div>
        </div>

        {/* Preview Area */}
        {canPreviewInline ? (
          <div className="mt-6 rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 px-6 py-3">
              <h2 className="text-sm font-semibold text-slate-700">Preview</h2>
            </div>
            <div className="p-4">
              {previewLoading ? (
                <div className="flex h-64 items-center justify-center">
                  <Loader2 className="size-6 animate-spin text-slate-400" />
                </div>
              ) : previewUrl ? (
                <div className="max-h-[70vh] overflow-auto rounded-xl bg-slate-50">
                  {data.mimeType?.startsWith('image/') ? (
                    <img src={previewUrl} alt={data.fileName} className="mx-auto max-h-[68vh] object-contain" />
                  ) : data.mimeType === 'application/pdf' ? (
                    <iframe src={previewUrl} title={data.fileName} className="h-[68vh] w-full rounded-lg border-0" />
                  ) : data.mimeType?.startsWith('video/') ? (
                    <video src={previewUrl} controls className="mx-auto max-h-[68vh] w-full" />
                  ) : data.mimeType?.startsWith('audio/') ? (
                    <audio src={previewUrl} controls className="mx-auto w-full" />
                  ) : (
                    <div className="p-6 text-center text-sm text-slate-500">
                      Preview is not available for this file type.
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-6 text-center text-sm text-slate-500">
                  Preview could not be loaded.
                  {data.canDownload ? ' Use the Download button above.' : ''}
                </div>
              )}
            </div>
          </div>
        ) : !data.canPreview ? null : (
          <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <FileIcon className="mx-auto size-10 text-slate-300" />
            <p className="mt-3 text-sm text-slate-600">
              In-browser preview is not available for this file type.
            </p>
            {data.canDownload ? (
              <p className="mt-1 text-xs text-slate-500">Use the Download button to view this file.</p>
            ) : null}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-400">
        Shared securely via {data.orgName || 'QuikBoom'} Suite
      </footer>
    </div>
  );
}
