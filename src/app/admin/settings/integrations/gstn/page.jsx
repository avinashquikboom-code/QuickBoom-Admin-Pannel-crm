'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  FileCheck2,
  Loader2,
  Power,
  RefreshCw,
  Save,
  ShieldCheck,
  TestTube2,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { PageHeader } from '@/components/layout/PageHeader';
import { toast } from '@/hooks/use-toast';
import { crmError } from '@/modules/crm/crm-api';
import {
  connectGstnIntegration,
  disconnectGstnIntegration,
  fetchGstnCapabilities,
  fetchGstnConfig,
  fetchGstnLogs,
  saveGstnConfig,
  testGstnConnection,
} from '@/modules/pos/pos-api';

export default function GstnIntegrationPage() {
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [testing, setTesting] = React.useState(false);
  const [toggling, setToggling] = React.useState(false);
  const [showLogs, setShowLogs] = React.useState(false);
  const [logs, setLogs] = React.useState([]);
  const [capabilities, setCapabilities] = React.useState(null);

  const [config, setConfig] = React.useState({
    providerCode: 'CLEARTAX_GSP',
    environment: 'SANDBOX',
    isEnabled: false,
    status: 'DISCONNECTED',
    businessGstin: '',
    sandboxBaseUrl: 'https://api-sandbox.clear.in',
    productionBaseUrl: 'https://api.clear.in',
    sandbox: { clientId: '', clientSecret: '', username: '', password: '' },
    production: { clientId: '', clientSecret: '', username: '', password: '' },
    providers: [],
  });

  const loadAll = React.useCallback(async () => {
    setLoading(true);
    try {
      const [cfg, caps] = await Promise.all([
        fetchGstnConfig(),
        fetchGstnCapabilities().catch(() => null),
      ]);
      if (cfg) {
        setConfig((prev) => ({ ...prev, ...cfg }));
      }
      if (caps) setCapabilities(caps);
    } catch (err) {
      toast.error(crmError(err) || 'Failed to load GSTN integration settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadAll();
  }, [loadAll]);

  const loadLogs = async () => {
    try {
      const rows = await fetchGstnLogs();
      setLogs(Array.isArray(rows) ? rows : []);
      setShowLogs(true);
    } catch (err) {
      toast.error(crmError(err) || 'Failed to load GSTN integration logs.');
    }
  };

  const envKey = config.environment === 'PRODUCTION' ? 'production' : 'sandbox';
  const activeCreds = config[envKey] || {};
  const activeProviderMeta =
    (config.providers || []).find((p) => p.code === config.providerCode) || null;

  const updateCredField = (field, val) => {
    setConfig((prev) => ({
      ...prev,
      [envKey]: {
        ...(prev[envKey] || {}),
        [field]: val,
      },
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const updated = await saveGstnConfig({
        providerCode: config.providerCode,
        environment: config.environment,
        businessGstin: config.businessGstin,
        sandboxBaseUrl: config.sandboxBaseUrl,
        productionBaseUrl: config.productionBaseUrl,
        sandbox: config.sandbox,
        production: config.production,
      });
      if (updated) setConfig((prev) => ({ ...prev, ...updated }));
      toast.success('GSTN configuration saved securely.');
    } catch (err) {
      toast.error(crmError(err) || 'Failed to save GSTN configuration.');
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    try {
      const res = await testGstnConnection({
        providerCode: config.providerCode,
        environment: config.environment,
        baseUrl:
          config.environment === 'PRODUCTION'
            ? config.productionBaseUrl
            : config.sandboxBaseUrl,
        clientId: activeCreds.clientId,
        clientSecret: activeCreds.clientSecret,
        username: activeCreds.username,
        password: activeCreds.password,
        businessGstin: config.businessGstin,
      });
      if (res?.reachable) {
        toast.success(res.message || 'GSP connection verified.');
      } else {
        toast.error(res?.message || 'GSP connection test failed.');
      }
    } catch (err) {
      toast.error(crmError(err) || 'GSP connection test failed.');
    } finally {
      setTesting(false);
    }
  };

  const handleToggleConnect = async () => {
    setToggling(true);
    try {
      const res = config.isEnabled
        ? await disconnectGstnIntegration()
        : await connectGstnIntegration();
      if (res) setConfig((prev) => ({ ...prev, ...res }));
      toast.success(
        res?.isEnabled ? 'GSTN integration connected.' : 'GSTN integration disconnected.',
      );
    } catch (err) {
      toast.error(crmError(err) || 'Failed to update GSTN connection state.');
    } finally {
      setToggling(false);
    }
  };

  return (
    <div className="w-full min-w-0 space-y-6 pb-12">
      <PageHeader
        title="GSTN API Integration"
        description="GSTIN verification, GST taxpayer information and supported GST compliance services via authorized GSP."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/admin/settings/integrations">
              <Button variant="outline" size="sm" className="h-9 text-xs">
                <ArrowLeft className="mr-1.5 size-3.5" />
                Back to Integrations
              </Button>
            </Link>
            <Button
              variant="outline"
              size="sm"
              onClick={loadAll}
              disabled={loading}
              className="h-9 text-xs"
            >
              <RefreshCw className={`mr-1.5 size-3.5 ${loading ? 'animate-spin' : ''}`} />
              Sync / Refresh
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={loadLogs}
              className="h-9 text-xs"
            >
              <FileCheck2 className="mr-1.5 size-3.5" />
              View Integration Logs
            </Button>
          </div>
        }
      />

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-12 text-xs text-slate-500">
          <Loader2 className="mr-2 size-4 animate-spin text-[#107569]" />
          Loading GSTN integration settings...
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-[#107569]">
                  <ShieldCheck className="size-5" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Authorized GSP Configuration
                  </h2>
                  <p className="text-xs text-slate-500">
                    Secrets are encrypted at rest and never exposed in frontend responses.
                  </p>
                </div>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
                  config.isEnabled
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-slate-200 bg-slate-100 text-slate-600'
                }`}
              >
                {config.isEnabled ? (
                  <CheckCircle2 className="size-3.5" />
                ) : (
                  <XCircle className="size-3.5" />
                )}
                {config.status}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Authorized GSP Provider
                </label>
                <select
                  value={config.providerCode}
                  onChange={(e) => {
                    const code = e.target.value;
                    const meta = (config.providers || []).find((p) => p.code === code);
                    setConfig((prev) => ({
                      ...prev,
                      providerCode: code,
                      ...(meta
                        ? {
                            sandboxBaseUrl: meta.sandboxBaseUrl,
                            productionBaseUrl: meta.productionBaseUrl,
                          }
                        : {}),
                    }));
                  }}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium"
                >
                  {(config.providers || []).map((p) => (
                    <option key={p.code} value={p.code}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Environment
                </label>
                <select
                  value={config.environment}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, environment: e.target.value }))
                  }
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium"
                >
                  <option value="SANDBOX">Sandbox (Testing)</option>
                  <option value="PRODUCTION">Production (Live)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Business GSTIN (QB Suite)
                </label>
                <Input
                  value={config.businessGstin}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      businessGstin: e.target.value.toUpperCase(),
                    }))
                  }
                  placeholder="24AABCU9603R1ZM"
                  maxLength={15}
                  className="h-9 text-xs font-mono uppercase"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Trusted API Base URL ({config.environment})
                </label>
                <Input
                  value={
                    config.environment === 'PRODUCTION'
                      ? config.productionBaseUrl
                      : config.sandboxBaseUrl
                  }
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      ...(config.environment === 'PRODUCTION'
                        ? { productionBaseUrl: e.target.value }
                        : { sandboxBaseUrl: e.target.value }),
                    }))
                  }
                  placeholder="https://api-sandbox.clear.in"
                  className="h-9 text-xs font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Client ID ({config.environment})
                </label>
                <Input
                  value={activeCreds.clientId || ''}
                  onChange={(e) => updateCredField('clientId', e.target.value)}
                  placeholder="GSP Client ID"
                  className="h-9 text-xs"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Client Secret ({config.environment})
                </label>
                <Input
                  type="password"
                  value={activeCreds.clientSecret || ''}
                  onChange={(e) => updateCredField('clientSecret', e.target.value)}
                  placeholder="Enter Client Secret (encrypted at rest)"
                  className="h-9 text-xs"
                />
              </div>

              {(activeProviderMeta?.requiresUsernamePassword ||
                activeCreds.username ||
                activeCreds.password) && (
                <>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      API Username (if required)
                    </label>
                    <Input
                      value={activeCreds.username || ''}
                      onChange={(e) => updateCredField('username', e.target.value)}
                      placeholder="GSP API Username"
                      className="h-9 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      API Password (if required)
                    </label>
                    <Input
                      type="password"
                      value={activeCreds.password || ''}
                      onChange={(e) => updateCredField('password', e.target.value)}
                      placeholder="GSP API Password"
                      className="h-9 text-xs"
                    />
                  </div>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-4">
              <Button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="h-9 bg-[#163A2E] text-xs font-semibold text-white hover:bg-[#1f4f3f]"
              >
                <Save className="mr-1.5 size-3.5" />
                {saving ? 'Saving...' : 'Save Configuration'}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={testing}
                onClick={handleTest}
                className="h-9 text-xs font-semibold"
              >
                <TestTube2 className="mr-1.5 size-3.5" />
                {testing ? 'Testing...' : 'Test Connection'}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={toggling}
                onClick={handleToggleConnect}
                className={`h-9 text-xs font-semibold ${
                  config.isEnabled
                    ? 'border-rose-200 text-rose-700 hover:bg-rose-50'
                    : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                }`}
              >
                <Power className="mr-1.5 size-3.5" />
                {config.isEnabled ? 'Disconnect' : 'Connect'}
              </Button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs space-y-4">
            <h3 className="text-sm font-bold text-slate-900">
              GST Compliance Extensions
            </h3>
            <p className="text-xs text-slate-500">
              Modular services supported by the configured GSP adapter. E-Invoicing &amp; E-Way Bill require legal eligibility and IRP activation.
            </p>
            <div className="space-y-2 text-xs">
              {[
                { key: 'gstinVerification', label: 'GSTIN Verification' },
                { key: 'taxpayerLookup', label: 'Taxpayer Lookup' },
                { key: 'eInvoice', label: 'E-Invoice Generation' },
                { key: 'irnRetrieval', label: 'IRN & Signed QR Retrieval' },
                { key: 'eWayBill', label: 'E-Way Bill Generation' },
                { key: 'gstReturns', label: 'GST Return Services' },
              ].map((svc) => {
                const cap = capabilities?.services?.[svc.key];
                const active = Boolean(cap?.enabled);
                return (
                  <div
                    key={svc.key}
                    className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2"
                  >
                    <span className="font-medium text-slate-800">{svc.label}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        active
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {active ? 'ACTIVE' : 'EXTENSION READY'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {showLogs && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              GSTN Integration &amp; Verification Logs
            </h3>
            <button
              type="button"
              onClick={() => setShowLogs(false)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Close
            </button>
          </div>
          {logs.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">No GSTN audit logs recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[10px] font-bold uppercase text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2">Timestamp</th>
                    <th className="px-3 py-2">Action</th>
                    <th className="px-3 py-2">Entity</th>
                    <th className="px-3 py-2">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {logs.map((log) => (
                    <tr key={log.id}>
                      <td className="px-3 py-2 text-slate-500 whitespace-nowrap">
                        {new Date(log.createdAt).toLocaleString('en-IN')}
                      </td>
                      <td className="px-3 py-2 font-semibold text-slate-900">
                        {log.action}
                      </td>
                      <td className="px-3 py-2 font-mono text-slate-700">
                        {log.entityId || '—'}
                      </td>
                      <td className="px-3 py-2 text-slate-600">
                        {typeof log.details === 'object'
                          ? JSON.stringify(log.details)
                          : String(log.details || '—')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
