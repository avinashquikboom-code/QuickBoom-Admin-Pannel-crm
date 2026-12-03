'use client';

import * as React from 'react';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  createMetaManualPayment,
  verifyMetaManualPayment,
} from '@/modules/meta-billing/meta-billing-api';
import { suiteError } from '@/modules/suite/suite-api';
import { toast } from '@/hooks/use-toast';
import {
  formatMoney,
  formatSyncTime,
  PaymentStatusBadge,
} from './MetaBillingHelpers';
import { CheckCircle2, ShieldAlert, XCircle } from 'lucide-react';

export function ManualPaymentDrawer({
  open,
  onOpenChange,
  mode = 'create', // 'create' | 'verify' | 'view'
  initialAccount = null, // { metaBusinessId, accountType, targetAccountId, targetAccountName, currency, paymentPurpose }
  record = null,
  onSuccess,
}) {
  const [submitting, setSubmitting] = React.useState(false);
  const [form, setForm] = React.useState({
    metaBusinessId: '',
    accountType: 'WABA',
    targetAccountId: '',
    targetAccountName: '',
    paymentPurpose: 'WHATSAPP_BILLING',
    amount: '',
    currency: 'INR',
    paymentDate: new Date().toISOString().slice(0, 10),
    metaTransactionRef: '',
    evidenceUrl: '',
    notes: '',
  });
  const [verifyNotes, setVerifyNotes] = React.useState('');
  const [rejectionReason, setRejectionReason] = React.useState('');

  React.useEffect(() => {
    if (!open) return;
    if (mode === 'create') {
      setForm({
        metaBusinessId: initialAccount?.metaBusinessId || '',
        accountType: initialAccount?.accountType || 'WABA',
        targetAccountId: initialAccount?.targetAccountId || '',
        targetAccountName: initialAccount?.targetAccountName || '',
        paymentPurpose:
          initialAccount?.paymentPurpose ||
          (initialAccount?.accountType === 'AD_ACCOUNT'
            ? 'ADS_PREPAID_FUNDS'
            : 'WHATSAPP_BILLING'),
        amount: '',
        currency: initialAccount?.currency || 'INR',
        paymentDate: new Date().toISOString().slice(0, 10),
        metaTransactionRef: '',
        evidenceUrl: '',
        notes: '',
      });
    } else if (record) {
      setVerifyNotes(record.notes || '');
      setRejectionReason(record.rejectionReason || '');
    }
  }, [open, mode, initialAccount, record]);

  async function handleCreateSubmit(e) {
    e.preventDefault();
    const numericAmount = Number(form.amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      toast({
        title: 'Invalid amount',
        description: 'Enter a valid payment amount greater than 0.',
        variant: 'destructive',
      });
      return;
    }

    setSubmitting(true);
    try {
      await createMetaManualPayment({
        metaBusinessId: form.metaBusinessId.trim(),
        accountType: form.accountType,
        targetAccountId: form.targetAccountId.trim(),
        targetAccountName: form.targetAccountName.trim() || undefined,
        paymentPurpose: form.paymentPurpose,
        amount: numericAmount,
        currency: (form.currency || 'INR').trim().toUpperCase(),
        paymentDate: new Date(form.paymentDate).toISOString(),
        metaTransactionRef: form.metaTransactionRef.trim() || undefined,
        evidenceUrl: form.evidenceUrl.trim() || undefined,
        notes: form.notes.trim() || undefined,
        verificationStatus: 'PENDING_VERIFICATION',
      });
      toast({
        title: 'Manual payment recorded',
        description:
          'Saved as Pending Verification (QB Suite Internal Record). An administrator must verify it.',
      });
      onOpenChange(false);
      onSuccess?.();
    } catch (err) {
      toast({
        title: 'Could not save payment record',
        description: suiteError(err),
        variant: 'destructive',
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDecision(decision) {
    if (!record) return;
    if (decision === 'REJECTED' && !rejectionReason.trim()) {
      toast({
        title: 'Rejection reason required',
        description: 'Please provide a reason before rejecting this record.',
        variant: 'destructive',
      });
      return;
    }

    setSubmitting(true);
    try {
      await verifyMetaManualPayment(record.id, {
        decision,
        notes: verifyNotes.trim() || undefined,
        rejectionReason:
          decision === 'REJECTED' ? rejectionReason.trim() : undefined,
      });
      toast({
        title: `Payment marked ${decision.toLowerCase()}`,
        description: 'Manual payment verification status updated and audited.',
      });
      onOpenChange(false);
      onSuccess?.();
    } catch (err) {
      toast({
        title: 'Verification failed',
        description: suiteError(err),
        variant: 'destructive',
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
        <SheetHeader>
          <SheetTitle>
            {mode === 'create'
              ? 'Record Manual Meta Payment'
              : mode === 'verify'
                ? 'Verify Manual Payment Record'
                : 'Transaction Details'}
          </SheetTitle>
          <SheetDescription>
            {mode === 'create'
              ? 'Log a payment completed directly in Meta Business Suite / Ads Manager. Never enter card numbers, CVV, or UPI PINs.'
              : 'QB Suite internal verification record. Distinguish internal records from Meta-confirmed transactions.'}
          </SheetDescription>
        </SheetHeader>

        {mode === 'create' ? (
          <form onSubmit={handleCreateSubmit} className="mt-5 space-y-4">
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
              Submitted records always start as <strong>Pending Verification</strong> and are never auto-verified.
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Account Type</Label>
                <Select
                  value={form.accountType}
                  onValueChange={(val) =>
                    setForm((prev) => ({
                      ...prev,
                      accountType: val,
                      paymentPurpose:
                        val === 'WABA' ? 'WHATSAPP_BILLING' : 'ADS_PREPAID_FUNDS',
                    }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="WABA">WhatsApp (WABA)</SelectItem>
                    <SelectItem value="AD_ACCOUNT">Ads Account</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Payment Purpose</Label>
                <Select
                  value={form.paymentPurpose}
                  onValueChange={(val) =>
                    setForm((prev) => ({ ...prev, paymentPurpose: val }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="WHATSAPP_BILLING">WhatsApp Billing</SelectItem>
                    <SelectItem value="ADS_PREPAID_FUNDS">Ads Prepaid Funds</SelectItem>
                    <SelectItem value="ADS_OUTSTANDING_PAYMENT">Ads Outstanding Payment</SelectItem>
                    <SelectItem value="ADS_BILLING">Ads Billing</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Meta Business ID</Label>
                <Input
                  required
                  value={form.metaBusinessId}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, metaBusinessId: e.target.value }))
                  }
                  placeholder="e.g. 1234567890123"
                />
              </div>
              <div className="space-y-1.5">
                <Label>
                  {form.accountType === 'WABA' ? 'WABA ID' : 'Ad Account ID'}
                </Label>
                <Input
                  required
                  value={form.targetAccountId}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, targetAccountId: e.target.value }))
                  }
                  placeholder="Account ID"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2 space-y-1.5">
                <Label>Amount</Label>
                <Input
                  required
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={form.amount}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, amount: e.target.value }))
                  }
                  placeholder="0.00"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Currency</Label>
                <Input
                  required
                  value={form.currency}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, currency: e.target.value }))
                  }
                  placeholder="INR"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Payment Date</Label>
                <Input
                  required
                  type="date"
                  value={form.paymentDate}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, paymentDate: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label>Meta Transaction / Ref ID</Label>
                <Input
                  value={form.metaTransactionRef}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      metaTransactionRef: e.target.value,
                    }))
                  }
                  placeholder="Optional receipt/txn ID"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Evidence Attachment URL (Optional)</Label>
              <Input
                value={form.evidenceUrl}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, evidenceUrl: e.target.value }))
                }
                placeholder="https://..."
              />
            </div>

            <div className="space-y-1.5">
              <Label>Notes</Label>
              <Textarea
                rows={3}
                value={form.notes}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, notes: e.target.value }))
                }
                placeholder="Optional reconciliation notes (no card/CVV/UPI PIN)"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={submitting}
                className="bg-[#20C466] hover:bg-[#1bb05a] text-white"
              >
                {submitting ? 'Saving...' : 'Submit for Verification'}
              </Button>
            </div>
          </form>
        ) : record ? (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Status</span>
                <PaymentStatusBadge status={record.verificationStatus} />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Record Source</span>
                <span className="font-semibold text-slate-800">
                  {record.recordSource || 'QB_SUITE_INTERNAL'} (Internal Record)
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Amount</span>
                <span className="font-bold text-slate-900">
                  {formatMoney(record.amount, record.currency)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Meta Business ID</span>
                <span className="font-mono text-slate-700">{record.metaBusinessId}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">{record.accountType} ID</span>
                <span className="font-mono text-slate-700">{record.targetAccountId}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Meta Txn Ref</span>
                <span className="font-mono text-slate-700">
                  {record.metaTransactionRef || 'Not provided'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Payment Date</span>
                <span className="text-slate-700">
                  {formatSyncTime(record.paymentDate)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Submitted By</span>
                <span className="text-slate-700">{record.submittedByName || 'Admin'}</span>
              </div>
              {record.verifiedByName ? (
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Reviewed By</span>
                  <span className="text-slate-700">
                    {record.verifiedByName} ({formatSyncTime(record.verifiedAt)})
                  </span>
                </div>
              ) : null}
              {record.evidenceUrl ? (
                <div className="pt-1">
                  <a
                    href={record.evidenceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-emerald-700 underline font-medium"
                  >
                    Open Payment Evidence Attachment
                  </a>
                </div>
              ) : null}
            </div>

            {mode === 'verify' &&
            record.verificationStatus !== 'VERIFIED' ? (
              <div className="space-y-3 border-t border-slate-200 pt-4">
                <div className="space-y-1.5">
                  <Label>Verification Notes</Label>
                  <Textarea
                    rows={2}
                    value={verifyNotes}
                    onChange={(e) => setVerifyNotes(e.target.value)}
                    placeholder="Confirmation details from Meta Billing receipt..."
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Rejection Reason (Required if rejecting)</Label>
                  <Input
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    placeholder="e.g. Transaction reference not found in Meta Billing"
                  />
                </div>
                <div className="flex flex-wrap gap-2 pt-2">
                  <Button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleDecision('VERIFIED')}
                    className="bg-[#20C466] hover:bg-[#1bb05a] text-white"
                  >
                    <CheckCircle2 className="mr-1.5 size-4" />
                    Verify Payment
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    disabled={submitting}
                    onClick={() => handleDecision('REJECTED')}
                  >
                    <ShieldAlert className="mr-1.5 size-4" />
                    Reject
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={submitting}
                    onClick={() => handleDecision('FAILED')}
                  >
                    <XCircle className="mr-1.5 size-4" />
                    Mark Failed
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
