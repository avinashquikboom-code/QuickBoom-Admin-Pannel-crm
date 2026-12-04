'use client';

import * as React from 'react';
import {
  FileText,
  FileSpreadsheet,
  File as FileIcon,
  Download,
  Eye,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  X,
  RefreshCw,
  AlertCircle,
  Mic,
  Film,
  Sticker as StickerIcon,
} from 'lucide-react';
import api from '../../../../lib/api';

function formatBytes(bytes) {
  const num = Number(bytes);
  if (!num || num <= 0) return '';
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(1)} MB`;
}

function getExtension(fileName, mimeType) {
  if (fileName && fileName.includes('.')) {
    return fileName.split('.').pop().toUpperCase();
  }
  const clean = String(mimeType || '').split(';')[0].trim().toLowerCase();
  const map = {
    'application/pdf': 'PDF',
    'application/msword': 'DOC',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'DOCX',
    'application/vnd.ms-excel': 'XLS',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'XLSX',
    'application/vnd.ms-powerpoint': 'PPT',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'PPTX',
    'text/plain': 'TXT',
    'text/csv': 'CSV',
    'application/csv': 'CSV',
    'image/jpeg': 'JPG',
    'image/png': 'PNG',
    'image/webp': 'WEBP',
    'video/mp4': 'MP4',
    'audio/mpeg': 'MP3',
    'audio/ogg': 'OGG',
    'audio/aac': 'AAC',
    'audio/amr': 'AMR',
  };
  return map[clean] || 'FILE';
}

function useAuthenticatedMedia(msg) {
  const [blobUrl, setBlobUrl] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');
  const [permanentUnavailable, setPermanentUnavailable] = React.useState(false);
  const [reloadTick, setReloadTick] = React.useState(0);

  const isPreMarkedPermanent = msg?.mediaStatus === 'PERMANENTLY_UNAVAILABLE' && !msg?.mediaUrl;
  const shouldFetch = Boolean(
    !isPreMarkedPermanent &&
      msg?.id &&
      (msg.hasMedia ||
        msg.mediaAccessUrl ||
        msg.mediaUrl ||
        ['image', 'document', 'video', 'audio', 'voice', 'sticker'].includes(
          String(msg?.type || '').toLowerCase(),
        )),
  );

  React.useEffect(() => {
    if (isPreMarkedPermanent) {
      setPermanentUnavailable(true);
      setError('Media unavailable – Meta no longer has this file.');
      setLoading(false);
      return;
    }
    if (!shouldFetch) return;
    let cancelled = false;
    let createdUrl = '';

    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const endpoint = msg.mediaAccessUrl || `/whatsapp/inbox/messages/${msg.id}/media`;
        const res = await api.get(endpoint, { responseType: 'blob' });
        if (cancelled) return;
        const blob = res?.data;
        if (!(blob instanceof Blob) || blob.size === 0) {
          throw new Error('Empty media response');
        }
        const bType = String(blob.type || '').toLowerCase();
        if (bType.includes('text/html') || bType.includes('application/json')) {
          let parsedMsg = 'Invalid media response';
          try {
            const parsed = JSON.parse(await blob.text());
            if (parsed?.message) parsedMsg = parsed.message;
          } catch {}
          throw new Error(parsedMsg);
        }
        createdUrl = URL.createObjectURL(blob);
        setBlobUrl(createdUrl);
        setPermanentUnavailable(false);
      } catch (err) {
        if (cancelled) return;
        const status = err?.response?.status;
        let errMsg = err?.message || 'Media unavailable';
        if (err?.response?.data instanceof Blob) {
          try {
            const txt = await err.response.data.text();
            const parsed = JSON.parse(txt);
            if (parsed?.message) errMsg = parsed.message;
          } catch {}
        } else if (err?.response?.data?.message) {
          errMsg = err.response.data.message;
        }
        const isPerm =
          status === 404 ||
          status === 410 ||
          reloadTick >= 2 ||
          /expired|no longer has this file|no longer exists|no longer available/i.test(errMsg);
        setPermanentUnavailable(isPerm);
        setError(
          isPerm
            ? 'Media unavailable – Meta no longer has this file.'
            : errMsg,
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [msg?.id, msg?.mediaAccessUrl, msg?.mediaUrl, isPreMarkedPermanent, shouldFetch, reloadTick]);

  const retry = async () => {
    if (permanentUnavailable || !msg?.id) return;
    setLoading(true);
    try {
      const res = await api.post(`/whatsapp/inbox/messages/${msg.id}/media/retry`);
      const updated = res?.data?.data || res?.data;
      if (updated?.mediaStatus === 'PERMANENTLY_UNAVAILABLE') {
        setPermanentUnavailable(true);
        setError('Media unavailable – Meta no longer has this file.');
        setLoading(false);
        return;
      }
    } catch {
      // fall through to blob reload
    }
    setReloadTick((t) => t + 1);
  };

  const downloadFile = async () => {
    try {
      let href = blobUrl;
      let revokeAfter = false;
      if (!href && msg?.id) {
        const endpoint = `${msg.mediaAccessUrl || `/whatsapp/inbox/messages/${msg.id}/media`}?download=1`;
        const res = await api.get(endpoint, { responseType: 'blob' });
        href = URL.createObjectURL(res.data);
        revokeAfter = true;
      }
      if (!href) return;
      const a = document.createElement('a');
      a.href = href;
      a.download = msg.fileName || `whatsapp-${msg.type || 'file'}-${msg.id}.${getExtension(msg.fileName, msg.mediaMimeType).toLowerCase()}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      if (revokeAfter) setTimeout(() => URL.revokeObjectURL(href), 1000);
    } catch {
      // ignore
    }
  };

  return { blobUrl, loading, error, permanentUnavailable, retry, downloadFile };
}

function ImageLightbox({ src, alt, onClose, onDownload }) {
  const [zoom, setZoom] = React.useState(1);
  if (!src) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-slate-950/90 p-4"
      onClick={onClose}
    >
      <div
        className="flex items-center justify-between text-white pb-3"
        onClick={(e) => e.stopPropagation()}
      >
        <span className="text-xs font-medium truncate max-w-md">{alt || 'Image Preview'}</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
            className="rounded-lg bg-white/10 hover:bg-white/20 p-2"
            title="Zoom Out"
          >
            <ZoomOut className="size-4" />
          </button>
          <span className="text-xs font-mono w-12 text-center">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
            className="rounded-lg bg-white/10 hover:bg-white/20 p-2"
            title="Zoom In"
          >
            <ZoomIn className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            className="rounded-lg bg-white/10 hover:bg-white/20 p-2"
            title="Reset Zoom"
          >
            <RotateCcw className="size-4" />
          </button>
          <button
            type="button"
            onClick={onDownload}
            className="rounded-lg bg-[#16A34A] hover:bg-[#15803D] px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5"
          >
            <Download className="size-3.5" />
            Download
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-white/10 hover:bg-white/20 p-2"
            title="Close"
          >
            <X className="size-4" />
          </button>
        </div>
      </div>
      <div
        className="flex-1 flex items-center justify-center overflow-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <img
          src={src}
          alt={alt || 'Image'}
          style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
          className="max-h-[82vh] max-w-[90vw] object-contain transition-transform duration-150 rounded-lg"
        />
      </div>
    </div>
  );
}

function PdfPreviewModal({ src, title, onClose, onDownload }) {
  if (!src) return null;
  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-950/80 p-4" onClick={onClose}>
      <div
        className="mx-auto flex w-full max-w-4xl flex-1 flex-col rounded-xl bg-white overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
          <span className="text-xs font-bold text-slate-900 truncate">{title || 'Document Preview'}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onDownload}
              className="rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white px-3 py-1.5 text-xs font-semibold flex items-center gap-1"
            >
              <Download className="size-3.5" />
              Download
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>
        <iframe src={src} title={title || 'PDF Preview'} className="flex-1 w-full border-0" />
      </div>
    </div>
  );
}

function MediaErrorFallback({ error, onRetry, permanentUnavailable, onAskResend, msg, isOut }) {
  return (
    <div
      className={`rounded-lg p-2.5 text-[11px] space-y-1.5 ${
        isOut ? 'bg-emerald-700/40 text-emerald-50' : 'bg-slate-100 text-slate-700 border border-slate-200'
      }`}
    >
      <div className="flex items-start gap-1.5 min-w-0">
        <AlertCircle className="size-3.5 shrink-0 mt-0.5" />
        <span className="leading-snug">
          {permanentUnavailable
            ? 'Media unavailable – Meta no longer has this file.'
            : error || 'Media unavailable'}
        </span>
      </div>
      <div className="flex items-center gap-2">
        {!permanentUnavailable && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1 font-semibold underline shrink-0"
          >
            <RefreshCw className="size-3" />
            Retry
          </button>
        )}
        {permanentUnavailable && !isOut && onAskResend && (
          <button
            type="button"
            onClick={() => onAskResend(msg)}
            className="inline-flex items-center gap-1 rounded bg-white px-2 py-0.5 text-[10px] font-semibold text-[#16A34A] border border-emerald-200 hover:bg-emerald-50"
          >
            Ask customer to resend
          </button>
        )}
      </div>
    </div>
  );
}

export function WhatsAppMediaMessage({ msg, isOut, onAskResend }) {
  const type = String(msg?.type || '').toLowerCase();
  const isMedia = ['image', 'document', 'video', 'audio', 'voice', 'sticker'].includes(type);
  const [lightboxOpen, setLightboxOpen] = React.useState(false);
  const [pdfPreviewOpen, setPdfPreviewOpen] = React.useState(false);

  const { blobUrl, loading, error, permanentUnavailable, retry, downloadFile } = useAuthenticatedMedia(msg);

  if (!isMedia && !msg?.mediaUrl && !msg?.hasMedia) return null;

  if (type === 'image') {
    return (
      <>
        {loading ? (
          <div className="h-36 w-52 animate-pulse rounded-lg bg-slate-200/60" />
        ) : error ? (
          <MediaErrorFallback error={error} onRetry={retry} permanentUnavailable={permanentUnavailable} onAskResend={onAskResend} msg={msg} isOut={isOut} />
        ) : blobUrl ? (
          <div className="relative group">
            <img
              src={blobUrl}
              alt={msg.fileName || 'WhatsApp Image'}
              onClick={() => setLightboxOpen(true)}
              className="max-h-64 max-w-[260px] w-auto rounded-lg object-contain cursor-zoom-in bg-black/5"
            />
            <button
              type="button"
              onClick={downloadFile}
              className="absolute top-1.5 right-1.5 rounded-md bg-slate-900/60 text-white p-1 opacity-0 group-hover:opacity-100 transition-opacity"
              title="Download image"
            >
              <Download className="size-3.5" />
            </button>
          </div>
        ) : null}

        {lightboxOpen && (
          <ImageLightbox
            src={blobUrl}
            alt={msg.fileName || 'WhatsApp Image'}
            onClose={() => setLightboxOpen(false)}
            onDownload={downloadFile}
          />
        )}
      </>
    );
  }

  if (type === 'sticker') {
    return loading ? (
      <div className="h-28 w-28 animate-pulse rounded-lg bg-slate-200/50" />
    ) : error ? (
      <MediaErrorFallback error={error} onRetry={retry} permanentUnavailable={permanentUnavailable} onAskResend={onAskResend} msg={msg} isOut={isOut} />
    ) : blobUrl ? (
      <img
        src={blobUrl}
        alt="WhatsApp Sticker"
        className="max-h-36 max-w-[150px] w-auto object-contain"
      />
    ) : (
      <div className="flex items-center gap-1.5 text-xs opacity-80">
        <StickerIcon className="size-4" />
        <span>Sticker</span>
      </div>
    );
  }

  if (type === 'video') {
    return loading ? (
      <div className="h-40 w-60 animate-pulse rounded-lg bg-slate-200/60 flex items-center justify-center">
        <Film className="size-6 text-slate-400" />
      </div>
    ) : error ? (
      <MediaErrorFallback error={error} onRetry={retry} permanentUnavailable={permanentUnavailable} onAskResend={onAskResend} msg={msg} isOut={isOut} />
    ) : blobUrl ? (
      <div className="space-y-1">
        <video
          src={blobUrl}
          controls
          playsInline
          preload="metadata"
          className="max-h-64 max-w-[280px] w-full rounded-lg bg-black"
        />
        <button
          type="button"
          onClick={downloadFile}
          className={`inline-flex items-center gap-1 text-[11px] font-medium underline ${
            isOut ? 'text-emerald-100' : 'text-slate-600'
          }`}
        >
          <Download className="size-3" />
          Download video
        </button>
      </div>
    ) : null;
  }

  if (type === 'audio' || type === 'voice') {
    return loading ? (
      <div className="h-10 w-56 animate-pulse rounded-lg bg-slate-200/60" />
    ) : error ? (
      <MediaErrorFallback error={error} onRetry={retry} permanentUnavailable={permanentUnavailable} onAskResend={onAskResend} msg={msg} isOut={isOut} />
    ) : blobUrl ? (
      <div className="space-y-1 min-w-[220px]">
        <div className={`flex items-center gap-1.5 text-[10px] font-semibold uppercase ${isOut ? 'text-emerald-100' : 'text-slate-500'}`}>
          <Mic className="size-3" />
          <span>{msg.isVoiceNote || type === 'voice' ? 'Voice Note' : 'Audio Message'}</span>
        </div>
        <audio src={blobUrl} controls preload="metadata" className="w-full h-9" />
        <button
          type="button"
          onClick={downloadFile}
          className={`inline-flex items-center gap-1 text-[11px] font-medium underline ${
            isOut ? 'text-emerald-100' : 'text-slate-600'
          }`}
        >
          <Download className="size-3" />
          Download
        </button>
      </div>
    ) : null;
  }

  // Document or Generic Attachment
  const ext = getExtension(msg.fileName, msg.mediaMimeType);
  const sizeLabel = formatBytes(msg.fileSize);
  const isPdf = ext === 'PDF' || String(msg.mediaMimeType || '').toLowerCase().includes('pdf');
  const isSpreadsheet = ['XLS', 'XLSX', 'CSV'].includes(ext);

  return (
    <>
      <div
        className={`flex items-center gap-2.5 rounded-lg p-2.5 min-w-[220px] max-w-[290px] ${
          isOut ? 'bg-emerald-700/40 text-white' : 'bg-slate-100 text-slate-800 border border-slate-200'
        }`}
      >
        <div className={`rounded-lg p-2 shrink-0 ${isOut ? 'bg-white/15' : 'bg-white border border-slate-200'}`}>
          {isSpreadsheet ? (
            <FileSpreadsheet className={`size-5 ${isOut ? 'text-white' : 'text-emerald-600'}`} />
          ) : isPdf ? (
            <FileText className={`size-5 ${isOut ? 'text-white' : 'text-rose-600'}`} />
          ) : (
            <FileIcon className={`size-5 ${isOut ? 'text-white' : 'text-blue-600'}`} />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-semibold truncate">{msg.fileName || `Document.${ext.toLowerCase()}`}</div>
          <div className={`text-[10px] ${isOut ? 'text-emerald-100' : 'text-slate-500'}`}>
            {[ext, sizeLabel].filter(Boolean).join(' • ')}
          </div>
          {error && <div className="text-[10px] text-rose-300 truncate">{error}</div>}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {isPdf && blobUrl && (
            <button
              type="button"
              onClick={() => setPdfPreviewOpen(true)}
              className={`rounded-md p-1.5 ${isOut ? 'hover:bg-white/20' : 'hover:bg-slate-200'}`}
              title="Preview PDF"
            >
              <Eye className="size-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={downloadFile}
            disabled={loading}
            className={`rounded-md p-1.5 ${isOut ? 'hover:bg-white/20' : 'hover:bg-slate-200'}`}
            title="Download"
          >
            <Download className="size-3.5" />
          </button>
        </div>
      </div>

      {pdfPreviewOpen && (
        <PdfPreviewModal
          src={blobUrl}
          title={msg.fileName || 'PDF Document'}
          onClose={() => setPdfPreviewOpen(false)}
          onDownload={downloadFile}
        />
      )}
    </>
  );
}
