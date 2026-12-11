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
import {
  AlertCircle,
  ExternalLink,
  Megaphone,
  PlusCircle,
  RefreshCw,
  Wallet,
} from 'lucide-react';
import { loadAdAccountTransactions } from '@/modules/meta-billing/meta-billing-api';
import {
  ConnectionStatusBadge,
  formatMoney,
  formatSyncTime,
  StaleDataBadge,
} from './MetaBillingHelpers';

export function AdsBillingSection({
  data,
  refreshing,
  onRefreshBilling,
  onReauthorize,
  onOpenOfficialBilling,
  onRecordManualPayment,
}) {
  const adAccounts = data?.adAccounts || [];
  const diagnostics = data?.diagnostics || {};
  const [selectedAdId, setSelectedAdId] = React.useState('ALL');
  const [txSince, setTxSince] = React.useState('');
  const [txUntil, setTxUntil] = React.useState('');
  const [txStatus, setTxStatus] = React.useState('ALL');
  const [txLoading, setTxLoading] = React.useState(false);
  const [txResult, setTxResult] = React.useState(null);

  const activeAccountForTx =
    selectedAdId !== 'ALL'
      ? adAccounts.find((a) => a.adAccountId === selectedAdId) || null
      : adAccounts.length === 1
        ? adAccounts[0]
        : null;

  const fetchTransactions = React.useCallback(async () => {
    if (!activeAccountForTx) {
      setTxResult(null);
      return;
    }
    setTxLoading(true);
    try {
      const res = await loadAdAccountTransactions(activeAccountForTx.adAccountId, {
        ...(txSince ? { since: txSince } : {}),
        ...(txUntil ? { until: txUntil } : {}),
        ...(txStatus !== 'ALL' ? { status: txStatus } : {}),
      });
      setTxResult(res);
    } catch (err) {
      setTxResult({
        transactions: [],
        unavailableReason:
          err?.response?.data?.message || err?.message || 'Failed to load Meta transactions.',
      });
    } finally {
      setTxLoading(false);
    }
  }, [activeAccountForTx, txSince, txUntil, txStatus]);

  React.useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  const visibleAccounts =
    selectedAdId === 'ALL'
      ? adAccounts
      : adAccounts.filter((a) => a.adAccountId === selectedAdId);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            B. Facebook &amp; Instagram Ads Billing
          </h2>
          <p className="text-xs text-slate-500">
            Official Marketing API billing configuration, available funds, outstanding balances, and spending limits.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {diagnostics?.lastSyncedAt ? (
            <span className="text-[11px] text-slate-500">
              Last Synced: {formatSyncTime(diagnostics.lastSyncedAt)}
            </span>
          ) : null}
          {onRefreshBilling ? (
            <Button
              size="sm"
              variant="outline"
              className="h-9 text-xs"
              disabled={refreshing}
              onClick={onRefreshBilling}
            >
              <RefreshCw className={`mr-1.5 size-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh Billing
            </Button>
          ) : null}
          {adAccounts.length > 0 ? (
            <div className="w-full sm:w-64">
              <Select value={selectedAdId} onValueChange={setSelectedAdId}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder="Filter by Ad Account" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">
                    All Ad Accounts ({adAccounts.length})
                  </SelectItem>
                  {adAccounts.map((ad) => (
                    <SelectItem key={ad.adAccountId} value={ad.adAccountId}>
                      {ad.adAccountName || ad.actId}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}
        </div>
      </div>

      {diagnostics?.errorCode ? (
        <Card className="border-amber-200 bg-amber-50/60 shadow-2xs">
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5 text-xs text-amber-900">
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-600" />
              <div>
                <p className="font-semibold">
                  {diagnostics.errorCode.replace(/_/g, ' ')}
                  {Array.isArray(diagnostics.missingPermissions) &&
                  diagnostics.missingPermissions.length > 0
                    ? ` — Missing: ${diagnostics.missingPermissions.join(', ')}`
                    : ''}
                </p>
                <p className="mt-0.5 text-amber-800">{diagnostics.message}</p>
              </div>
            </div>
            {onReauthorize &&
            (diagnostics.errorCode === 'MISSING_PERMISSION' ||
              diagnostics.errorCode === 'TOKEN_EXPIRED' ||
              diagnostics.errorCode === 'BILLING_ACCESS_DENIED') ? (
              <Button
                size="sm"
                onClick={onReauthorize}
                className="h-8 shrink-0 bg-amber-600 text-xs text-white hover:bg-amber-700"
              >
                Reauthorize Meta OAuth
              </Button>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      {visibleAccounts.length === 0 ? (
        <Card className="border-slate-200 shadow-2xs">
          <CardContent className="p-8 text-center">
            <Megaphone className="mx-auto size-8 text-slate-400" />
            <h3 className="mt-2 text-sm font-semibold text-slate-800">
              No Meta Ad Accounts Found
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Connect a Meta Business Portfolio with <code className="font-mono">ads_read</code> permission and sync to view Ad Accounts.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {visibleAccounts.map((ad) => {
            const isPrepaid = ad.isPrepayAccount === true;
            return (
              <Card key={ad.id} className="border-slate-200 shadow-2xs">
                <CardHeader className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle className="text-sm font-bold text-slate-900">
                        {ad.adAccountName || ad.actId}
                      </CardTitle>
                      <span className="font-mono text-xs text-slate-500">
                        {ad.actId}
                      </span>
                      <Badge
                        variant="outline"
                        className={`text-[11px] font-semibold ${
                          isPrepaid
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border-sky-200 bg-sky-50 text-sky-700'
                        }`}
                      >
                        {ad.billingType}
                      </Badge>
                      <ConnectionStatusBadge status={ad.authorizationStatus} />
                      <StaleDataBadge
                        isStale={ad.isStale}
                        lastSyncedAt={ad.lastSyncedAt}
                      />
                    </div>
                    <p className="text-xs text-slate-500">
                      Business ID: {ad.businessId} • Currency: {ad.currency || 'N/A'} • Timezone:{' '}
                      {ad.timezoneName || 'N/A'}
                      {ad.fundingSourceDisplay
                        ? ` • Funding: ${ad.fundingSourceDisplay}`
                        : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs"
                      onClick={() =>
                        onRecordManualPayment({
                          metaBusinessId: ad.businessId,
                          accountType: 'AD_ACCOUNT',
                          targetAccountId: ad.adAccountId,
                          targetAccountName: ad.adAccountName,
                          currency: ad.currency || 'INR',
                          paymentPurpose: isPrepaid
                            ? 'ADS_PREPAID_FUNDS'
                            : 'ADS_OUTSTANDING_PAYMENT',
                        })
                      }
                    >
                      <PlusCircle className="mr-1.5 size-3.5" />
                      Record Payment
                    </Button>

                    <Button
                      size="sm"
                      className={`h-8 text-xs text-white ${
                        isPrepaid
                          ? 'bg-[#20C466] hover:bg-[#1bb05a]'
                          : 'bg-slate-800 hover:bg-slate-900'
                      }`}
                      onClick={() =>
                        onOpenOfficialBilling({
                          metaBusinessId: ad.businessId,
                          accountType: 'AD_ACCOUNT',
                          targetAccountId: ad.adAccountId,
                          targetAccountName: ad.adAccountName,
                          currency: ad.currency || 'INR',
                          paymentPurpose: isPrepaid
                            ? 'ADS_PREPAID_FUNDS'
                            : 'ADS_OUTSTANDING_PAYMENT',
                          officialUrl: ad.officialBillingUrl,
                        })
                      }
                    >
                      {isPrepaid ? (
                        <Wallet className="mr-1.5 size-3.5" />
                      ) : (
                        <ExternalLink className="mr-1.5 size-3.5" />
                      )}
                      {ad.officialActionLabel ||
                        (isPrepaid
                          ? 'Add Funds in Meta'
                          : 'Manage Payment Settings in Meta')}
                    </Button>
                  </div>
                </CardHeader>

                <CardContent className="p-4 space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-6 text-xs">
                    <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                      <p className="text-slate-500">
                        {isPrepaid ? 'Available Balance' : 'Billing Mode'}
                      </p>
                      <p className="mt-1 font-bold text-slate-900">
                        {isPrepaid
                          ? formatMoney(ad.availableFunds, ad.currency)
                          : ad.billingType}
                      </p>
                    </div>

                    <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                      <p className="text-slate-500">Amount Spent</p>
                      <p className="mt-1 font-semibold text-slate-800">
                        {formatMoney(ad.amountSpent, ad.currency)}
                      </p>
                    </div>

                    <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                      <p className="text-slate-500">Outstanding Amount</p>
                      <p className="mt-1 font-bold text-slate-900">
                        {formatMoney(ad.outstandingAmount, ad.currency)}
                      </p>
                    </div>

                    <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                      <p className="text-slate-500">Spending Limit</p>
                      <p className="mt-1 font-semibold text-slate-800">
                        {ad.spendCap && ad.spendCap > 0
                          ? formatMoney(ad.spendCap, ad.currency)
                          : 'No cap set'}
                      </p>
                    </div>

                    <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                      <p className="text-slate-500">Payment Status</p>
                      <p className="mt-1 font-semibold text-slate-900">
                        {ad.accountStatusLabel || 'Unknown'}
                      </p>
                    </div>

                    <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                      <p className="text-slate-500">Next / Last Payment</p>
                      <p className="mt-1 font-semibold text-slate-800">
                        {activeAccountForTx?.adAccountId === ad.adAccountId && txResult?.lastPaymentDate
                          ? formatSyncTime(txResult.lastPaymentDate)
                          : ad.nextBillingDate
                            ? formatSyncTime(ad.nextBillingDate)
                            : 'Not exposed by Meta'}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}

          {activeAccountForTx ? (
            <Card className="border-slate-200 shadow-2xs">
              <CardHeader className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="text-sm font-bold text-slate-900">
                    Meta Billing Transactions — {activeAccountForTx.adAccountName || activeAccountForTx.actId}
                  </CardTitle>
                  <p className="text-xs text-slate-500">
                    Live transactions fetched from Meta Marketing API. Never fabricated if Meta restricts access.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="date"
                    value={txSince}
                    onChange={(e) => setTxSince(e.target.value)}
                    className="h-8 rounded-md border border-slate-200 px-2 text-xs text-slate-700"
                    aria-label="From date"
                  />
                  <input
                    type="date"
                    value={txUntil}
                    onChange={(e) => setTxUntil(e.target.value)}
                    className="h-8 rounded-md border border-slate-200 px-2 text-xs text-slate-700"
                    aria-label="To date"
                  />
                  <Select value={txStatus} onValueChange={setTxStatus}>
                    <SelectTrigger className="h-8 w-36 text-xs">
                      <SelectValue placeholder="Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">All Statuses</SelectItem>
                      <SelectItem value="COMPLETED">Completed</SelectItem>
                      <SelectItem value="PENDING">Pending</SelectItem>
                      <SelectItem value="FAILED">Failed</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs"
                    disabled={txLoading}
                    onClick={fetchTransactions}
                  >
                    <RefreshCw className={`mr-1.5 size-3.5 ${txLoading ? 'animate-spin' : ''}`} />
                    Refresh
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                {txLoading ? (
                  <div className="p-6 space-y-2">
                    <div className="h-4 w-1/3 animate-pulse rounded bg-slate-100" />
                    <div className="h-8 w-full animate-pulse rounded bg-slate-100" />
                    <div className="h-8 w-full animate-pulse rounded bg-slate-100" />
                  </div>
                ) : txResult?.unavailableReason ? (
                  <div className="flex items-start gap-2.5 p-6 text-xs text-amber-800 bg-amber-50/50">
                    <AlertCircle className="size-4 shrink-0 mt-0.5 text-amber-600" />
                    <div>
                      <p className="font-semibold">Meta transaction history unavailable</p>
                      <p className="mt-0.5 text-amber-700">{txResult.unavailableReason}</p>
                    </div>
                  </div>
                ) : (txResult?.transactions || []).length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500">
                    No Meta billing transactions found for the selected period.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-600 border-b border-slate-100">
                        <tr>
                          <th className="px-4 py-3 font-semibold">Transaction ID</th>
                          <th className="px-4 py-3 font-semibold">Date</th>
                          <th className="px-4 py-3 font-semibold">Amount</th>
                          <th className="px-4 py-3 font-semibold">Payment Method</th>
                          <th className="px-4 py-3 font-semibold">Status</th>
                          <th className="px-4 py-3 font-semibold">Meta Ref</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(txResult?.transactions || []).map((tx) => (
                          <tr key={tx.id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3 font-mono text-[11px] text-slate-800">{tx.id}</td>
                            <td className="px-4 py-3 text-slate-600">
                              {tx.time ? formatSyncTime(tx.time) : '—'}
                            </td>
                            <td className="px-4 py-3 font-semibold text-slate-900">
                              {formatMoney(tx.amount, tx.currency || activeAccountForTx.currency)}
                            </td>
                            <td className="px-4 py-3 text-slate-600">{tx.paymentOption || '—'}</td>
                            <td className="px-4 py-3">
                              <Badge variant="outline" className="text-[11px]">
                                {tx.status}
                              </Badge>
                            </td>
                            <td className="px-4 py-3 font-mono text-[11px] text-slate-500">
                              {tx.metaReferenceId || '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          ) : adAccounts.length > 1 ? (
            <p className="text-xs text-slate-500">
              Select an individual Ad Account from the filter above to inspect its live Meta billing transactions.
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}
