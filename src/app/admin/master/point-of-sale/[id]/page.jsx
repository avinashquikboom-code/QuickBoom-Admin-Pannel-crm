'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Download,
  FileText,
  Mail,
  MessageSquare,
  Phone,
  RefreshCw,
  Send,
  ShoppingCart,
  User,
} from 'lucide-react';
import { Button } from '@/components/common/Button';
import { PageTitleCard } from '@/components/common/PageTitleCard';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/hooks/use-toast';
import {
  downloadPosProposalPdf,
  fetchPosProposalPdfBlob,
  getPosProposalById,
  getPosProposalDeliveryStatus,
  sendPosProposal,
} from '@/modules/pos/pos-api';
import { crmError } from '@/modules/crm/crm-api';

function formatInr(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(amount || 0));
}

function formatDate(v) {
  if (!v) return '—';
  const d = new Date(v);
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function StatusPill({ status }) {
  const upper = String(status || 'PENDING').toUpperCase();
  const cls =
    upper === 'DELIVERED' || upper === 'READ' || upper === 'SENT'
      ? 'border-emerald-200 bg-emerald-50 text-[#15803D]'
      : upper === 'FAILED'
        ? 'border-rose-200 bg-rose-50 text-rose-700'
        : 'border-amber-200 bg-amber-50 text-amber-700';
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold ${cls}`}>
      {upper}
    </span>
  );
}

export default function PosProposalDetailsPage() {
  const params = useParams();
  const id = params?.id;

  const [proposal, setProposal] = React.useState(null);
  const [delivery, setDelivery] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');

  // PDF Download & Preview
  const [downloading, setDownloading] = React.useState(false);
  const [pdfPreviewUrl, setPdfPreviewUrl] = React.useState('');
  const [pdfPreviewLoading, setPdfPreviewLoading] = React.useState(false);
  const [pdfPreviewError, setPdfPreviewError] = React.useState('');

  // Send Proposal Dialog
  const [sendOpen, setSendOpen] = React.useState(false);
  const [sendWhatsapp, setSendWhatsapp] = React.useState(true);
  const [sendEmail, setSendEmail] = React.useState(true);
  const [sending, setSending] = React.useState(false);

  const loadProposalAndStatus = React.useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const [propData, statusData] = await Promise.all([
        getPosProposalById(id),
        getPosProposalDeliveryStatus(id).catch(() => null),
      ]);
      setProposal(propData);
      if (statusData) setDelivery(statusData);
    } catch (err) {
      setError(crmError(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  React.useEffect(() => {
    loadProposalAndStatus();
  }, [loadProposalAndStatus]);

  const loadPdfPreview = React.useCallback(async () => {
    if (!id) return;
    setPdfPreviewLoading(true);
    setPdfPreviewError('');
    try {
      const blob = await fetchPosProposalPdfBlob(id);
      const nextUrl = window.URL.createObjectURL(blob);
      setPdfPreviewUrl((prev) => {
        if (prev) window.URL.revokeObjectURL(prev);
        return nextUrl;
      });
    } catch (err) {
      setPdfPreviewError(crmError(err));
    } finally {
      setPdfPreviewLoading(false);
    }
  }, [id]);

  React.useEffect(() => {
    loadPdfPreview();
    return () => {
      setPdfPreviewUrl((prev) => {
        if (prev) window.URL.revokeObjectURL(prev);
        return '';
      });
    };
  }, [loadPdfPreview]);

  const handleDownloadPdf = async () => {
    if (!proposal || downloading) return;
    setDownloading(true);
    try {
      await downloadPosProposalPdf(proposal.id, `Proposal-${proposal.proposalNumber}.pdf`);
      toast.success('Proposal PDF downloaded');
    } catch (err) {
      toast.error(crmError(err));
    } finally {
      setDownloading(false);
    }
  };

  const openSendDialog = (opts = {}) => {
    const hasPhone = Boolean(proposal?.customerPhone || proposal?.lead?.phone);
    const hasEmail = Boolean(proposal?.customerEmail || proposal?.lead?.email);
    setSendWhatsapp(opts.whatsapp !== undefined ? opts.whatsapp : hasPhone);
    setSendEmail(opts.email !== undefined ? opts.email : hasEmail);
    setSendOpen(true);
  };

  const handleConfirmSend = async (overrideChannels = null, resend = false) => {
    if (!proposal || sending) return;
    const channels = overrideChannels || [
      ...(sendWhatsapp ? ['WHATSAPP'] : []),
      ...(sendEmail ? ['EMAIL'] : []),
    ];
    if (channels.length === 0) {
      toast.error('Please select at least one delivery channel (WhatsApp or Email).');
      return;
    }

    setSending(true);
    try {
      const attemptKey = `send-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const res = await sendPosProposal(proposal.id, {
        channels,
        attemptKey,
        resend,
      });
      setDelivery(res);
      setProposal((prev) =>
        prev ? { ...prev, status: res?.proposalStatus || prev.status } : prev,
      );
      setSendOpen(false);

      const waStatus = res?.whatsapp?.status;
      const emailStatus = res?.email?.status;
      if (waStatus === 'FAILED' || emailStatus === 'FAILED') {
        toast.error('One or more channels failed to send. Check delivery status below.');
      } else {
        toast.success('Proposal sent successfully');
      }
    } catch (err) {
      toast.error(crmError(err));
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-sm text-slate-500">Loading POS proposal...</div>;
  }

  if (error || !proposal) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 p-6">
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-sm font-semibold text-rose-700">
          {error || 'POS Proposal not found.'}
        </div>
        <Link href="/admin/master/point-of-sale">
          <Button variant="outline" className="rounded-xl">
            <ArrowLeft className="mr-2 size-4" /> Back to Point of Sale
          </Button>
        </Link>
      </div>
    );
  }

  const pdfFilename = `Proposal-${proposal.proposalNumber}.pdf`;
  const waDelivery = delivery?.whatsapp || null;
  const emailDelivery = delivery?.email || null;

  return (
    <div className="space-y-6">
      <PageTitleCard
        moduleName="MASTER MANAGEMENT"
        title={proposal.proposalNumber}
        description={`Created on ${formatDate(proposal.createdAt)} • Proposal only (no payment or subscription activated yet)`}
        icon={ShoppingCart}
        badge={proposal.status}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={downloading}
              onClick={handleDownloadPdf}
              className="h-10 rounded-xl border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 hover:border-emerald-200 hover:bg-emerald-50"
            >
              <Download className="mr-2 size-4 text-[#16A34A]" />
              {downloading ? 'Downloading...' : 'Download PDF'}
            </Button>
            <Button
              type="button"
              onClick={() => openSendDialog()}
              className="h-10 rounded-xl bg-[#16A34A] px-4 text-sm font-bold text-white hover:bg-[#15803D]"
            >
              <Send className="mr-2 size-4" />
              {waDelivery || emailDelivery ? 'Resend Proposal' : 'Send Proposal'}
            </Button>
            <Link href="/admin/master/point-of-sale">
              <Button variant="outline" className="h-10 rounded-xl border-slate-200 bg-white px-3.5 text-sm font-semibold">
                <ArrowLeft className="mr-2 size-4" /> Point of Sale
              </Button>
            </Link>
          </div>
        }
      />

      {/* Delivery Status Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-800">Delivery Status</h2>
          <Button
            type="button"
            variant="outline"
            onClick={loadProposalAndStatus}
            className="h-8 rounded-lg border-slate-200 px-2.5 text-xs font-semibold"
          >
            <RefreshCw className="mr-1.5 size-3.5" /> Refresh Status
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {/* WhatsApp Status */}
          <div className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/50 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                <MessageSquare className="size-4 text-[#16A34A]" />
                <span>WhatsApp</span>
              </div>
              <StatusPill status={waDelivery?.status || 'NOT_SENT'} />
            </div>
            <div className="text-xs text-slate-600">
              Recipient: <span className="font-medium">{waDelivery?.recipient || proposal.customerPhone || 'Not provided'}</span>
            </div>
            {waDelivery?.errorMessage ? (
              <div className="flex items-start gap-1.5 rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] font-medium text-rose-700">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                <span>{waDelivery.errorMessage}</span>
              </div>
            ) : null}
            {waDelivery?.status === 'FAILED' ? (
              <Button
                type="button"
                variant="outline"
                disabled={sending}
                onClick={() => handleConfirmSend(['WHATSAPP'], false)}
                className="mt-1 h-8 w-fit rounded-lg border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-[#15803D]"
              >
                Retry WhatsApp Only
              </Button>
            ) : null}
          </div>

          {/* Email Status */}
          <div className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/50 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                <Mail className="size-4 text-[#16A34A]" />
                <span>Email</span>
              </div>
              <StatusPill status={emailDelivery?.status || 'NOT_SENT'} />
            </div>
            <div className="text-xs text-slate-600">
              Recipient: <span className="font-medium break-all">{emailDelivery?.recipient || proposal.customerEmail || 'Not provided'}</span>
            </div>
            {emailDelivery?.errorMessage ? (
              <div className="flex items-start gap-1.5 rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] font-medium text-rose-700">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                <span>{emailDelivery.errorMessage}</span>
              </div>
            ) : null}
            {emailDelivery?.status === 'FAILED' ? (
              <Button
                type="button"
                variant="outline"
                disabled={sending}
                onClick={() => handleConfirmSend(['EMAIL'], false)}
                className="mt-1 h-8 w-fit rounded-lg border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-[#15803D]"
              >
                Retry Email Only
              </Button>
            ) : null}
          </div>
        </div>
      </div>

      {/* Customer & Schedule Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="min-w-0 space-y-2.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
            <User className="size-4 shrink-0 text-[#16A34A]" /> Customer & Lead Details
          </div>
          <div className="break-words text-sm font-semibold text-slate-900 sm:text-base">
            {proposal.customerName}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-600">
            {proposal.customerPhone ? (
              <span className="inline-flex items-center gap-1.5">
                <Phone className="size-3.5 shrink-0 text-slate-400" /> {proposal.customerPhone}
              </span>
            ) : null}
            {proposal.customerEmail ? (
              <span className="inline-flex items-center gap-1.5 break-all">
                <Mail className="size-3.5 shrink-0 text-slate-400" /> {proposal.customerEmail}
              </span>
            ) : null}
          </div>
          {proposal.linkedCustomerId ? (
            <div className="text-xs font-semibold text-[#15803D]">
              Linked Customer ID: #{proposal.linkedCustomerId}
            </div>
          ) : null}
        </div>

        <div className="min-w-0 space-y-2.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
            <Calendar className="size-4 shrink-0 text-[#16A34A]" /> Schedule Dates
          </div>
          <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
            <div className="rounded-xl bg-slate-50 px-3 py-2 sm:bg-transparent sm:p-0">
              <div className="text-slate-500">POS Date</div>
              <div className="mt-0.5 font-semibold text-slate-900">{formatDate(proposal.posDate)}</div>
            </div>
            <div className="rounded-xl bg-slate-50 px-3 py-2 sm:bg-transparent sm:p-0">
              <div className="text-slate-500">Start Date</div>
              <div className="mt-0.5 font-semibold text-slate-900">{formatDate(proposal.packageStartDate)}</div>
            </div>
            <div className="rounded-xl bg-slate-50 px-3 py-2 sm:bg-transparent sm:p-0">
              <div className="text-slate-500">End Date</div>
              <div className="mt-0.5 font-semibold text-slate-900">{formatDate(proposal.packageEndDate)}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Items Table & Totals */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[600px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-emerald-50/60 text-xs font-bold uppercase text-slate-600">
                <th className="px-4 py-3">Plan Name</th>
                <th className="px-4 py-3">Plan Type</th>
                <th className="px-4 py-3 text-right">Qty</th>
                <th className="px-4 py-3 text-right">Unit Price</th>
                <th className="px-4 py-3 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(proposal.items || []).map((item) => (
                <tr key={item.id}>
                  <td className="px-4 py-3 font-semibold text-slate-900">{item.planName}</td>
                  <td className="px-4 py-3 text-slate-600">{item.planType}</td>
                  <td className="px-4 py-3 text-right">{item.quantity}</td>
                  <td className="px-4 py-3 text-right">{formatInr(item.unitPrice)}</td>
                  <td className="px-4 py-3 text-right font-semibold text-slate-900">{formatInr(item.lineTotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="divide-y divide-slate-100 md:hidden">
          {(proposal.items || []).map((item) => (
            <div key={item.id} className="space-y-2 p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="font-semibold text-slate-900">{item.planName}</div>
                <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-[#15803D]">
                  {item.planType}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-xs">
                <div>
                  <div className="text-slate-500">Qty</div>
                  <div className="font-semibold text-slate-900">{item.quantity}</div>
                </div>
                <div>
                  <div className="text-slate-500">Unit Price</div>
                  <div className="font-semibold text-slate-900">{formatInr(item.unitPrice)}</div>
                </div>
                <div className="text-right">
                  <div className="text-slate-500">Total</div>
                  <div className="font-bold text-[#15803D]">{formatInr(item.lineTotal)}</div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-col justify-between gap-5 border-t border-slate-200 bg-slate-50/50 p-4 sm:p-5 lg:flex-row lg:items-start">
          <div className="min-w-0 max-w-md text-xs text-slate-600">
            <div className="mb-1 flex items-center gap-1.5 font-bold text-slate-700">
              <FileText className="size-3.5 shrink-0 text-[#16A34A]" /> Notes
            </div>
            <p className="break-words">{proposal.notes || 'No notes provided.'}</p>
          </div>
          <div className="w-full space-y-1.5 text-sm lg:max-w-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">Subtotal</span>
              <span className="font-semibold">{formatInr(proposal.subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">
                Discount ({proposal.discountType === 'PERCENTAGE' ? `${proposal.discountValue}%` : 'Fixed'})
              </span>
              <span className="font-semibold text-rose-600">- {formatInr(proposal.discountAmount)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-extrabold text-[#15803D]">
              <span>Net Total</span>
              <span>{formatInr(proposal.netTotal)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* PDF Preview */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
            <FileText className="size-4 text-[#16A34A]" />
            <span>Proposal PDF Preview ({pdfFilename})</span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={loadPdfPreview}
              disabled={pdfPreviewLoading}
              className="h-8 rounded-lg border-slate-200 px-2.5 text-xs font-semibold"
            >
              <RefreshCw className={`mr-1.5 size-3.5 ${pdfPreviewLoading ? 'animate-spin' : ''}`} />
              Reload Preview
            </Button>
            <Button
              type="button"
              onClick={handleDownloadPdf}
              disabled={downloading}
              className="h-8 rounded-lg bg-[#16A34A] px-3 text-xs font-semibold text-white hover:bg-[#15803D]"
            >
              <Download className="mr-1.5 size-3.5" />
              Download PDF
            </Button>
          </div>
        </div>

        <div className="p-4">
          {pdfPreviewLoading ? (
            <div className="flex h-64 items-center justify-center text-sm text-slate-500">
              Generating PDF preview...
            </div>
          ) : pdfPreviewError ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-rose-200 bg-rose-50 p-6 text-center">
              <AlertTriangle className="size-8 text-rose-500" />
              <p className="mt-2 text-sm font-semibold text-rose-700">{pdfPreviewError}</p>
              <Button
                type="button"
                onClick={loadPdfPreview}
                className="mt-3 rounded-xl bg-[#16A34A] text-white hover:bg-[#15803D]"
              >
                Retry Preview
              </Button>
            </div>
          ) : pdfPreviewUrl ? (
            <iframe
              src={pdfPreviewUrl}
              title={`Preview ${pdfFilename}`}
              className="h-[520px] w-full rounded-xl border border-slate-200 md:h-[680px]"
            />
          ) : null}
        </div>
      </div>

      {/* Send Proposal Confirmation Dialog */}
      <Dialog open={sendOpen} onOpenChange={(open) => !sending && setSendOpen(open)}>
        <DialogContent className="max-w-lg rounded-2xl border border-emerald-200 bg-white p-6">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#16A34A]">
              <Send className="size-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold text-slate-900">
                Send Proposal PDF
              </DialogTitle>
              <DialogDescription className="mt-1 text-xs text-slate-500">
                Review customer details and select delivery channels for {proposal.proposalNumber}.
              </DialogDescription>
            </div>
          </div>

          <div className="mt-4 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Customer / Lead:</span>
              <span className="font-semibold text-slate-900">{proposal.customerName}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">WhatsApp Mobile:</span>
              <span className="font-semibold text-slate-900">{proposal.customerPhone || '—'}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Email Address:</span>
              <span className="font-semibold text-slate-900 break-all">{proposal.customerEmail || '—'}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Proposal Number:</span>
              <span className="font-mono font-bold text-slate-900">{proposal.proposalNumber}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Proposal Date:</span>
              <span className="font-semibold text-slate-900">{formatDate(proposal.posDate)}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Net Total:</span>
              <span className="font-bold text-[#15803D]">{formatInr(proposal.netTotal)}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">PDF Attachment:</span>
              <span className="inline-flex items-center gap-1 font-mono font-semibold text-slate-800">
                <CheckCircle2 className="size-3.5 text-[#16A34A]" /> {pdfFilename}
              </span>
            </div>
          </div>

          <div className="mt-4 space-y-2">
            <div className="text-xs font-bold text-slate-700">Select Delivery Channels</div>
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 hover:bg-emerald-50/40">
              <span className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                <MessageSquare className="size-4 text-[#16A34A]" />
                WhatsApp ({proposal.customerPhone || 'No number'})
              </span>
              <input
                type="checkbox"
                checked={sendWhatsapp}
                onChange={(e) => setSendWhatsapp(e.target.checked)}
                className="size-4 accent-[#16A34A]"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 hover:bg-emerald-50/40">
              <span className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                <Mail className="size-4 text-[#16A34A]" />
                Email ({proposal.customerEmail || 'No email'})
              </span>
              <input
                type="checkbox"
                checked={sendEmail}
                onChange={(e) => setSendEmail(e.target.checked)}
                className="size-4 accent-[#16A34A]"
              />
            </label>
          </div>

          <div className="mt-5 flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={sending}
              onClick={() => setSendOpen(false)}
              className="rounded-xl border-slate-200"
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={sending || (!sendWhatsapp && !sendEmail)}
              onClick={() => handleConfirmSend(null, Boolean(waDelivery || emailDelivery))}
              className="rounded-xl bg-[#16A34A] px-5 font-bold text-white hover:bg-[#15803D]"
            >
              {sending ? 'Sending...' : 'Confirm & Send'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
