'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Download,
  FileText,
  Mail,
  MessageSquare,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  ShoppingCart,
  User,
  X,
} from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { PageTitleCard } from '@/components/common/PageTitleCard';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/hooks/use-toast';
import {
  downloadPosProposalPdf,
  fetchPosProposalPdfBlob,
  getPosProposalById,
  getPosProposalDeliveryStatus,
  retryPosProposalRecipients,
  sendPosProposal,
  updatePosProposalRecipients,
} from '@/modules/pos/pos-api';
import { crmError } from '@/modules/crm/crm-api';

const COUNTRY_CODES = ['+91', '+1', '+44', '+971', '+61', '+65'];

function formatInr(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(amount || 0));
}

const BILLING_CYCLES = {
  MONTHLY: { label: 'Monthly', months: 1 },
  QUARTERLY: { label: 'Quarterly', months: 3 },
  HALF_YEARLY: { label: 'Half-Yearly', months: 6 },
  YEARLY: { label: 'Yearly', months: 12 },
};

// Billing cycle as saved on the proposal item (snapshot first), never from the live plan.
function itemBillingCycleText(item) {
  const snap = item?.planSnapshot && typeof item.planSnapshot === 'object' ? item.planSnapshot : null;
  const key = String(snap?.billingCycle || item?.planType || '').toUpperCase();
  const meta = BILLING_CYCLES[key];
  if (!meta) return item?.planType || '—';
  const months = snap?.durationMonths != null ? Number(snap.durationMonths) : meta.months;
  return `${snap?.billingCycleLabel || meta.label} – ${months} ${months === 1 ? 'Month' : 'Months'}`;
}

function formatDate(v) {
  if (!v) return '—';
  const d = new Date(v);
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function normalizePhoneFrontend(countryCode, rawNumber) {
  const digits = String(rawNumber || '').replace(/\D/g, '');
  if (!digits) return null;
  if (String(rawNumber || '').trim().startsWith('+')) {
    if (digits.length < 10 || digits.length > 15) return null;
    return `+${digits}`;
  }
  const ccDigits = String(countryCode || '+91').replace(/\D/g, '');
  const full = `${ccDigits}${digits}`;
  if (full.length < 10 || full.length > 15) return null;
  return `+${full}`;
}

function StatusPill({ status }) {
  const upper = String(status || 'NOT_SENT').toUpperCase();
  const cls =
    upper === 'DELIVERED' || upper === 'READ'
      ? 'border-emerald-200 bg-emerald-50 text-[#15803D]'
      : upper === 'SENT'
        ? 'border-sky-200 bg-sky-50 text-sky-700'
        : upper === 'FAILED'
          ? 'border-rose-200 bg-rose-50 text-rose-700'
          : upper === 'PENDING'
            ? 'border-amber-200 bg-amber-50 text-amber-700'
            : 'border-slate-200 bg-slate-100 text-slate-600';
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${cls}`}>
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

  // Multi-Recipient Selection
  const [selectedWa, setSelectedWa] = React.useState([]);
  const [selectedEmails, setSelectedEmails] = React.useState([]);

  // Add Number / Add Email Inline Forms
  const [addingPhone, setAddingPhone] = React.useState(false);
  const [newCountryCode, setNewCountryCode] = React.useState('+91');
  const [newPhoneInput, setNewPhoneInput] = React.useState('');
  const [addingEmail, setAddingEmail] = React.useState(false);
  const [newEmailInput, setNewEmailInput] = React.useState('');
  const [savingRecipients, setSavingRecipients] = React.useState(false);

  // Send Confirmation Dialog
  const [sendOpen, setSendOpen] = React.useState(false);
  const [sendDialogMode, setSendDialogMode] = React.useState('BOTH'); // BOTH | WHATSAPP | EMAIL
  const [sending, setSending] = React.useState(false);

  const syncRecipientsFromStatus = React.useCallback((statusData) => {
    if (!statusData) return;
    const waList = (statusData.whatsappRecipients || []).map((r) => r.recipient).filter(Boolean);
    const emailList = (statusData.emailRecipients || []).map((r) => r.recipient).filter(Boolean);
    setSelectedWa((prev) => (prev.length > 0 ? prev.filter((p) => waList.includes(p)) : waList));
    setSelectedEmails((prev) =>
      prev.length > 0 ? prev.filter((e) => emailList.includes(e)) : emailList,
    );
  }, []);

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
      if (statusData) {
        setDelivery(statusData);
        syncRecipientsFromStatus(statusData);
      }
    } catch (err) {
      setError(crmError(err));
    } finally {
      setLoading(false);
    }
  }, [id, syncRecipientsFromStatus]);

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

  const primaryPhone = delivery?.primaryPhone || null;
  const primaryEmail = delivery?.primaryEmail || null;
  const extraWa = delivery?.savedRecipients?.whatsapp || [];
  const extraEmails = delivery?.savedRecipients?.email || [];
  const allWaRecipients = (delivery?.whatsappRecipients || []).map((r) => r.recipient);
  const allEmailRecipients = (delivery?.emailRecipients || []).map((r) => r.recipient);

  const handleAddPhone = async () => {
    const normalized = normalizePhoneFrontend(newCountryCode, newPhoneInput);
    if (!normalized) {
      toast.error('Please enter a valid 10–15 digit international mobile number.');
      return;
    }
    if (allWaRecipients.includes(normalized)) {
      toast.error('This WhatsApp number is already in the recipient list.');
      return;
    }
    setSavingRecipients(true);
    try {
      const updated = await updatePosProposalRecipients(proposal.id, {
        whatsapp: [...extraWa, normalized],
        email: extraEmails,
      });
      setDelivery(updated);
      setSelectedWa((prev) => Array.from(new Set([...prev, normalized])));
      setNewPhoneInput('');
      setAddingPhone(false);
      toast.success(`Added ${normalized} to WhatsApp recipients`);
    } catch (err) {
      toast.error(crmError(err));
    } finally {
      setSavingRecipients(false);
    }
  };

  const handleRemoveExtraPhone = async (phone) => {
    if (phone === primaryPhone || savingRecipients) return;
    setSavingRecipients(true);
    try {
      const updated = await updatePosProposalRecipients(proposal.id, {
        whatsapp: extraWa.filter((p) => p !== phone),
        email: extraEmails,
      });
      setDelivery(updated);
      setSelectedWa((prev) => prev.filter((p) => p !== phone));
    } catch (err) {
      toast.error(crmError(err));
    } finally {
      setSavingRecipients(false);
    }
  };

  const handleAddEmail = async () => {
    const normalized = String(newEmailInput || '').trim().toLowerCase();
    if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
      toast.error('Please enter a valid email address.');
      return;
    }
    if (allEmailRecipients.some((e) => e.toLowerCase() === normalized)) {
      toast.error('This email address is already in the recipient list.');
      return;
    }
    setSavingRecipients(true);
    try {
      const updated = await updatePosProposalRecipients(proposal.id, {
        whatsapp: extraWa,
        email: [...extraEmails, normalized],
      });
      setDelivery(updated);
      setSelectedEmails((prev) => Array.from(new Set([...prev, normalized])));
      setNewEmailInput('');
      setAddingEmail(false);
      toast.success(`Added ${normalized} to Email recipients`);
    } catch (err) {
      toast.error(crmError(err));
    } finally {
      setSavingRecipients(false);
    }
  };

  const handleRemoveExtraEmail = async (emailAddr) => {
    if (emailAddr.toLowerCase() === String(primaryEmail || '').toLowerCase() || savingRecipients) return;
    setSavingRecipients(true);
    try {
      const updated = await updatePosProposalRecipients(proposal.id, {
        whatsapp: extraWa,
        email: extraEmails.filter((e) => e.toLowerCase() !== emailAddr.toLowerCase()),
      });
      setDelivery(updated);
      setSelectedEmails((prev) => prev.filter((e) => e.toLowerCase() !== emailAddr.toLowerCase()));
    } catch (err) {
      toast.error(crmError(err));
    } finally {
      setSavingRecipients(false);
    }
  };

  const toggleWaSelection = (phone) => {
    setSelectedWa((prev) => (prev.includes(phone) ? prev.filter((p) => p !== phone) : [...prev, phone]));
  };

  const toggleEmailSelection = (emailAddr) => {
    setSelectedEmails((prev) =>
      prev.includes(emailAddr) ? prev.filter((e) => e !== emailAddr) : [...prev, emailAddr],
    );
  };

  const openSendDialog = (mode = 'BOTH') => {
    setSendDialogMode(mode);
    setSendOpen(true);
  };

  const dialogWaList = sendDialogMode === 'EMAIL' ? [] : selectedWa;
  const dialogEmailList = sendDialogMode === 'WHATSAPP' ? [] : selectedEmails;

  const handleConfirmSend = async () => {
    if (!proposal || sending) return;
    if (dialogWaList.length === 0 && dialogEmailList.length === 0) {
      toast.error('Please select at least one recipient before sending.');
      return;
    }

    setSending(true);
    try {
      const attemptKey = `send-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const res = await sendPosProposal(proposal.id, {
        channels: {
          whatsapp: dialogWaList,
          email: dialogEmailList,
        },
        attemptKey,
        resend: true,
      });
      setDelivery(res);
      setProposal((prev) =>
        prev ? { ...prev, status: res?.proposalStatus || prev.status } : prev,
      );
      setSendOpen(false);

      const sentWa = dialogWaList.length > 0 && (sendDialogMode === 'WHATSAPP' || sendDialogMode === 'BOTH');
      const sentEmail = dialogEmailList.length > 0 && (sendDialogMode === 'EMAIL' || sendDialogMode === 'BOTH');
      const sentWaSet = new Set(dialogWaList);
      const sentEmailSet = new Set(dialogEmailList.map((e) => String(e || '').toLowerCase()));
      const waFailed = sentWa
        ? (res?.whatsappRecipients || []).filter(
            (r) => (!r.channel || r.channel === 'WHATSAPP') && sentWaSet.has(r.recipient) && r.status === 'FAILED',
          )
        : [];
      const emailFailed = sentEmail
        ? (res?.emailRecipients || []).filter(
            (r) =>
              (!r.channel || r.channel === 'EMAIL') &&
              sentEmailSet.has(String(r.recipient || '').toLowerCase()) &&
              r.status === 'FAILED',
          )
        : [];
      const channelErrors = [];
      if (waFailed.length > 0) {
        channelErrors.push(`WhatsApp: ${waFailed.length} failed (${waFailed[0].recipient}: ${waFailed[0]?.errorMessage || 'Delivery failed'})`);
      }
      if (emailFailed.length > 0) {
        channelErrors.push(`Email: ${emailFailed.length} failed (${emailFailed[0].recipient}: ${emailFailed[0]?.errorMessage || 'Delivery failed'})`);
      }
      if (channelErrors.length > 0) {
        toast.error(channelErrors.join(' | '));
      } else {
        toast.success('Proposal sent to selected recipients');
      }
    } catch (err) {
      toast.error(crmError(err));
    } finally {
      setSending(false);
    }
  };

  const handleRetryRecipient = async (channel, recipient = undefined) => {
    if (!proposal || sending) return;
    setSending(true);
    try {
      const attemptKey = `retry-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const res = await retryPosProposalRecipients(proposal.id, {
        channel,
        recipient,
        attemptKey,
      });
      setDelivery(res);
      const checkWa = !channel || channel === 'WHATSAPP';
      const checkEmail = !channel || channel === 'EMAIL';
      const waFailed = checkWa
        ? (res?.whatsappRecipients || []).filter((r) => (!r.channel || r.channel === 'WHATSAPP') && r.status === 'FAILED')
        : [];
      const emailFailed = checkEmail
        ? (res?.emailRecipients || []).filter((r) => (!r.channel || r.channel === 'EMAIL') && r.status === 'FAILED')
        : [];
      if (waFailed.length > 0 || emailFailed.length > 0) {
        const parts = [];
        if (waFailed.length > 0) parts.push(`WhatsApp: ${waFailed[0].recipient} (${waFailed[0]?.errorMessage || 'Failed'})`);
        if (emailFailed.length > 0) parts.push(`Email: ${emailFailed[0].recipient} (${emailFailed[0]?.errorMessage || 'Failed'})`);
        toast.error(`Retry finished with failure — ${parts.join(' | ')}`);
      } else {
        toast.success('Retry attempt succeeded');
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
  const waRecipients = (delivery?.whatsappRecipients || []).filter(
    (r) => (!r.channel || r.channel === 'WHATSAPP') && !String(r.recipient || '').includes('@'),
  );
  const emailRecipients = (delivery?.emailRecipients || []).filter(
    (r) => (!r.channel || r.channel === 'EMAIL') && !/^\+?\d{10,15}$/.test(String(r.recipient || '').trim()),
  );
  const hasAnyFailed = [...waRecipients, ...emailRecipients].some((r) => r.status === 'FAILED');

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
              onClick={() => openSendDialog('BOTH')}
              className="h-10 rounded-xl bg-[#16A34A] px-4 text-sm font-bold text-white hover:bg-[#15803D]"
            >
              <Send className="mr-2 size-4" />
              Send to Selected Recipients
            </Button>
            <Link href="/admin/master/point-of-sale">
              <Button variant="outline" className="h-10 rounded-xl border-slate-200 bg-white px-3.5 text-sm font-semibold">
                <ArrowLeft className="mr-2 size-4" /> Point of Sale
              </Button>
            </Link>
          </div>
        }
      />

      {/* Multi-Recipient Delivery Status Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Delivery Status & Recipients</h2>
            <p className="text-xs text-slate-500">
              Select or add WhatsApp numbers and email addresses. Sending tracks each recipient independently.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {hasAnyFailed ? (
              <Button
                type="button"
                variant="outline"
                disabled={sending}
                onClick={() => handleRetryRecipient(undefined, undefined)}
                className="h-8 rounded-lg border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-100"
              >
                <RotateCcw className="mr-1.5 size-3.5" /> Retry All Failed
              </Button>
            ) : null}
            <Button
              type="button"
              variant="outline"
              onClick={loadProposalAndStatus}
              className="h-8 rounded-lg border-slate-200 px-2.5 text-xs font-semibold"
            >
              <RefreshCw className="mr-1.5 size-3.5" /> Refresh Status
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* WhatsApp Column */}
          <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/50 p-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
                  <MessageSquare className="size-4 text-[#16A34A]" />
                  <span>WhatsApp</span>
                </div>
                <StatusPill status={waDelivery?.status || 'NOT_SENT'} />
              </div>

              {/* WhatsApp Recipient Chips */}
              <div>
                <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  WhatsApp Recipients
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {allWaRecipients.map((phone) => {
                    const checked = selectedWa.includes(phone);
                    const isPrimary = phone === primaryPhone;
                    return (
                      <div
                        key={phone}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                          checked
                            ? 'border-emerald-300 bg-emerald-50 text-[#15803D]'
                            : 'border-slate-200 bg-white text-slate-600'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleWaSelection(phone)}
                          className="inline-flex items-center gap-1"
                        >
                          <Check className={`size-3.5 ${checked ? 'opacity-100' : 'opacity-25'}`} />
                          <span>{phone}</span>
                          {isPrimary ? (
                            <span className="rounded bg-emerald-100 px-1 text-[9px] font-bold">PRIMARY</span>
                          ) : null}
                        </button>
                        {!isPrimary ? (
                          <button
                            type="button"
                            onClick={() => handleRemoveExtraPhone(phone)}
                            className="ml-0.5 rounded-full p-0.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            title="Remove number"
                          >
                            <X className="size-3" />
                          </button>
                        ) : null}
                      </div>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => setAddingPhone((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-full border border-dashed border-emerald-300 bg-white px-2.5 py-1 text-xs font-semibold text-[#15803D] hover:bg-emerald-50"
                  >
                    <Plus className="size-3.5" /> Add Number
                  </button>
                </div>

                {addingPhone ? (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-xl border border-emerald-200 bg-white p-2.5">
                    <select
                      value={newCountryCode}
                      onChange={(e) => setNewCountryCode(e.target.value)}
                      className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs font-semibold"
                    >
                      {COUNTRY_CODES.map((cc) => (
                        <option key={cc} value={cc}>
                          {cc}
                        </option>
                      ))}
                    </select>
                    <Input
                      value={newPhoneInput}
                      onChange={(e) => setNewPhoneInput(e.target.value)}
                      placeholder="10-digit mobile number"
                      className="h-9 min-w-[140px] flex-1 rounded-lg border-slate-200 text-xs"
                    />
                    <Button
                      type="button"
                      disabled={savingRecipients}
                      onClick={handleAddPhone}
                      className="h-9 rounded-lg bg-[#16A34A] px-3 text-xs font-semibold text-white hover:bg-[#15803D]"
                    >
                      Save
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setAddingPhone(false)}
                      className="h-9 rounded-lg border-slate-200 px-2.5 text-xs"
                    >
                      Cancel
                    </Button>
                  </div>
                ) : null}
              </div>

              {/* Per-recipient WhatsApp Delivery Rows */}
              {waRecipients.length > 0 ? (
                <div className="space-y-1.5 pt-1">
                  {waRecipients.map((rec) => (
                    <div
                      key={rec.recipient}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-slate-800">{rec.recipient}</div>
                        {rec.errorMessage ? (
                          <div className="mt-0.5 flex items-center gap-1 text-[11px] text-rose-600">
                            <AlertTriangle className="size-3 shrink-0" />
                            <span className="break-words">{rec.errorMessage}</span>
                          </div>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <StatusPill status={rec.status} />
                        {rec.status === 'FAILED' ? (
                          <>
                            <Button
                              type="button"
                              variant="outline"
                              disabled={sending}
                              onClick={() => handleRetryRecipient('WHATSAPP', rec.recipient)}
                              className="h-7 rounded-md border-emerald-200 bg-emerald-50 px-2 text-[11px] font-semibold text-[#15803D]"
                            >
                              Retry
                            </Button>
                            {rec.recipient !== primaryPhone ? (
                              <Button
                                type="button"
                                variant="outline"
                                disabled={savingRecipients || sending}
                                onClick={() => handleRemovePhone(rec.recipient)}
                                className="h-7 rounded-md border-slate-200 bg-white px-2 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
                              >
                                Remove
                              </Button>
                            ) : null}
                          </>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="flex justify-end border-t border-slate-200 pt-2.5">
              <Button
                type="button"
                variant="outline"
                disabled={sending || selectedWa.length === 0}
                onClick={() => openSendDialog('WHATSAPP')}
                className="h-8 rounded-lg border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-[#15803D] hover:bg-emerald-100"
              >
                <Send className="mr-1.5 size-3.5" />
                Send WhatsApp ({selectedWa.length})
              </Button>
            </div>
          </div>

          {/* Email Column */}
          <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/50 p-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
                  <Mail className="size-4 text-[#16A34A]" />
                  <span>Email</span>
                </div>
                <StatusPill status={emailDelivery?.status || 'NOT_SENT'} />
              </div>

              {/* Email Recipient Chips */}
              <div>
                <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Email Recipients
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {allEmailRecipients.map((emailAddr) => {
                    const checked = selectedEmails.includes(emailAddr);
                    const isPrimary =
                      emailAddr.toLowerCase() === String(primaryEmail || '').toLowerCase();
                    return (
                      <div
                        key={emailAddr}
                        className={`inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                          checked
                            ? 'border-emerald-300 bg-emerald-50 text-[#15803D]'
                            : 'border-slate-200 bg-white text-slate-600'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleEmailSelection(emailAddr)}
                          className="inline-flex min-w-0 items-center gap-1"
                        >
                          <Check className={`size-3.5 shrink-0 ${checked ? 'opacity-100' : 'opacity-25'}`} />
                          <span className="truncate">{emailAddr}</span>
                          {isPrimary ? (
                            <span className="shrink-0 rounded bg-emerald-100 px-1 text-[9px] font-bold">PRIMARY</span>
                          ) : null}
                        </button>
                        {!isPrimary ? (
                          <button
                            type="button"
                            onClick={() => handleRemoveExtraEmail(emailAddr)}
                            className="ml-0.5 shrink-0 rounded-full p-0.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            title="Remove email"
                          >
                            <X className="size-3" />
                          </button>
                        ) : null}
                      </div>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => setAddingEmail((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-full border border-dashed border-emerald-300 bg-white px-2.5 py-1 text-xs font-semibold text-[#15803D] hover:bg-emerald-50"
                  >
                    <Plus className="size-3.5" /> Add Email
                  </button>
                </div>

                {addingEmail ? (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-xl border border-emerald-200 bg-white p-2.5">
                    <Input
                      type="email"
                      value={newEmailInput}
                      onChange={(e) => setNewEmailInput(e.target.value)}
                      placeholder="accounts@company.com"
                      className="h-9 min-w-[180px] flex-1 rounded-lg border-slate-200 text-xs"
                    />
                    <Button
                      type="button"
                      disabled={savingRecipients}
                      onClick={handleAddEmail}
                      className="h-9 rounded-lg bg-[#16A34A] px-3 text-xs font-semibold text-white hover:bg-[#15803D]"
                    >
                      Save
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setAddingEmail(false)}
                      className="h-9 rounded-lg border-slate-200 px-2.5 text-xs"
                    >
                      Cancel
                    </Button>
                  </div>
                ) : null}
              </div>

              {/* Per-recipient Email Delivery Rows */}
              {emailRecipients.length > 0 ? (
                <div className="space-y-1.5 pt-1">
                  {emailRecipients.map((rec) => (
                    <div
                      key={rec.recipient}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="break-all font-medium text-slate-800">{rec.recipient}</div>
                        {rec.errorMessage && !/^Meta\s*#?13\d+/i.test(String(rec.errorMessage).trim()) ? (
                          <div className="mt-0.5 flex items-center gap-1 text-[11px] text-rose-600">
                            <AlertTriangle className="size-3 shrink-0" />
                            <span className="break-words">{rec.errorMessage}</span>
                          </div>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <StatusPill status={rec.status} />
                        {rec.status === 'FAILED' ? (
                          <>
                            <Button
                              type="button"
                              variant="outline"
                              disabled={sending}
                              onClick={() => handleRetryRecipient('EMAIL', rec.recipient)}
                              className="h-7 rounded-md border-emerald-200 bg-emerald-50 px-2 text-[11px] font-semibold text-[#15803D]"
                            >
                              Retry
                            </Button>
                            {rec.recipient.toLowerCase() !== String(primaryEmail || '').toLowerCase() ? (
                              <Button
                                type="button"
                                variant="outline"
                                disabled={savingRecipients || sending}
                                onClick={() => handleRemoveExtraEmail(rec.recipient)}
                                className="h-7 rounded-md border-slate-200 bg-white px-2 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
                              >
                                Remove
                              </Button>
                            ) : null}
                          </>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="flex justify-end border-t border-slate-200 pt-2.5">
              <Button
                type="button"
                variant="outline"
                disabled={sending || selectedEmails.length === 0}
                onClick={() => openSendDialog('EMAIL')}
                className="h-8 rounded-lg border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-[#15803D] hover:bg-emerald-100"
              >
                <Send className="mr-1.5 size-3.5" />
                Send Email ({selectedEmails.length})
              </Button>
            </div>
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
                <th className="px-4 py-3">Billing Cycle</th>
                <th className="px-4 py-3 text-right">Qty</th>
                <th className="px-4 py-3 text-right">Unit Price</th>
                <th className="px-4 py-3 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(proposal.items || []).map((item) => (
                <tr key={item.id}>
                  <td className="px-4 py-3 font-semibold text-slate-900">{item.planName}</td>
                  <td className="px-4 py-3 text-slate-600">{itemBillingCycleText(item)}</td>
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
                  {itemBillingCycleText(item)}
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

      {/* Multi-Recipient Send Confirmation Dialog */}
      <Dialog open={sendOpen} onOpenChange={(open) => !sending && setSendOpen(open)}>
        <DialogContent className="max-w-lg rounded-2xl border border-emerald-200 bg-white p-6">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#16A34A]">
              <Send className="size-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold text-slate-900">
                Confirm Proposal Delivery
              </DialogTitle>
              <DialogDescription className="mt-1 text-xs text-slate-500">
                Proposal: <span className="font-mono font-bold text-slate-800">{proposal.proposalNumber}</span>
              </DialogDescription>
            </div>
          </div>

          <div className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
            {dialogWaList.length > 0 ? (
              <div>
                <div className="font-bold text-slate-700">WhatsApp ({dialogWaList.length}):</div>
                <ul className="mt-1 list-disc space-y-0.5 pl-4 text-slate-700">
                  {dialogWaList.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {dialogEmailList.length > 0 ? (
              <div>
                <div className="font-bold text-slate-700">Email ({dialogEmailList.length}):</div>
                <ul className="mt-1 list-disc space-y-0.5 pl-4 text-slate-700">
                  {dialogEmailList.map((e) => (
                    <li key={e} className="break-all">{e}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="flex items-center justify-between border-t border-slate-200 pt-2">
              <span className="text-slate-500">Attachment:</span>
              <span className="inline-flex items-center gap-1 font-mono font-semibold text-slate-800">
                <CheckCircle2 className="size-3.5 text-[#16A34A]" /> {pdfFilename}
              </span>
            </div>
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
              disabled={sending || (dialogWaList.length === 0 && dialogEmailList.length === 0)}
              onClick={handleConfirmSend}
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
