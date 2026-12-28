'use client';

import * as React from 'react';
import {
  CheckCircle2,
  Download,
  Loader2,
  MessageCircle,
  Printer,
  Receipt,
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { crmError } from '@/modules/crm/crm-api';
import {
  fetchCustomerLastBill,
  fetchCustomerLastBillPdfBlob,
  fetchLatestPosBill,
  resendCustomerLastBillWhatsapp,
} from '@/modules/pos/pos-api';

const formatInrExact = (value) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

export function LastBillInfoCard({ selectedCustomer, refreshTrigger = 0 }) {
  const [bill, setBill] = React.useState(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');
  const [printing, setPrinting] = React.useState(false);
  const [resending, setResending] = React.useState(false);
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [localRefresh, setLocalRefresh] = React.useState(0);

  const customerId =
    selectedCustomer?.customerId ||
    (selectedCustomer?.kind === 'LEAD' ? selectedCustomer?.leadId : null) ||
    selectedCustomer?.id ||
    null;
  const customerKind = selectedCustomer?.customerId
    ? 'CUSTOMER'
    : selectedCustomer?.kind || 'CUSTOMER';

  React.useEffect(() => {
    let cancelled = false;
    setBill(null);
    setError('');
    setLoading(true);
    const req = customerId
      ? fetchCustomerLastBill(customerId, customerKind)
      : fetchLatestPosBill();
    req
      .then((data) => {
        if (!cancelled) setBill(data || null);
      })
      .catch((err) => {
        if (!cancelled) {
          setBill(null);
          const msg = crmError(err) || 'Failed to load last proposal.';
          setError(msg);
          if (process.env.NODE_ENV !== 'production') {
            console.warn('[POS][LastBill]', {
              customerId: selectedCustomer?.customerId ?? null,
              leadId: selectedCustomer?.leadId ?? null,
              endpoint: customerId
                ? `/admin/pos/customers/${customerId}/last-bill?kind=${customerKind}`
                : '/admin/pos/last-bill',
              status: err?.response?.status ?? 'ERR',
              error: msg,
            });
          }
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [customerId, customerKind, refreshTrigger, localRefresh]);

  const effectiveCustomerId = customerId || bill?.customerId || null;
  const effectiveCustomerKind = customerId ? customerKind : 'CUSTOMER';

  const handlePrint = async () => {
    if (!effectiveCustomerId || !bill?.invoiceId || printing) return;
    setPrinting(true);
    try {
      const blob = await fetchCustomerLastBillPdfBlob(
        effectiveCustomerId,
        effectiveCustomerKind,
        bill.invoiceId,
      );
      const url = window.URL.createObjectURL(blob);
      const win = window.open(url, '_blank', 'noopener,noreferrer');
      if (win) {
        win.addEventListener('load', () => {
          try {
            win.focus();
            win.print();
          } catch (_) {}
        });
      } else {
        // Fallback download if popup blocked
        const a = document.createElement('a');
        a.href = url;
        a.download = `${bill.invoiceNo || `Invoice-${bill.invoiceId}`}.pdf`;
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
      setTimeout(() => window.URL.revokeObjectURL(url), 60000);
    } catch (err) {
      toast.error(crmError(err) || 'Unable to print last bill.');
    } finally {
      setPrinting(false);
    }
  };

  const handleDownload = async () => {
    if (!effectiveCustomerId || !bill?.invoiceId || printing) return;
    setPrinting(true);
    try {
      const blob = await fetchCustomerLastBillPdfBlob(
        effectiveCustomerId,
        effectiveCustomerKind,
        bill.invoiceId,
      );
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${bill.invoiceNo || `Invoice-${bill.invoiceId}`}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => window.URL.revokeObjectURL(url), 2000);
    } catch (err) {
      toast.error(crmError(err) || 'Unable to download last bill PDF.');
    } finally {
      setPrinting(false);
    }
  };

  const handleConfirmResendWhatsapp = async () => {
    if (!effectiveCustomerId || !bill?.invoiceId || resending) return;
    setResending(true);
    try {
      const res = await resendCustomerLastBillWhatsapp(effectiveCustomerId, {
        invoiceId: bill.invoiceId,
        kind: effectiveCustomerKind,
      });
      if (res?.status === 'FAILED' || res?.success === false) {
        toast.error(res?.message || 'WhatsApp delivery could not be completed.');
        setLocalRefresh((k) => k + 1);
        return;
      }
      setConfirmOpen(false);
      toast.success(
        `Invoice ${bill.invoiceNo} sent via WhatsApp to ${res?.recipient || bill.customerPhone || 'customer'}.`,
      );
      setLocalRefresh((k) => k + 1);
    } catch (err) {
      toast.error(crmError(err) || 'WhatsApp resend failed.');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
        <h3 className="flex items-center gap-1.5 text-xs font-bold text-[#163A2E]">
          <Receipt className="size-4 text-[#107569]" />
          Last Proposal
        </h3>
        {bill?.status ? (
          <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-800">
            {String(bill.status).replace(/_/g, ' ')}
          </span>
        ) : null}
      </div>

      {/* States */}
      {loading ? (
        <div className="flex items-center gap-2 py-3 text-xs text-slate-500">
          <Loader2 className="size-4 animate-spin text-[#107569]" />
          Loading last proposal…
        </div>
      ) : error ? (
        <p className="py-2 text-xs text-rose-600">{error}</p>
      ) : !bill ? (
        <p className="py-2 text-xs text-slate-500">No previous proposal available.</p>
      ) : (
        <>
          <div className="space-y-2 rounded-lg bg-slate-50/90 p-2.5 text-xs">
            {bill.customerName && (
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-slate-500">Customer</span>
                <span className="truncate font-semibold text-slate-800 max-w-[165px]">
                  {bill.customerName}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-slate-500">Last Proposal No.</span>
              <span className="font-bold text-slate-900 tabular-nums">
                {bill.invoiceNo}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-slate-500">Last Proposal Date</span>
              <span className="font-semibold text-slate-700">
                {bill.issueDate
                  ? new Date(bill.issueDate).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })
                  : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-slate-500">Last Proposal Amount</span>
              <span className="font-extrabold text-[#163A2E] tabular-nums">
                {formatInrExact(bill.totalAmount)}
              </span>
            </div>
            {bill.whatsappDeliveryStatus ? (
              <div className="flex items-center justify-between gap-2 border-t border-slate-200/70 pt-1.5 text-[10.5px] text-slate-500">
                <span>WhatsApp Status</span>
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                  <CheckCircle2 className="size-3" />
                  {bill.whatsappDeliveryStatus}
                </span>
              </div>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              disabled={printing}
              onClick={handlePrint}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-orange-500 px-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-orange-600 disabled:opacity-60"
            >
              {printing ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Printer className="size-3.5" />
              )}
              <span>Last Proposal Print</span>
            </button>

            <button
              type="button"
              disabled={resending}
              onClick={() => setConfirmOpen(true)}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#25D366] px-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#1ebe5d] disabled:opacity-60"
            >
              {resending ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <MessageCircle className="size-3.5" />
              )}
              <span>Resend WhatsApp</span>
            </button>
          </div>

          <button
            type="button"
            disabled={printing}
            onClick={handleDownload}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white py-1.5 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <Download className="size-3" />
            Download PDF
          </button>
        </>
      )}

      {/* Confirmation Dialog */}
      {confirmOpen && bill && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-3">
            <h4 className="text-sm font-bold text-slate-900">
              Resend Invoice via WhatsApp?
            </h4>
            <p className="text-xs text-slate-600 leading-relaxed">
              Send invoice <strong>{bill.invoiceNo}</strong> (
              <strong>{formatInrExact(bill.totalAmount)}</strong>) to{' '}
              <strong>
                {bill.customerPhone || selectedCustomer?.phone || 'registered number'}
              </strong>
              ?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={resending}
                onClick={() => setConfirmOpen(false)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={resending}
                onClick={handleConfirmResendWhatsapp}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#25D366] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#1ebe5d] disabled:opacity-60"
              >
                {resending ? 'Sending…' : 'Confirm & Send'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
