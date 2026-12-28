'use client';

import * as React from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import {
  fetchPosCustomerGstProfiles,
  verifyPosGstin,
} from '@/modules/pos/pos-api';
import { crmError } from '@/modules/crm/crm-api';
import { Input } from '@/components/ui/input';

const GSTIN_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
const SANDBOX_TEST_GSTIN = '00AAAAA0000A1ZT';

function validateGstinLocally(raw) {
  const clean = String(raw || '').trim().toUpperCase();
  if (!clean) return { ok: false, error: 'Enter a 15-character GSTIN.' };
  if (clean === SANDBOX_TEST_GSTIN) {
    return { ok: true, normalized: clean };
  }
  if (!GSTIN_REGEX.test(clean)) {
    return {
      ok: false,
      error: 'Invalid 15-character GSTIN format (e.g., 24AHXPS1640L1ZR).',
    };
  }
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const code = GSTIN_CHARS.indexOf(clean[i]);
    if (code < 0) return { ok: false, error: 'Invalid characters in GSTIN.' };
    const prod = code * (i % 2 === 0 ? 1 : 2);
    sum += Math.floor(prod / 36) + (prod % 36);
  }
  const expected = GSTIN_CHARS[(36 - (sum % 36)) % 36];
  if (expected !== clean[14]) {
    return {
      ok: false,
      error: `Invalid GSTIN checksum for "${clean}". Check the 15th character.`,
    };
  }
  return { ok: true, normalized: clean };
}

const UI_STATE_META = {
  NOT_VERIFIED: {
    label: 'Not Verified',
    badgeClass: 'border-slate-200 bg-slate-100 text-slate-600',
    boxClass: 'border-slate-200 bg-slate-50',
  },
  VERIFYING: {
    label: 'Verifying...',
    badgeClass: 'border-sky-200 bg-sky-50 text-sky-700',
    boxClass: 'border-sky-200 bg-sky-50/70',
  },
  VERIFIED: {
    label: 'Verified',
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    boxClass: 'border-emerald-200 bg-emerald-50/70',
  },
  INVALID_GSTIN: {
    label: 'Invalid GSTIN',
    badgeClass: 'border-rose-200 bg-rose-50 text-rose-700',
    boxClass: 'border-rose-200 bg-rose-50/70',
  },
  CANCELLED: {
    label: 'Cancelled',
    badgeClass: 'border-rose-200 bg-rose-50 text-rose-700',
    boxClass: 'border-rose-200 bg-rose-50/70',
  },
  SUSPENDED: {
    label: 'Suspended / Inactive',
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-800',
    boxClass: 'border-amber-200 bg-amber-50/70',
  },
  INACTIVE: {
    label: 'Suspended / Inactive',
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-800',
    boxClass: 'border-amber-200 bg-amber-50/70',
  },
  API_KEY_INVALID: {
    label: 'API Key Invalid',
    badgeClass: 'border-rose-200 bg-rose-50 text-rose-700',
    boxClass: 'border-rose-200 bg-rose-50/70',
  },
  INSUFFICIENT_CREDITS: {
    label: 'Insufficient Credits',
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-800',
    boxClass: 'border-amber-200 bg-amber-50/70',
  },
  RATE_LIMIT_REACHED: {
    label: 'Rate Limit Reached',
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-800',
    boxClass: 'border-amber-200 bg-amber-50/70',
  },
  PROVIDER_UNAVAILABLE: {
    label: 'Provider Unavailable',
    badgeClass: 'border-rose-200 bg-rose-50 text-rose-700',
    boxClass: 'border-rose-200 bg-rose-50/70',
  },
  NOT_REGISTERED: {
    label: 'Not Registered',
    badgeClass: 'border-rose-200 bg-rose-50 text-rose-700',
    boxClass: 'border-rose-200 bg-rose-50/70',
  },
};

export function PosGstinVerificationBox({
  customGstin,
  setCustomGstin,
  gstinVerification,
  setGstinVerification,
  gstinVerifyError,
  setGstinVerifyError,
  verifyingGstin,
  setVerifyingGstin,
  selectedCustomer,
  setCustomerGstProfiles,
  supplierStateCode,
  setPlaceOfSupply,
  setPlaceOfSupplyCode,
  setTaxType,
  placeOfSupply,
}) {
  const [expanded, setExpanded] = React.useState(true);
  const [uiState, setUiState] = React.useState('NOT_VERIFIED');
  const [savingProfile, setSavingProfile] = React.useState(false);

  React.useEffect(() => {
    if (verifyingGstin) {
      setUiState('VERIFYING');
    } else if (gstinVerification?.uiState) {
      setUiState(gstinVerification.uiState);
    } else if (!gstinVerifyError) {
      setUiState('NOT_VERIFIED');
    }
  }, [verifyingGstin, gstinVerification, gstinVerifyError]);

  const runVerify = async (forceRefresh = false) => {
    const check = validateGstinLocally(customGstin);
    if (!check.ok) {
      setGstinVerification(null);
      setUiState('INVALID_GSTIN');
      setGstinVerifyError(check.error);
      return;
    }

    setVerifyingGstin(true);
    setUiState('VERIFYING');
    setGstinVerifyError('');
    try {
      const res = await verifyPosGstin({
        gstin: check.normalized,
        customerId: selectedCustomer?.customerId || undefined,
        includeProfile: true,
        forceRefresh,
      });
      setGstinVerification(res || null);
      setExpanded(true);
      const nextState = res?.uiState || (res?.officialVerified ? 'VERIFIED' : 'INACTIVE');
      setUiState(nextState);

      if (res?.stateName) setPlaceOfSupply(res.stateName);
      if (res?.stateCode) {
        setPlaceOfSupplyCode(res.stateCode);
        if (supplierStateCode && res.stateCode !== '00') {
          setTaxType(res.stateCode === supplierStateCode ? 'CGST_SGST' : 'IGST');
        }
      }

      if (res?.officialVerified) {
        toast.success(`GSTIN ${check.normalized} verified (${res.status}).`);
      } else {
        toast.error(res?.message || `GSTIN status: ${res?.status || 'INACTIVE'}`);
      }
    } catch (err) {
      setGstinVerification(null);
      const errData = err?.response?.data || {};
      const errState = errData.uiState || errData.errorCode || 'PROVIDER_UNAVAILABLE';
      setUiState(errState);
      const msg = errData.message || crmError(err) || 'GSTIN verification unavailable.';
      setGstinVerifyError(msg);
      toast.error(msg);
    } finally {
      setVerifyingGstin(false);
    }
  };

  const handleSaveProfile = async () => {
    if (!gstinVerification?.officialVerified || !selectedCustomer?.customerId) return;
    setSavingProfile(true);
    try {
      await verifyPosGstin({
        gstin: gstinVerification.gstin,
        customerId: selectedCustomer.customerId,
        saveProfile: true,
        includeProfile: true,
      });
      const profRes = await fetchPosCustomerGstProfiles(
        selectedCustomer.customerId,
        'CUSTOMER',
      ).catch(() => null);
      if (Array.isArray(profRes?.profiles)) {
        setCustomerGstProfiles(profRes.profiles);
      }
      toast.success('Verified GST details saved to customer billing profile.');
    } catch (err) {
      toast.error(crmError(err) || 'Failed to save customer GST profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const badgeMeta = UI_STATE_META[uiState] || UI_STATE_META.NOT_VERIFIED;

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <span className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-500">
          Customer GSTIN Verification
        </span>
        <span
          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9.5px] font-bold uppercase ${badgeMeta.badgeClass}`}
        >
          {uiState === 'VERIFIED' ? (
            <ShieldCheck className="size-3" />
          ) : uiState === 'CANCELLED' || uiState === 'INVALID_GSTIN' || uiState === 'API_KEY_INVALID' ? (
            <XCircle className="size-3" />
          ) : (
            <AlertTriangle className="size-3" />
          )}
          {badgeMeta.label}
        </span>
      </div>

      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center">
        <Input
          value={customGstin}
          onChange={(e) => {
            setCustomGstin(e.target.value.toUpperCase());
            setGstinVerification(null);
            setGstinVerifyError('');
            setUiState('NOT_VERIFIED');
          }}
          placeholder="Customer GSTIN (15-char)"
          maxLength={15}
          className="h-8 flex-1 rounded-lg border-slate-200 font-mono text-[11px] uppercase"
        />
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={verifyingGstin || !customGstin.trim()}
            onClick={() => runVerify(false)}
            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-[#107569] px-2.5 text-[11px] font-semibold text-white hover:bg-[#0D5F55] disabled:opacity-50"
          >
            <ShieldCheck className="size-3.5" />
            {verifyingGstin ? 'Verifying...' : 'Verify'}
          </button>
          {gstinVerification && (
            <button
              type="button"
              disabled={verifyingGstin}
              onClick={() => runVerify(true)}
              title="Reverify fresh from GSTINAPI"
              className="inline-flex h-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white px-2 text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className="size-3.5" />
            </button>
          )}
        </div>
      </div>

      {gstinVerifyError && (
        <div className="flex items-start gap-1.5 rounded-lg border border-rose-200 bg-rose-50/70 px-2.5 py-1.5 text-[10.5px] font-medium text-rose-700">
          <ShieldAlert className="mt-0.5 size-3.5 shrink-0" />
          <span>{gstinVerifyError}</span>
        </div>
      )}

      {gstinVerification && (
        <div className={`rounded-lg border p-2.5 text-[10.5px] ${badgeMeta.boxClass}`}>
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="truncate font-bold text-slate-900">
                {gstinVerification.tradeName || gstinVerification.legalName || gstinVerification.gstin}
              </div>
              <div className="font-mono text-[10px] text-slate-600">
                {gstinVerification.gstin} · {gstinVerification.status}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 hover:bg-white/70"
            >
              {expanded ? 'Hide' : 'Details'}
              {expanded ? <ChevronUp className="size-3" /> : <ChevronDown className="size-3" />}
            </button>
          </div>

          {expanded && (
            <div className="mt-2 space-y-1 border-t border-black/10 pt-2 text-slate-700">
              {gstinVerification.legalName && (
                <div>
                  <span className="font-semibold">Legal Name:</span> {gstinVerification.legalName}
                </div>
              )}
              {gstinVerification.tradeName && (
                <div>
                  <span className="font-semibold">Trade Name:</span> {gstinVerification.tradeName}
                </div>
              )}
              <div className="grid grid-cols-2 gap-x-2 gap-y-0.5">
                <div>
                  <span className="font-semibold">Status:</span> {gstinVerification.status}
                </div>
                {gstinVerification.taxpayerType && (
                  <div>
                    <span className="font-semibold">Type:</span> {gstinVerification.taxpayerType}
                  </div>
                )}
                {gstinVerification.registrationDate && (
                  <div>
                    <span className="font-semibold">Reg. Date:</span>{' '}
                    {gstinVerification.registrationDate}
                  </div>
                )}
                {gstinVerification.cancellationDate && (
                  <div className="text-rose-700">
                    <span className="font-semibold">Cancelled:</span>{' '}
                    {gstinVerification.cancellationDate}
                  </div>
                )}
                <div>
                  <span className="font-semibold">State Code:</span>{' '}
                  {gstinVerification.stateCode}
                  {gstinVerification.stateName ? ` (${gstinVerification.stateName})` : ''}
                </div>
                {gstinVerification.pincode && (
                  <div>
                    <span className="font-semibold">Pincode:</span> {gstinVerification.pincode}
                  </div>
                )}
                {gstinVerification.einvoiceStatus && (
                  <div className="col-span-2">
                    <span className="font-semibold">E-Invoice:</span>{' '}
                    {gstinVerification.einvoiceStatus}
                  </div>
                )}
              </div>
              {gstinVerification.address && (
                <div>
                  <span className="font-semibold">Address:</span> {gstinVerification.address}
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[9.5px] text-slate-500">
                <span>
                  {gstinVerification.fromCache ? 'Cached result' : 'Fresh lookup'}
                  {gstinVerification.verifiedAt
                    ? ` · ${new Date(gstinVerification.verifiedAt).toLocaleString()}`
                    : ''}
                </span>
                {gstinVerification.creditsRemaining != null && (
                  <span>Credits left: {gstinVerification.creditsRemaining}</span>
                )}
              </div>

              {gstinVerification.officialVerified && selectedCustomer?.customerId && (
                <button
                  type="button"
                  disabled={savingProfile}
                  onClick={handleSaveProfile}
                  className="mt-1 inline-flex items-center rounded-md bg-white px-2 py-1 text-[10.5px] font-bold text-[#107569] shadow-xs ring-1 ring-emerald-300 hover:bg-emerald-50 disabled:opacity-50"
                >
                  {savingProfile ? 'Saving...' : '+ Save Verified Details to Customer Profile'}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      <Input
        value={placeOfSupply}
        onChange={(e) => setPlaceOfSupply(e.target.value)}
        placeholder="Place of supply"
        className="h-8 rounded-lg border-slate-200 text-[11px]"
      />
    </div>
  );
}
