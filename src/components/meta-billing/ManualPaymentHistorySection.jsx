'use client';

import * as React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Eye, Plus, ShieldCheck } from 'lucide-react';
import {
  formatMoney,
  formatSyncTime,
  PaymentStatusBadge,
} from './MetaBillingHelpers';

export function ManualPaymentHistorySection({
  payments,
  onCreateNew,
  onViewRecord,
  onVerifyRecord,
}) {
  const [statusFilter, setStatusFilter] = React.useState('ALL');
  const [typeFilter, setTypeFilter] = React.useState('ALL');
  const [fromDate, setFromDate] = React.useState('');
  const [toDate, setToDate] = React.useState('');

  const filtered = (payments || []).filter((p) => {
    if (statusFilter !== 'ALL' && p.verificationStatus !== statusFilter) {
      return false;
    }
    if (typeFilter !== 'ALL' && p.accountType !== typeFilter) {
      return false;
    }
    const rawDate = p.paymentDate || p.createdAt;
    if (fromDate && rawDate) {
      if (new Date(rawDate) < new Date(fromDate)) return false;
    }
    if (toDate && rawDate) {
      const end = new Date(toDate);
      end.setHours(23, 59, 59, 999);
      if (new Date(rawDate) > end) return false;
    }
    return true;
  });

  return (
    <Card className="border-slate-200 shadow-2xs">
      <CardHeader className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-base font-bold text-slate-900">
            Manual Payment History &amp; Verification
          </CardTitle>
          <p className="mt-0.5 text-xs text-slate-500">
            QB Suite internal payment logs. Records marked <strong>QB Suite Internal</strong> require administrator verification and are distinct from Meta-confirmed API responses.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="h-8 rounded-md border border-slate-200 px-2 text-xs text-slate-700"
            aria-label="Payment history from date"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="h-8 rounded-md border border-slate-200 px-2 text-xs text-slate-700"
            aria-label="Payment history to date"
          />
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="h-8 w-36 text-xs">
              <SelectValue placeholder="Account Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Accounts</SelectItem>
              <SelectItem value="WABA">WhatsApp (WABA)</SelectItem>
              <SelectItem value="AD_ACCOUNT">Ads Account</SelectItem>
            </SelectContent>
          </Select>

          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="h-8 w-44 text-xs">
              <SelectValue placeholder="Verification Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Statuses</SelectItem>
              <SelectItem value="INITIATED">Initiated</SelectItem>
              <SelectItem value="PENDING_VERIFICATION">Pending Verification</SelectItem>
              <SelectItem value="VERIFIED">Verified</SelectItem>
              <SelectItem value="REJECTED">Rejected</SelectItem>
              <SelectItem value="FAILED">Failed</SelectItem>
            </SelectContent>
          </Select>

          <Button
            size="sm"
            onClick={onCreateNew}
            className="h-8 text-xs bg-[#20C466] hover:bg-[#1bb05a] text-white"
          >
            <Plus className="mr-1.5 size-3.5" />
            Record Payment
          </Button>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No manual payment records match the current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-100">
                <tr>
                  <th className="px-4 py-3 font-semibold">Account</th>
                  <th className="px-4 py-3 font-semibold">Purpose</th>
                  <th className="px-4 py-3 font-semibold">Amount</th>
                  <th className="px-4 py-3 font-semibold">Payment Date</th>
                  <th className="px-4 py-3 font-semibold">Meta Txn Ref</th>
                  <th className="px-4 py-3 font-semibold">Source</th>
                  <th className="px-4 py-3 font-semibold">Submitted / Verified</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">
                        {p.targetAccountName || p.targetAccountId}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {p.accountType} • {p.targetAccountId}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {String(p.paymentPurpose || '').replace(/_/g, ' ')}
                    </td>
                    <td className="px-4 py-3 font-bold text-slate-900">
                      {formatMoney(p.amount, p.currency)}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {formatSyncTime(p.paymentDate)}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-600">
                      {p.metaTransactionRef || '-'}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="outline" className="text-[10px] bg-slate-50">
                        QB Suite Internal
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      <div>By: {p.submittedByName || 'Admin'}</div>
                      {p.verifiedByName ? (
                        <div className="text-[11px] text-slate-400">
                          Reviewed: {p.verifiedByName}
                        </div>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <PaymentStatusBadge status={p.verificationStatus} />
                    </td>
                    <td className="px-4 py-3 text-right space-x-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-xs"
                        onClick={() => onViewRecord(p)}
                      >
                        <Eye className="mr-1 size-3.5" />
                        View
                      </Button>
                      {p.verificationStatus !== 'VERIFIED' ? (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-xs"
                          onClick={() => onVerifyRecord(p)}
                        >
                          <ShieldCheck className="mr-1 size-3.5 text-emerald-600" />
                          Verify
                        </Button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
