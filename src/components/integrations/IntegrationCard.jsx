'use client';

import * as React from 'react';
import { ProviderLogo } from './ProviderLogos';
import { Button } from '@/components/ui/button';
import { AdminRowActions } from '@/components/common/AdminRowActions';
import { Clock, RefreshCw, AlertCircle, Sparkles, Copy, Check } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { toast } from '@/hooks/use-toast';

function isMaskedValue(val) {
  const s = String(val || '');
  return s.includes('****') || s.includes('••••');
}

export function CopyValueButton({ value, label }) {
  const [copied, setCopied] = React.useState(false);

  const handleCopy = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    const text = String(value ?? '').trim();
    if (!text || isMaskedValue(text)) {
      toast.error('Cannot copy masked or empty credential.');
      return;
    }
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'absolute';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (!ok) throw new Error('Clipboard command failed');
      }
      setCopied(true);
      toast.success('Copied to clipboard');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error('Failed to copy to clipboard. Check browser clipboard permissions.');
    }
  };

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger
          render={
            <button
              type="button"
              onClick={handleCopy}
              aria-label={`Copy ${label || 'value'}`}
              className="inline-flex size-6 shrink-0 items-center justify-center rounded-md border border-slate-200/80 bg-white text-slate-500 transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-[#107569] focus:outline-none focus:ring-2 focus:ring-[#107569]/40"
            />
          }
        >
          {copied ? (
            <Check className="size-3.5 text-emerald-600" />
          ) : (
            <Copy className="size-3.5" />
          )}
        </TooltipTrigger>
        <TooltipContent side="top" className="text-[11px]">
          {copied ? 'Copied' : 'Copy'}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

function buildDisplayedCredentials(row, fieldDefs) {
  if (!row || row.provider === 'GSTINAPI') return [];
  if (row.provider === 'GSTIN_CONFIG') {
    const cfg = row.config || {};
    const items = [];
    if (cfg.companyGstin) {
      items.push({ key: 'companyGstin', label: 'Company GSTIN', value: cfg.companyGstin, secret: false });
    }
    if (cfg.companyLegalName) {
      items.push({ key: 'companyLegalName', label: 'Legal Name', value: cfg.companyLegalName, secret: false });
    }
    if (cfg.companyState) {
      items.push({ key: 'companyState', label: 'State', value: cfg.companyState, secret: false });
    }
    return items;
  }

  const creds = (row.credentials && typeof row.credentials === 'object' ? row.credentials : {});
  const cfg = (row.config && typeof row.config === 'object' ? row.config : {});
  const defs = Array.isArray(fieldDefs) && fieldDefs.length > 0 ? fieldDefs : [];
  const items = [];

  for (const field of defs) {
    if (field.group === 'environment') continue;
    const rawVal = field.group === 'config' ? cfg[field.key] : creds[field.key] ?? cfg[field.key];
    if (rawVal === undefined || rawVal === null || String(rawVal).trim() === '') continue;
    const strVal = String(rawVal).trim();
    const secret = Boolean(field.secret) || isMaskedValue(strVal);
    items.push({
      key: field.key,
      label: field.label || field.key,
      value: secret ? (isMaskedValue(strVal) ? strVal : '••••••••') : strVal,
      secret,
    });
  }
  return items.slice(0, 4);
}

export function IntegrationStatusBadge({ status }) {
  const styles = {
    CONNECTED: {
      bg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      dot: 'bg-emerald-500 animate-pulse',
      label: 'Connected',
    },
    ERROR: {
      bg: 'bg-rose-50 text-rose-700 border-rose-200',
      dot: 'bg-rose-500',
      label: 'Error',
    },
    CONFIGURATION_MISSING: {
      bg: 'bg-amber-50 text-amber-700 border-amber-200',
      dot: 'bg-amber-500',
      label: 'Configuration Missing',
    },
    NOT_CONFIGURED: {
      bg: 'bg-slate-100 text-slate-600 border-slate-200',
      dot: 'bg-slate-400',
      label: 'Not Configured',
    },
    DISABLED: {
      bg: 'bg-slate-100 text-slate-500 border-slate-200',
      dot: 'bg-slate-400',
      label: 'Disabled',
    },
    TESTING: {
      bg: 'bg-amber-50 text-amber-700 border-amber-200',
      dot: 'bg-amber-500 animate-ping',
      label: 'Testing...',
    },
    NOT_TESTED: {
      bg: 'bg-emerald-50/60 text-[#173D30] border-emerald-200/60',
      dot: 'bg-[#173D30]',
      label: 'Configured',
    },
  };

  const current = styles[status] || styles.NOT_CONFIGURED;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${current.bg}`}
    >
      <span className={`size-1.5 rounded-full ${current.dot}`} />
      {current.label}
    </span>
  );
}

export function IntegrationCard({
  row,
  label,
  category,
  description,
  status,
  isTesting,
  testedAt,
  errorMessage,
  successMessage,
  fieldDefs,
  onConfigure,
  onTest,
  onToggleStatus,
  onDisconnect,
  configureLabel = 'Configure',
  isFeaturedAi = false,
}) {
  const displayedCredentials = React.useMemo(
    () => buildDisplayedCredentials(row, fieldDefs),
    [row, fieldDefs],
  );
  return (
    <article
      className={`group relative flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border bg-white p-5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
        isFeaturedAi
          ? 'border-emerald-200/80 bg-gradient-to-b from-emerald-50/20 via-white to-white hover:border-emerald-400'
          : 'border-slate-200/90 hover:border-emerald-300'
      }`}
    >
      {/* Top Header: Logo, Name, Category & Actions */}
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative flex size-12 shrink-0 items-center justify-center rounded-xl border border-slate-100 bg-slate-50/80 shadow-2xs group-hover:bg-white group-hover:shadow-xs transition-all">
              <ProviderLogo provider={row.provider} size={28} />
              {isFeaturedAi && (
                <span className="absolute -top-1.5 -right-1.5 flex size-4.5 items-center justify-center rounded-full bg-emerald-600 text-white shadow-2xs">
                  <Sparkles className="size-2.5" />
                </span>
              )}
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-base font-bold text-[#172033] group-hover:text-emerald-900 transition-colors">
                {label}
              </h3>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="inline-block text-[11px] font-medium text-[#718096]">
                  {category}
                </span>
                {row.environment && (
                  <span className="inline-block px-1.5 py-0.2 rounded text-[10px] font-semibold bg-slate-100 text-slate-600">
                    {row.environment}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <IntegrationStatusBadge status={isTesting ? 'TESTING' : status} />
            <AdminRowActions
              record={row}
              recordName={label}
              disabled={isTesting}
              actions={[
                {
                  label: 'View Details',
                  onClick: () => onConfigure(row, 'view'),
                },
                {
                  label: 'Configure',
                  onClick: () => onConfigure(row, 'edit'),
                },
                {
                  label: 'Test Connection',
                  onClick: () => onTest(row),
                },
                ...(status !== 'NOT_CONFIGURED'
                  ? [
                      {
                        label: 'Disconnect',
                        variant: 'destructive',
                        confirm: false,
                        onClick: () => onDisconnect(row),
                      },
                    ]
                  : []),
              ]}
              onToggleStatus={row.configured ? () => onToggleStatus(row) : undefined}
              statusLabel={row.isEnabled ? 'Disable' : 'Enable'}
            />
          </div>
        </div>

        {/* Description */}
        <p className="mt-3 text-xs leading-relaxed text-[#718096] line-clamp-2">
          {description}
        </p>
      </div>

      {/* Middle Status / Metadata Banner */}
      <div className="mt-4 space-y-2">
        {row.provider === 'GSTINAPI' && (
          <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 text-[11px] space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">Category</span>
              <span className="font-semibold text-slate-700">{row.gstCategory || 'GST Verification'}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">API Key</span>
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-mono font-semibold text-slate-700 truncate">
                  {row.apiKeyMasked || 'Not set'}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onConfigure?.(row, 'edit');
                  }}
                  className="shrink-0 text-[10.5px] font-semibold text-[#107569] hover:underline"
                >
                  {row.apiKeyMasked ? 'Regenerate / Replace' : 'Set Key'}
                </button>
              </div>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">Last Verified</span>
              <span className="font-medium text-slate-700">
                {row.lastVerifiedAt
                  ? new Date(row.lastVerifiedAt).toLocaleString('en-IN')
                  : 'Never'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">Tests (OK / Fail)</span>
              <span className="font-semibold text-slate-700">
                <span className="text-emerald-700">{row.successCount ?? 0}</span>
                {' / '}
                <span className="text-rose-600">{row.failureCount ?? 0}</span>
              </span>
            </div>
            {row.lastError && (
              <div className="flex items-start justify-between gap-2 pt-0.5 text-rose-600">
                <span className="shrink-0">Last Error</span>
                <span className="truncate font-medium text-right" title={row.lastError}>
                  {row.lastError}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/70">
              <span className="text-slate-500">Enabled</span>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(row.isEnabled)}
                onClick={() => onToggleStatus?.(row)}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                  row.isEnabled ? 'bg-[#107569]' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block size-3.5 transform rounded-full bg-white shadow transition-transform ${
                    row.isEnabled ? 'translate-x-4.5' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </div>
        )}

        {displayedCredentials.length > 0 && (
          <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 text-[11px] space-y-1.5">
            {displayedCredentials.map((item) => (
              <div key={item.key} className="flex items-center justify-between gap-2 min-w-0">
                <span className="shrink-0 text-slate-500">{item.label}</span>
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="truncate font-mono font-medium text-slate-700"
                    title={item.secret ? 'Masked secret credential' : item.value}
                  >
                    {item.value}
                  </span>
                  {item.secret ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onConfigure?.(row, 'edit');
                      }}
                      className="shrink-0 text-[10.5px] font-semibold text-[#107569] hover:underline"
                    >
                      Replace
                    </button>
                  ) : (
                    <CopyValueButton value={item.value} label={item.label} />
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Error notification banner */}
        {errorMessage && status === 'ERROR' && (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger
                render={<div className="flex min-w-0 w-full items-start gap-2 rounded-lg bg-rose-50/90 border border-rose-200/80 px-2.5 py-1.5 text-xs text-rose-700 cursor-help" />}
              >
                <AlertCircle className="mt-0.5 size-3.5 shrink-0 text-rose-500" />
                <span className="min-w-0 flex-1 font-medium break-words line-clamp-2">{errorMessage}</span>
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-xs text-xs">
                {errorMessage}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}

        {/* Success message banner */}
        {successMessage && !errorMessage && (
          <div className="flex items-center gap-2 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs text-emerald-700">
            <span className="size-1.5 rounded-full bg-emerald-500" />
            <span className="truncate font-medium">{successMessage}</span>
          </div>
        )}

        {/* Timestamp */}
        <div className="flex items-center justify-between text-[11px] text-[#718096] pt-1">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="size-3.5 text-slate-400" />
            <span>Last tested:</span>
          </span>
          <span className="font-medium text-slate-700">{testedAt || 'Never'}</span>
        </div>
      </div>

      {/* Card Actions */}
      <div className="mt-4 grid grid-cols-2 gap-2 pt-3 border-t border-slate-100">
        <Button
          type="button"
          variant="outline"
          onClick={() => onConfigure(row)}
          className="h-9 text-xs font-semibold border-slate-200 text-slate-700 hover:bg-emerald-50/60 hover:text-emerald-800 hover:border-emerald-300 transition-colors"
        >
          {configureLabel}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={isTesting}
          onClick={() => onTest(row)}
          className="h-9 text-xs font-semibold bg-emerald-50/40 text-emerald-800 border-emerald-200 hover:bg-emerald-100 hover:border-emerald-300 hover:text-emerald-900 transition-colors disabled:opacity-60"
        >
          {isTesting ? (
            <span className="inline-flex items-center gap-1.5">
              <RefreshCw className="size-3.5 animate-spin" />
              <span>Testing...</span>
            </span>
          ) : (
            'Test Connection'
          )}
        </Button>
      </div>
    </article>
  );
}
