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
  ExternalLink,
  Megaphone,
  PlusCircle,
  Wallet,
} from 'lucide-react';
import {
  ConnectionStatusBadge,
  formatMoney,
  StaleDataBadge,
} from './MetaBillingHelpers';

export function AdsBillingSection({
  data,
  onOpenOfficialBilling,
  onRecordManualPayment,
}) {
  const adAccounts = data?.adAccounts || [];
  const [selectedAdId, setSelectedAdId] = React.useState('ALL');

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

                <CardContent className="p-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-4 text-xs">
                    <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                      <p className="text-slate-500">
                        {isPrepaid ? 'Available Funds' : 'Billing Mode'}
                      </p>
                      <p className="mt-1 font-bold text-slate-900">
                        {isPrepaid
                          ? formatMoney(ad.availableFunds, ad.currency)
                          : ad.billingType}
                      </p>
                    </div>

                    <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                      <p className="text-slate-500">Outstanding Amount</p>
                      <p className="mt-1 font-bold text-slate-900">
                        {formatMoney(ad.outstandingAmount ?? 0, ad.currency)}
                      </p>
                    </div>

                    <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                      <p className="text-slate-500">Amount Spent</p>
                      <p className="mt-1 font-semibold text-slate-800">
                        {formatMoney(ad.amountSpent, ad.currency)}
                      </p>
                    </div>

                    <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                      <p className="text-slate-500">Spend Cap</p>
                      <p className="mt-1 font-semibold text-slate-800">
                        {ad.spendCap && ad.spendCap > 0
                          ? formatMoney(ad.spendCap, ad.currency)
                          : 'No cap set'}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
