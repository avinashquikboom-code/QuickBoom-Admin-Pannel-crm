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
  Info,
  MessageSquare,
  Phone,
  PlusCircle,
} from 'lucide-react';
import {
  ConnectionStatusBadge,
  PaymentStatusBadge,
  StaleDataBadge,
} from './MetaBillingHelpers';

export function WhatsAppBillingSection({
  data,
  onOpenOfficialBilling,
  onRecordManualPayment,
}) {
  const wabas = data?.wabaAccounts || [];
  const [selectedWabaId, setSelectedWabaId] = React.useState('ALL');

  const visibleWabas =
    selectedWabaId === 'ALL'
      ? wabas
      : wabas.filter((w) => w.wabaId === selectedWabaId);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            A. WhatsApp Business Billing
          </h2>
          <p className="text-xs text-slate-500">
            Authorized WABAs, connected phone numbers, billing arrangement, and official Meta Business billing links.
          </p>
        </div>

        {wabas.length > 0 ? (
          <div className="w-full sm:w-64">
            <Select value={selectedWabaId} onValueChange={setSelectedWabaId}>
              <SelectTrigger className="h-9 text-xs">
                <SelectValue placeholder="Filter by WABA" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All WABAs ({wabas.length})</SelectItem>
                {wabas.map((w) => (
                  <SelectItem key={w.wabaId} value={w.wabaId}>
                    {w.wabaName || w.wabaId}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50/70 p-3 text-xs text-sky-900">
        <Info className="mt-0.5 size-4 shrink-0 text-sky-600" />
        <p>
          Meta does not expose a public Cloud API endpoint for WABA prepaid balances, balance recharge, or downloadable invoices. Use <strong>Open WhatsApp Billing &amp; Payments</strong> to pay in Meta Business Suite, then log a manual verification record in QB Suite.
        </p>
      </div>

      {visibleWabas.length === 0 ? (
        <Card className="border-slate-200 shadow-2xs">
          <CardContent className="p-8 text-center">
            <MessageSquare className="mx-auto size-8 text-slate-400" />
            <h3 className="mt-2 text-sm font-semibold text-slate-800">
              No WhatsApp Business Accounts Found
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Connect a Meta Business Portfolio with <code className="font-mono">whatsapp_business_management</code> permission and sync to view WABAs.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {visibleWabas.map((waba) => {
            const phones = Array.isArray(waba.phoneNumbers) ? waba.phoneNumbers : [];
            return (
              <Card key={waba.id} className="border-slate-200 shadow-2xs">
                <CardHeader className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle className="text-sm font-bold text-slate-900">
                        {waba.wabaName || `WABA ${waba.wabaId}`}
                      </CardTitle>
                      <span className="font-mono text-xs text-slate-500">
                        ID: {waba.wabaId}
                      </span>
                      <ConnectionStatusBadge status={waba.authorizationStatus} />
                      <StaleDataBadge
                        isStale={waba.isStale}
                        lastSyncedAt={waba.lastSyncedAt}
                      />
                    </div>
                    <p className="text-xs text-slate-500">
                      Business ID: {waba.businessId} • Currency: {waba.currency || 'N/A'} • Arrangement:{' '}
                      <span className="font-medium text-slate-700">
                        {waba.billingArrangement || 'DIRECT_META_BILLING'}
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs"
                      onClick={() =>
                        onRecordManualPayment({
                          metaBusinessId: waba.businessId,
                          accountType: 'WABA',
                          targetAccountId: waba.wabaId,
                          targetAccountName: waba.wabaName,
                          currency: waba.currency || 'INR',
                          paymentPurpose: 'WHATSAPP_BILLING',
                        })
                      }
                    >
                      <PlusCircle className="mr-1.5 size-3.5" />
                      Record Payment
                    </Button>
                    <Button
                      size="sm"
                      className="h-8 text-xs bg-[#20C466] hover:bg-[#1bb05a] text-white"
                      onClick={() =>
                        onOpenOfficialBilling({
                          metaBusinessId: waba.businessId,
                          accountType: 'WABA',
                          targetAccountId: waba.wabaId,
                          targetAccountName: waba.wabaName,
                          currency: waba.currency || 'INR',
                          paymentPurpose: 'WHATSAPP_BILLING',
                          officialUrl: waba.officialBillingUrl,
                        })
                      }
                    >
                      <ExternalLink className="mr-1.5 size-3.5" />
                      Open WhatsApp Billing &amp; Payments
                    </Button>
                  </div>
                </CardHeader>

                <CardContent className="p-4 space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
                    <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                      <p className="text-slate-500">Available Balance / Credit</p>
                      <p className="mt-1 font-semibold text-slate-800">
                        Managed in Meta Business Suite
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                      <p className="text-slate-500">Account Review Status</p>
                      <p className="mt-1 font-semibold text-slate-800">
                        {waba.accountReviewStatus || 'Not returned'}
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                      <p className="text-slate-500">Last QB Suite Payment Record</p>
                      <div className="mt-1">
                        {waba.lastManualPaymentStatus ? (
                          <PaymentStatusBadge status={waba.lastManualPaymentStatus} />
                        ) : (
                          <span className="font-medium text-slate-600">No records yet</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div>
                    <h4 className="mb-2 text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                      <Phone className="size-3.5 text-slate-400" />
                      Connected Phone Numbers ({phones.length})
                    </h4>
                    {phones.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        No phone numbers returned for this WABA.
                      </p>
                    ) : (
                      <div className="overflow-x-auto rounded-lg border border-slate-200">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-50 text-slate-600">
                            <tr>
                              <th className="px-3 py-2 font-semibold">Phone Number</th>
                              <th className="px-3 py-2 font-semibold">Phone ID</th>
                              <th className="px-3 py-2 font-semibold">Verified Name</th>
                              <th className="px-3 py-2 font-semibold">Quality</th>
                              <th className="px-3 py-2 font-semibold">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {phones.map((p) => (
                              <tr key={p.id}>
                                <td className="px-3 py-2 font-medium text-slate-900">
                                  {p.displayPhoneNumber || '-'}
                                </td>
                                <td className="px-3 py-2 font-mono text-slate-500">{p.id}</td>
                                <td className="px-3 py-2 text-slate-700">
                                  {p.verifiedName || '-'}
                                </td>
                                <td className="px-3 py-2">
                                  <Badge variant="outline" className="text-[11px]">
                                    {p.qualityRating || 'UNKNOWN'}
                                  </Badge>
                                </td>
                                <td className="px-3 py-2 text-slate-700">
                                  {p.status || 'UNKNOWN'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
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
