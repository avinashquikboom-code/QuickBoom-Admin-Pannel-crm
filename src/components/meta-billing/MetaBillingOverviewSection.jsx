'use client';

import * as React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Building2,
  ExternalLink,
  Link2,
  Megaphone,
  MessageSquare,
  RefreshCw,
  ShieldAlert,
  Unplug,
} from 'lucide-react';
import {
  ConnectionStatusBadge,
  StaleDataBadge,
} from './MetaBillingHelpers';

export function MetaBillingOverviewSection({
  overview,
  connecting,
  syncingId,
  onConnectOAuth,
  onSyncConnection,
  onDisconnectConnection,
  onOpenSection,
}) {
  const summary = overview?.summary || {};
  const connections = overview?.connections || [];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-slate-200 shadow-2xs">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Connected Portfolios</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {summary.connectedBusinesses ?? 0}
                <span className="text-xs font-normal text-slate-400">
                  {' '}
                  / {summary.totalBusinesses ?? 0}
                </span>
              </p>
            </div>
            <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-700">
              <Building2 className="size-5" />
            </div>
          </CardContent>
        </Card>

        <Card
          className="border-slate-200 shadow-2xs cursor-pointer hover:border-emerald-300 transition-colors"
          onClick={() => onOpenSection?.('whatsapp')}
        >
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">WhatsApp Accounts (WABA)</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {summary.wabaCount ?? 0}
              </p>
            </div>
            <div className="rounded-xl bg-green-50 p-2.5 text-green-700">
              <MessageSquare className="size-5" />
            </div>
          </CardContent>
        </Card>

        <Card
          className="border-slate-200 shadow-2xs cursor-pointer hover:border-sky-300 transition-colors"
          onClick={() => onOpenSection?.('ads')}
        >
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Meta Ad Accounts</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {summary.adAccountCount ?? 0}
              </p>
            </div>
            <div className="rounded-xl bg-sky-50 p-2.5 text-sky-700">
              <Megaphone className="size-5" />
            </div>
          </CardContent>
        </Card>

        <Card
          className="border-slate-200 shadow-2xs cursor-pointer hover:border-amber-300 transition-colors"
          onClick={() => onOpenSection?.('payments')}
        >
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Pending Verifications</p>
              <p className="mt-1 text-2xl font-bold text-amber-700">
                {summary.pendingVerificationCount ?? 0}
              </p>
            </div>
            <div className="rounded-xl bg-amber-50 p-2.5 text-amber-700">
              <ShieldAlert className="size-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="border-slate-200 shadow-2xs">
        <CardHeader className="flex flex-row items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <CardTitle className="text-base font-bold text-slate-900">
              Connected Meta Business Portfolios
            </CardTitle>
            <p className="mt-0.5 text-xs text-slate-500">
              OAuth access tokens are encrypted on the backend and never exposed to the browser.
            </p>
          </div>
          <Button
            size="sm"
            onClick={onConnectOAuth}
            disabled={connecting}
            className="bg-[#20C466] hover:bg-[#1bb05a] text-white"
          >
            <Link2 className="mr-1.5 size-4" />
            {connecting ? 'Redirecting...' : 'Connect Meta Business'}
          </Button>
        </CardHeader>
        <CardContent className="p-4">
          {connections.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-8 text-center">
              <Building2 className="mx-auto size-8 text-slate-400" />
              <h3 className="mt-2 text-sm font-semibold text-slate-800">
                No Meta Business Portfolio Connected
              </h3>
              <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">
                Connect your Meta Business Portfolio via official OAuth to discover authorized WhatsApp Business Accounts (WABAs) and Ad Accounts.
              </p>
              <Button
                size="sm"
                onClick={onConnectOAuth}
                disabled={connecting}
                className="mt-4 bg-[#20C466] hover:bg-[#1bb05a] text-white"
              >
                Connect Meta Business
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {connections.map((conn) => (
                <div
                  key={conn.id}
                  className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">
                        {conn.businessName || `Business ${conn.businessId}`}
                      </span>
                      <span className="font-mono text-xs text-slate-500">
                        ID: {conn.businessId}
                      </span>
                      <ConnectionStatusBadge status={conn.status} />
                      <StaleDataBadge
                        isStale={conn.isStale}
                        lastSyncedAt={conn.lastSyncedAt}
                      />
                    </div>
                    <p className="text-xs text-slate-500">
                      Connected as {conn.metaUserName || 'Meta User'} • Granted Scopes:{' '}
                      {Array.isArray(conn.grantedScopes) && conn.grantedScopes.length > 0
                        ? conn.grantedScopes.join(', ')
                        : 'None'}
                    </p>
                    {Array.isArray(conn.missingScopes) && conn.missingScopes.length > 0 ? (
                      <p className="text-xs font-medium text-orange-700">
                        Missing required permissions: {conn.missingScopes.join(', ')}
                      </p>
                    ) : null}
                    {conn.lastError ? (
                      <p className="text-xs font-medium text-rose-600">{conn.lastError}</p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {conn.officialBillingUrl ? (
                      <a
                        href={conn.officialBillingUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Button size="sm" variant="outline" className="h-8 text-xs">
                          <ExternalLink className="mr-1.5 size-3.5" />
                          Meta Billing Hub
                        </Button>
                      </a>
                    ) : null}
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs"
                      disabled={syncingId === conn.id || conn.status === 'DISCONNECTED'}
                      onClick={() => onSyncConnection(conn.id)}
                    >
                      <RefreshCw
                        className={`mr-1.5 size-3.5 ${syncingId === conn.id ? 'animate-spin' : ''}`}
                      />
                      Sync
                    </Button>
                    {conn.status !== 'DISCONNECTED' ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-8 text-xs text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                        onClick={() => onDisconnectConnection(conn.id)}
                      >
                        <Unplug className="mr-1.5 size-3.5" />
                        Disconnect
                      </Button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
