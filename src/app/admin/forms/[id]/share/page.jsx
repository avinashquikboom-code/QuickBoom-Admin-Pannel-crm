'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  MessageCircle,
  Printer,
  QrCode,
  Share2,
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import {
  dynamicFormsError,
  getDynamicForm,
} from '@/modules/dynamic-forms/dynamic-forms-api';
import {
  buildDefaultWhatsAppMessage,
  copyQrPngToClipboard,
  downloadQrAsPng,
  downloadQrAsSvg,
  generateQrPngDataUrl,
  getPublicFormUrl,
} from '@/modules/dynamic-forms/qr-share-utils';

export default function ShareFormPage() {
  const params = useParams();
  const id = params?.id;

  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [includeLogo, setIncludeLogo] = useState(true);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedQr, setCopiedQr] = useState(false);
  const [whatsAppText, setWhatsAppText] = useState('');
  const [posterSize, setPosterSize] = useState('A4');

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    getDynamicForm(id)
      .then((res) => {
        if (!active) return;
        setForm(res);
        const url = getPublicFormUrl(res?.slug);
        setWhatsAppText(buildDefaultWhatsAppMessage(res?.name || 'Form', url));
      })
      .catch((err) => {
        toast({
          title: 'Failed to load form details',
          description: dynamicFormsError(err),
          variant: 'destructive',
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const publicUrl = form?.slug ? getPublicFormUrl(form.slug) : '';

  useEffect(() => {
    if (!publicUrl || form?.status !== 'PUBLISHED') return;
    let active = true;
    generateQrPngDataUrl(publicUrl, { size: 1024, includeLogo })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [publicUrl, includeLogo, form?.status]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-600" />
        Loading Share Form...
      </div>
    );
  }

  if (!form) {
    return <div className="p-6 text-sm text-rose-600">Form not found.</div>;
  }

  if (form.status !== 'PUBLISHED') {
    return (
      <div className="mx-auto max-w-xl p-6">
        <div className="rounded-2xl border border-amber-200 bg-white p-8 text-center shadow-xs">
          <AlertCircle className="mx-auto mb-3 h-10 w-10 text-amber-500" />
          <h1 className="text-lg font-bold text-slate-900">Form Not Published Yet</h1>
          <p className="mt-2 text-sm text-slate-600">
            Sharing, public URLs, and QR codes are only available for published forms. Current status:{' '}
            <strong>{form.status}</strong>.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Link
              href={`/admin/forms/${form.id}/edit`}
              className="rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              Go to Builder & Publish
            </Link>
            <Link
              href="/admin/forms/all"
              className="rounded-xl border border-slate-300 px-5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              All Forms
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const handleCopyLink = () => {
    navigator.clipboard.writeText(publicUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1800);
    toast({ title: 'Public form URL copied' });
  };

  const handleCopyQr = async () => {
    if (!qrDataUrl) return;
    try {
      await copyQrPngToClipboard(qrDataUrl);
      setCopiedQr(true);
      setTimeout(() => setCopiedQr(false), 1800);
      toast({ title: 'QR code image copied to clipboard' });
    } catch (err) {
      toast({
        title: 'Copy QR unsupported in this browser',
        description: err?.message,
        variant: 'destructive',
      });
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: form.name,
          text: whatsAppText,
          url: publicUrl,
        });
      } catch {
        // User cancelled share
      }
    } else {
      handleCopyLink();
    }
  };

  const handleWhatsAppShare = () => {
    const waUrl = `https://wa.me/?text=${encodeURIComponent(whatsAppText)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  const handlePrintPoster = (size) => {
    setPosterSize(size);
    setTimeout(() => window.print(), 100);
  };

  return (
    <div className="space-y-6 p-6">
      {/* Header (hidden on print) */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-3">
          <Link
            href={`/admin/forms/${form.id}/edit`}
            className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-slate-900">{form.name}</h1>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                {form.status}
              </span>
            </div>
            <p className="text-sm text-slate-500">
              Share your published form link, scannable QR code, WhatsApp invite, or printable poster.
            </p>
          </div>
        </div>
        <Link
          href={`/forms/${form.slug}`}
          target="_blank"
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
        >
          <ExternalLink className="h-4 w-4" />
          Open Form
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 print:hidden">
        {/* Left Column: Link & Social Sharing */}
        <div className="space-y-5 lg:col-span-7">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="mb-3 text-sm font-bold text-slate-900">Permanent Public Form URL</h2>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                readOnly
                value={publicUrl}
                className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-xs text-slate-800"
              />
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                {copiedLink ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copiedLink ? 'Copied' : 'Copy Link'}
              </button>
              <button
                type="button"
                onClick={handleNativeShare}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Share2 className="h-4 w-4" />
                Device Share
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <MessageCircle className="h-4 w-4 text-emerald-600" />
                WhatsApp Invitation Message
              </h2>
              <button
                type="button"
                onClick={() => setWhatsAppText(buildDefaultWhatsAppMessage(form.name, publicUrl))}
                className="text-xs font-medium text-emerald-700 hover:underline"
              >
                Reset Default
              </button>
            </div>
            <textarea
              rows={7}
              value={whatsAppText}
              onChange={(e) => setWhatsAppText(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-800 outline-none focus:border-emerald-600 focus:bg-white"
            />
            <div className="mt-3 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={handleWhatsAppShare}
                className="inline-flex items-center gap-2 rounded-xl bg-[#25D366] px-5 py-2.5 text-xs font-bold text-white shadow-xs hover:opacity-95"
              >
                <MessageCircle className="h-4 w-4" />
                Share via WhatsApp
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: High-Res QR Code & Poster Print */}
        <div className="space-y-5 lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <QrCode className="h-4 w-4 text-emerald-600" />
                Scannable QR Code
              </h2>
              <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-600">
                <input
                  type="checkbox"
                  checked={includeLogo}
                  onChange={(e) => setIncludeLogo(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-emerald-600"
                />
                HOPKID Logo
              </label>
            </div>

            <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-4">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`QR Code for ${form.name}`}
                  className="h-60 w-60 rounded-lg object-contain"
                />
              ) : (
                <div className="flex h-60 w-60 items-center justify-center text-xs text-slate-400">
                  Generating QR...
                </div>
              )}
              <p className="mt-2 text-center text-[11px] text-slate-500">
                Scan with any phone camera to open the live form
              </p>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => downloadQrAsPng(publicUrl, form.slug, includeLogo)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <Download className="h-3.5 w-3.5" />
                Download PNG
              </button>
              <button
                type="button"
                onClick={() => downloadQrAsSvg(publicUrl, form.slug)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                Download SVG
              </button>
              <button
                type="button"
                onClick={handleCopyQr}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {copiedQr ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedQr ? 'QR Copied' : 'Copy QR Image'}
              </button>
              <button
                type="button"
                onClick={() => handlePrintPoster('A4')}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Printer className="h-3.5 w-3.5" />
                Print A4 Poster
              </button>
            </div>

            <button
              type="button"
              onClick={() => handlePrintPoster('A5')}
              className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              <Printer className="h-3.5 w-3.5" />
              Print Compact A5 QR Poster
            </button>
          </div>
        </div>
      </div>

      {/* Branded Print Poster (visible in print, subtle preview below on screen) */}
      <div
        className={`mx-auto rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs print:border-0 print:shadow-none ${
          posterSize === 'A5' ? 'max-w-md' : 'max-w-2xl'
        }`}
      >
        <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-4 py-1 text-xs font-bold uppercase tracking-wider text-emerald-700">
          HOPKID – Little Laugh, Big Smiles!
        </div>
        <h2 className="text-2xl font-extrabold text-slate-900">{form.name}</h2>
        <p className="mt-1 text-sm text-slate-600">
          Scan the QR code below with your mobile camera to register online.
        </p>
        {qrDataUrl && (
          <div className="my-6 flex justify-center">
            <img
              src={qrDataUrl}
              alt="Printable QR Poster"
              className={`${posterSize === 'A5' ? 'h-56 w-56' : 'h-72 w-72'} rounded-xl border border-slate-200 p-2`}
            />
          </div>
        )}
        <p className="font-mono text-xs text-slate-500">{publicUrl}</p>
      </div>
    </div>
  );
}
