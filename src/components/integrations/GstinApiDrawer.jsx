'use client';

import * as React from 'react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import {
  fetchGstinApiConfig,
  saveGstinApiConfig,
  testGstinApiConnection,
} from '@/modules/pos/pos-api';
import { suiteError } from '@/modules/suite/suite-api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const DEFAULT_BASE_URL = 'https://www.gstinapi.in';
const DEFAULT_TIMEOUT_MS = 15000;
const SANDBOX_TEST_GSTIN = '00AAAAA0000A1ZT';

function formatIndianDateTime(value) {
  if (!value) return 'No test performed yet';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return 'No test performed yet';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function GstinApiDrawer({ open, onClose, onSaved }) {
  const [loading, setLoading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [testing, setTesting] = React.useState(false);

  const [baseUrl, setBaseUrl] = React.useState(DEFAULT_BASE_URL);
  const [apiKey, setApiKey] = React.useState('');
  const [showKey, setShowKey] = React.useState(false);
  const [timeoutMs, setTimeoutMs] = React.useState(String(DEFAULT_TIMEOUT_MS));
  const [isEnabled, setIsEnabled] = React.useState(true);
  const [meta, setMeta] = React.useState(null);
  const [initialSnapshot, setInitialSnapshot] = React.useState('');
  const [testBanner, setTestBanner] = React.useState(null);

  const loadConfig = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchGstinApiConfig();
      const d = res?.data || res || {};
      setMeta(d);
      const nextBase = d.baseUrl || DEFAULT_BASE_URL;
      const nextTimeout = String(d.timeoutMs ?? DEFAULT_TIMEOUT_MS);
      const nextEnabled = Boolean(d.isEnabled);
      setBaseUrl(nextBase);
      setTimeoutMs(nextTimeout);
      setIsEnabled(nextEnabled);
      setApiKey('');
      setInitialSnapshot(
        JSON.stringify({ baseUrl: nextBase, timeoutMs: nextTimeout, isEnabled: nextEnabled }),
      );
    } catch (err) {
      toast.error(suiteError(err) || 'Failed to load GSTINAPI configuration.');
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (open) {
      setTestBanner(null);
      loadConfig();
    }
  }, [open, loadConfig]);

  const isDirty = React.useMemo(() => {
    if (!open || !initialSnapshot) return false;
    if (apiKey.trim().length > 0) return true;
    const current = JSON.stringify({ baseUrl, timeoutMs, isEnabled });
    return current !== initialSnapshot;
  }, [open, initialSnapshot, apiKey, baseUrl, timeoutMs, isEnabled]);

  const requestClose = React.useCallback(() => {
    if (saving || testing) return;
    if (isDirty) {
      const confirmed = window.confirm(
        'You have unsaved GSTINAPI configuration changes. Discard changes and close?',
      );
      if (!confirmed) return;
    }
    onClose?.();
  }, [saving, testing, isDirty, onClose]);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') requestClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, requestClose]);

  if (!open) return null;

  const validateFields = () => {
    const trimmedUrl = String(baseUrl || '').trim();
    try {
      const parsed = new URL(trimmedUrl);
      if (parsed.protocol !== 'https:') {
        toast.error('API Base URL must use HTTPS.');
        return null;
      }
    } catch {
      toast.error('Enter a valid HTTPS API Base URL.');
      return null;
    }
    const t = Number(timeoutMs);
    if (!Number.isFinite(t) || t < 2000 || t > 60000) {
      toast.error('Request Timeout must be between 2000 ms and 60000 ms.');
      return null;
    }
    return { baseUrl: trimmedUrl, timeoutMs: Math.round(t) };
  };

  const handleSave = async (e) => {
    e?.preventDefault?.();
    const valid = validateFields();
    if (!valid) return;
    setSaving(true);
    try {
      const payload = {
        baseUrl: valid.baseUrl,
        timeoutMs: valid.timeoutMs,
        isEnabled,
      };
      if (apiKey.trim()) {
        payload.apiKey = apiKey.trim();
      }
      const res = await saveGstinApiConfig(payload);
      const d = res?.data || res || null;
      setMeta(d);
      setApiKey('');
      setInitialSnapshot(
        JSON.stringify({
          baseUrl: d?.baseUrl || valid.baseUrl,
          timeoutMs: String(d?.timeoutMs ?? valid.timeoutMs),
          isEnabled: Boolean(d?.isEnabled ?? isEnabled),
        }),
      );
      toast.success('GSTINAPI configuration saved securely.');
      onSaved?.();
    } catch (err) {
      toast.error(suiteError(err) || 'Failed to save GSTINAPI configuration.');
    } finally {
      setSaving(false);
    }
  };

  const handleTestConnection = async () => {
    const valid = validateFields();
    if (!valid) return;
    setTesting(true);
    setTestBanner(null);
    try {
      const res = await testGstinApiConnection({
        baseUrl: valid.baseUrl,
        timeoutMs: valid.timeoutMs,
        apiKey: apiKey.trim() || undefined,
        gstin: SANDBOX_TEST_GSTIN,
      });
      setTestBanner({
        ok: true,
        message: res?.message || 'Connected to GSTINAPI.in successfully.',
      });
      toast.success(res?.message || 'Connected to GSTINAPI.in.');
      await loadConfig();
      onSaved?.();
    } catch (err) {
      const msg = suiteError(err) || 'GSTINAPI connection test failed.';
      setTestBanner({ ok: false, message: msg });
      toast.error(msg);
      await loadConfig();
      onSaved?.();
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/45 backdrop-blur-[1px]">
      <div className="fixed inset-0" onClick={requestClose} />
      <aside className="relative z-10 flex h-full w-full flex-col bg-white shadow-2xl sm:max-w-lg">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#107569]">
              <ShieldCheck className="size-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900">
                Configure GSTINAPI.in
              </h2>
              <p className="text-xs text-slate-500">
                Credentials are encrypted at rest and never exposed in the browser.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={requestClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close drawer"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSave} className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* 1. API Provider */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700">API Provider</label>
            <Input
              value="GSTINAPI.in"
              readOnly
              disabled
              className="h-9 rounded-lg bg-slate-50 text-xs font-semibold text-slate-700"
            />
          </div>

          {/* 2. API Base URL */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700">API Base URL</label>
            <Input
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder={DEFAULT_BASE_URL}
              className="h-9 rounded-lg font-mono text-xs"
            />
          </div>

          {/* 3. API Key */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-700">API Key</label>
              {meta?.apiKeyMasked && (
                <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-700">
                  Saved: {meta.apiKeyMasked}
                </span>
              )}
            </div>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3 top-2.5 size-4 text-slate-400" />
              <Input
                type={showKey ? 'text' : 'password'}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={
                  meta?.apiKeyMasked
                    ? 'Leave blank to retain existing saved key'
                    : 'Enter your GSTINAPI.in API key'
                }
                autoComplete="off"
                className="h-9 rounded-lg pl-9 pr-9 font-mono text-xs"
              />
              <button
                type="button"
                onClick={() => setShowKey((v) => !v)}
                className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-700"
                aria-label={showKey ? 'Hide API key' : 'Show API key'}
              >
                {showKey ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </div>

          {/* 4. Category & 5. Request Timeout */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">Category</label>
              <Input
                value="GST Verification"
                readOnly
                disabled
                className="h-9 rounded-lg bg-slate-50 text-xs font-medium text-slate-700"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">
                Request Timeout (ms)
              </label>
              <Input
                type="number"
                min={2000}
                max={60000}
                step={500}
                value={timeoutMs}
                onChange={(e) => setTimeoutMs(e.target.value)}
                className="h-9 rounded-lg text-xs"
              />
            </div>
          </div>

          {/* 6. Integration Status (Enabled) */}
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3">
            <div>
              <div className="text-xs font-semibold text-slate-800">
                Integration Status (Enabled)
              </div>
              <div className="text-[11px] text-slate-500">
                Allow POS cashiers to verify customer GSTINs in real time.
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isEnabled}
              onClick={() => setIsEnabled((v) => !v)}
              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                isEnabled ? 'bg-[#107569]' : 'bg-slate-300'
              }`}
            >
              <span
                className={`inline-block size-3.5 transform rounded-full bg-white shadow transition-transform ${
                  isEnabled ? 'translate-x-4.5' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {testBanner && (
            <div
              className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs ${
                testBanner.ok
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-rose-200 bg-rose-50 text-rose-800'
              }`}
            >
              {testBanner.ok ? (
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="mt-0.5 size-4 shrink-0 text-rose-600" />
              )}
              <span className="font-medium">{testBanner.message}</span>
            </div>
          )}

          {/* Connection Monitoring Card */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <Activity className="size-3.5 text-[#107569]" />
                <span>Connection Monitoring</span>
              </div>
              <span className="text-[11px] font-semibold text-slate-600">
                Tests: <span className="text-emerald-700">{meta?.successCount ?? 0} OK</span>
                {' / '}
                <span className="text-rose-600">{meta?.failureCount ?? 0} Fail</span>
              </span>
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-slate-500">
                  <Clock className="size-3.5 text-slate-400" />
                  Last Test
                </span>
                <span className="font-medium text-slate-800 text-right">
                  {formatIndianDateTime(meta?.lastTestAt)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-slate-500">
                  <ShieldCheck className="size-3.5 text-slate-400" />
                  Last Verified
                </span>
                <span className="font-medium text-slate-800 text-right">
                  {formatIndianDateTime(meta?.lastVerifiedAt)}
                </span>
              </div>
              <div className="flex items-start justify-between gap-2">
                <span className="text-slate-500">Last Error</span>
                <span
                  className={`max-w-[260px] text-right font-medium break-words ${
                    meta?.lastError ? 'text-rose-600' : 'text-slate-500'
                  }`}
                >
                  {meta?.lastError || 'None'}
                </span>
              </div>
            </div>
          </div>
        </form>

        {/* Footer Actions */}
        <div className="flex items-center justify-between gap-2 border-t border-slate-200 px-5 py-3.5">
          <Button
            type="button"
            variant="outline"
            disabled={testing || saving || loading}
            onClick={handleTestConnection}
            className="h-9 rounded-lg border-emerald-200 bg-emerald-50/40 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
          >
            {testing ? (
              <span className="inline-flex items-center gap-1.5">
                <RefreshCw className="size-3.5 animate-spin" />
                Testing...
              </span>
            ) : (
              'Test Connection'
            )}
          </Button>
          <Button
            type="button"
            disabled={saving || testing || loading}
            onClick={handleSave}
            className="h-9 rounded-lg bg-[#107569] text-xs font-semibold text-white hover:bg-[#0D5F55]"
          >
            {saving ? 'Saving...' : 'Save Configuration'}
          </Button>
        </div>
      </aside>
    </div>
  );
}
