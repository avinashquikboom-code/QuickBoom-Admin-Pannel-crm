'use client';

import * as React from 'react';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  completeMetaBillingOAuth,
  disconnectMetaBusinessConnection,
  getMetaBillingOAuthUrl,
  loadAdsBilling,
  loadMetaBillingOverview,
  loadMetaManualPayments,
  loadWhatsAppBilling,
  syncAllMetaBillingConnections,
  syncMetaBusinessConnection,
} from '@/modules/meta-billing/meta-billing-api';
import { suiteError } from '@/modules/suite/suite-api';
import { toast } from '@/hooks/use-toast';
import { MetaBillingOverviewSection } from '@/components/meta-billing/MetaBillingOverviewSection';
import { WhatsAppBillingSection } from '@/components/meta-billing/WhatsAppBillingSection';
import { AdsBillingSection } from '@/components/meta-billing/AdsBillingSection';
import { ManualPaymentHistorySection } from '@/components/meta-billing/ManualPaymentHistorySection';
import { ManualPaymentDrawer } from '@/components/meta-billing/ManualPaymentDrawer';
import {
  AlertCircle,
  Lock,
  RefreshCw,
} from 'lucide-react';

export default function MetaBillingPaymentsPage() {
  const [activeTab, setActiveTab] = React.useState('overview');
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [connecting, setConnecting] = React.useState(false);
  const callbackHandledRef = React.useRef(false);
  const redirectTimeoutRef = React.useRef(null);
  const [syncingId, setSyncingId] = React.useState(null);
  const [permissionDenied, setPermissionDenied] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState('');

  const [overview, setOverview] = React.useState(null);
  const [whatsappData, setWhatsappData] = React.useState(null);
  const [adsData, setAdsData] = React.useState(null);
  const [payments, setPayments] = React.useState([]);

  const [drawerState, setDrawerState] = React.useState({
    open: false,
    mode: 'create',
    initialAccount: null,
    record: null,
  });

  const loadAll = React.useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setErrorMessage('');
    setPermissionDenied(false);

    try {
      const [ov, wa, ads, pay] = await Promise.all([
        loadMetaBillingOverview(),
        loadWhatsAppBilling(),
        loadAdsBilling(),
        loadMetaManualPayments(),
      ]);
      setOverview(ov);
      setWhatsappData(wa);
      setAdsData(ads);
      setPayments(Array.isArray(pay) ? pay : []);
      if (ov?.bootstrapError) {
        setErrorMessage(`Meta sync notice: ${ov.bootstrapError}`);
      }
    } catch (err) {
      if (err?.response?.status === 403) {
        setPermissionDenied(true);
      } else {
        setErrorMessage(suiteError(err));
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  React.useEffect(() => {
    const resetConnecting = () => {
      setConnecting(false);
      if (redirectTimeoutRef.current) {
        clearTimeout(redirectTimeoutRef.current);
        redirectTimeoutRef.current = null;
      }
    };
    window.addEventListener('pageshow', resetConnecting);
    return () => {
      window.removeEventListener('pageshow', resetConnecting);
      if (redirectTimeoutRef.current) {
        clearTimeout(redirectTimeoutRef.current);
      }
    };
  }, []);

  React.useEffect(() => {
    if (callbackHandledRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const state = params.get('state');
    const oauthError =
      params.get('error_description') ||
      params.get('error_reason') ||
      params.get('error');

    if (oauthError) {
      callbackHandledRef.current = true;
      setConnecting(false);
      setErrorMessage(`Meta OAuth failed: ${oauthError}`);
      toast({
        title: 'Meta OAuth failed',
        description: oauthError,
        variant: 'destructive',
      });
      window.history.replaceState({}, '', window.location.pathname);
      loadAll(false);
      return;
    }

    if (code && state) {
      callbackHandledRef.current = true;
      setConnecting(false);
      const redirectUri = `${window.location.origin}${window.location.pathname}`;
      completeMetaBillingOAuth({ code, state, redirectUri })
        .then((res) => {
          toast({
            title: res?.missingScopes?.length > 0 ? 'Connected with missing permissions' : 'Meta Business connected',
            description:
              res?.missingScopes?.length > 0
                ? `Missing required permissions: ${res.missingScopes.join(', ')}. Use Reauthorize to grant them.`
                : 'Authorized Business Portfolio, WABAs, and Ad Accounts synced.',
            variant: res?.missingScopes?.length > 0 ? 'destructive' : undefined,
          });
        })
        .catch((err) => {
          const msg = suiteError(err);
          setErrorMessage(`Meta OAuth failed: ${msg}`);
          toast({
            title: 'Meta OAuth failed',
            description: msg,
            variant: 'destructive',
          });
        })
        .finally(() => {
          setConnecting(false);
          window.history.replaceState({}, '', window.location.pathname);
          loadAll(false);
        });
      return;
    }

    loadAll(false);
  }, [loadAll]);

  async function handleConnectOAuth(options = {}) {
    if (connecting) return;
    setConnecting(true);
    setErrorMessage('');
    try {
      const redirectUri = `${window.location.origin}${window.location.pathname}`;
      const res = await getMetaBillingOAuthUrl(redirectUri, options);
      if (res?.url) {
        redirectTimeoutRef.current = setTimeout(() => {
          setConnecting(false);
        }, 12000);
        window.location.href = res.url;
      } else {
        throw new Error('OAuth URL was not returned by the server.');
      }
    } catch (err) {
      toast({
        title: 'Cannot start Meta OAuth',
        description: suiteError(err),
        variant: 'destructive',
      });
      setConnecting(false);
    }
  }

  async function handleRefreshSync() {
    setRefreshing(true);
    setErrorMessage('');
    try {
      const syncRes = await syncAllMetaBillingConnections();
      if (syncRes?.status === 'SYNC_COMPLETED') {
        toast({
          title: 'Sync completed',
          description: `Synchronized ${syncRes.syncedCount} Meta Business connection(s).`,
        });
      } else if (syncRes?.status === 'PARTIAL_FAILURE') {
        const firstErr = syncRes?.errors?.[0]?.message || 'Some accounts failed to sync.';
        setErrorMessage(`Partial sync failure: ${firstErr}`);
        toast({
          title: 'Partial synchronization failure',
          description: firstErr,
          variant: 'destructive',
        });
      } else if (syncRes?.status === 'FAILED') {
        const firstErr = syncRes?.errors?.[0]?.message || 'Meta synchronization failed.';
        setErrorMessage(firstErr);
        toast({
          title: 'Synchronization failed',
          description: firstErr,
          variant: 'destructive',
        });
      }
      await loadAll(true);
    } catch (err) {
      const msg = suiteError(err);
      setErrorMessage(msg);
      toast({
        title: 'Refresh failed',
        description: msg,
        variant: 'destructive',
      });
      setRefreshing(false);
    }
  }

  async function handleSyncConnection(connectionId) {
    setSyncingId(connectionId);
    try {
      await syncMetaBusinessConnection(connectionId);
      toast({
        title: 'Meta account synchronized',
        description: 'WABAs, phone numbers, and Ad Accounts updated.',
      });
      await loadAll(true);
    } catch (err) {
      toast({
        title: 'Synchronization failed',
        description: suiteError(err),
        variant: 'destructive',
      });
      await loadAll(true);
    } finally {
      setSyncingId(null);
    }
  }

  async function handleDisconnectConnection(connectionId) {
    try {
      await disconnectMetaBusinessConnection(connectionId);
      toast({
        title: 'Meta Business disconnected',
        description: 'Stored Meta access token cleared.',
      });
      await loadAll(true);
    } catch (err) {
      toast({
        title: 'Disconnect failed',
        description: suiteError(err),
        variant: 'destructive',
      });
    }
  }

  function handleOpenOfficialBilling({
    metaBusinessId,
    accountType,
    targetAccountId,
    targetAccountName,
    currency,
    paymentPurpose,
    officialUrl,
  }) {
    if (officialUrl) {
      window.open(officialUrl, '_blank', 'noopener,noreferrer');
    }
    toast({
      title: 'Opened official Meta Billing portal',
      description:
        'Complete payment directly in Meta. After returning, refresh sync or record your manual payment for verification.',
    });
    setDrawerState({
      open: true,
      mode: 'create',
      initialAccount: {
        metaBusinessId,
        accountType,
        targetAccountId,
        targetAccountName,
        currency,
        paymentPurpose,
      },
      record: null,
    });
  }

  if (permissionDenied) {
    return (
      <div className="w-full min-w-0 space-y-6 pb-12">
        <PageHeader
          title="Meta Billing & Payments"
          description="WhatsApp Business Platform and Facebook/Instagram Ads billing management."
        />
        <Card className="border-rose-200 bg-rose-50/40">
          <CardContent className="p-8 text-center">
            <Lock className="mx-auto size-8 text-rose-500" />
            <h3 className="mt-2 text-sm font-bold text-slate-900">
              Administrator Permission Required
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              Only authorized QB Suite Administrators can access Meta Billing &amp; Payments or verify manual payment records.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 space-y-6 overflow-x-hidden pb-12">
      <PageHeader
        title="Meta Billing & Payments"
        description="Connect Meta Business Portfolios, view WhatsApp & Ads billing, open official Meta payment portals, and verify manual payment records."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefreshSync}
            disabled={loading || refreshing}
            className="h-9 px-3 text-xs font-semibold border-slate-200 bg-white text-slate-700"
          >
            <RefreshCw
              className={`mr-1.5 size-3.5 ${loading || refreshing ? 'animate-spin' : ''}`}
            />
            Refresh
          </Button>
        }
      />

      {errorMessage ? (
        <Card className="border-rose-200 bg-rose-50/60">
          <CardContent className="p-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 text-xs text-rose-800">
              <AlertCircle className="size-4 shrink-0 text-rose-600" />
              <span>{errorMessage}</span>
            </div>
            <Button size="sm" variant="outline" onClick={() => loadAll(false)}>
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-xl border border-slate-200 bg-slate-100"
            />
          ))}
        </div>
      ) : (
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-5">
          <TabsList className="bg-slate-100 p-1">
            <TabsTrigger value="overview" className="text-xs">
              Overview
            </TabsTrigger>
            <TabsTrigger value="whatsapp" className="text-xs">
              A. WhatsApp Business Billing
            </TabsTrigger>
            <TabsTrigger value="ads" className="text-xs">
              B. Facebook &amp; Instagram Ads Billing
            </TabsTrigger>
            <TabsTrigger value="payments" className="text-xs">
              Payment History ({payments.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview">
            <MetaBillingOverviewSection
              overview={overview}
              connecting={connecting}
              syncingId={syncingId}
              onConnectOAuth={() => handleConnectOAuth({ reauthorize: false })}
              onReauthorizeConnection={(conn) =>
                handleConnectOAuth({ reauthorize: true, connectionId: conn.id })
              }
              onSyncConnection={handleSyncConnection}
              onDisconnectConnection={handleDisconnectConnection}
              onOpenSection={setActiveTab}
            />
          </TabsContent>

          <TabsContent value="whatsapp">
            <WhatsAppBillingSection
              data={whatsappData}
              onOpenOfficialBilling={handleOpenOfficialBilling}
              onRecordManualPayment={(initialAccount) =>
                setDrawerState({
                  open: true,
                  mode: 'create',
                  initialAccount,
                  record: null,
                })
              }
            />
          </TabsContent>

          <TabsContent value="ads">
            <AdsBillingSection
              data={adsData}
              refreshing={refreshing}
              onRefreshBilling={handleRefreshSync}
              onReauthorize={() => handleConnectOAuth({ reauthorize: true })}
              onOpenOfficialBilling={handleOpenOfficialBilling}
              onRecordManualPayment={(initialAccount) =>
                setDrawerState({
                  open: true,
                  mode: 'create',
                  initialAccount,
                  record: null,
                })
              }
            />
          </TabsContent>

          <TabsContent value="payments">
            <ManualPaymentHistorySection
              payments={payments}
              onCreateNew={() =>
                setDrawerState({
                  open: true,
                  mode: 'create',
                  initialAccount: null,
                  record: null,
                })
              }
              onViewRecord={(record) =>
                setDrawerState({
                  open: true,
                  mode: 'view',
                  initialAccount: null,
                  record,
                })
              }
              onVerifyRecord={(record) =>
                setDrawerState({
                  open: true,
                  mode: 'verify',
                  initialAccount: null,
                  record,
                })
              }
            />
          </TabsContent>
        </Tabs>
      )}

      <ManualPaymentDrawer
        open={drawerState.open}
        onOpenChange={(open) => setDrawerState((prev) => ({ ...prev, open }))}
        mode={drawerState.mode}
        initialAccount={drawerState.initialAccount}
        record={drawerState.record}
        onSuccess={() => loadAll(true)}
      />
    </div>
  );
}
