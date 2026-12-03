'use client';

import * as React from 'react';
import { Badge } from '@/components/ui/badge';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ShieldAlert,
  XCircle,
} from 'lucide-react';

export function formatSyncTime(value) {
  if (!value) return 'Never synced';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Never synced';
  return date.toLocaleString();
}

export function formatMoney(amount, currency = 'INR') {
  if (amount === null || amount === undefined || Number.isNaN(Number(amount))) {
    return 'Not exposed by Meta API';
  }
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: currency || 'INR',
      maximumFractionDigits: 2,
    }).format(Number(amount));
  } catch {
    return `${currency || 'INR'} ${Number(amount).toFixed(2)}`;
  }
}

export function ConnectionStatusBadge({ status }) {
  const normalized = String(status || 'DISCONNECTED').toUpperCase();
  const styles = {
    CONNECTED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    AUTHORIZED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    EXPIRED: 'bg-amber-50 text-amber-700 border-amber-200',
    INSUFFICIENT_PERMISSIONS: 'bg-orange-50 text-orange-700 border-orange-200',
    MISSING_PERMISSION: 'bg-orange-50 text-orange-700 border-orange-200',
    DISCONNECTED: 'bg-slate-100 text-slate-600 border-slate-200',
    ERROR: 'bg-rose-50 text-rose-700 border-rose-200',
    REVOKED: 'bg-rose-50 text-rose-700 border-rose-200',
  };
  return (
    <Badge
      variant="outline"
      className={`text-[11px] font-semibold ${styles[normalized] || styles.DISCONNECTED}`}
    >
      {normalized.replace(/_/g, ' ')}
    </Badge>
  );
}

export function PaymentStatusBadge({ status }) {
  const normalized = String(status || 'PENDING_VERIFICATION').toUpperCase();
  const map = {
    INITIATED: {
      cls: 'bg-sky-50 text-sky-700 border-sky-200',
      icon: Clock,
      label: 'Initiated',
    },
    PENDING_VERIFICATION: {
      cls: 'bg-amber-50 text-amber-700 border-amber-200',
      icon: AlertTriangle,
      label: 'Pending Verification',
    },
    VERIFIED: {
      cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      icon: CheckCircle2,
      label: 'Verified',
    },
    FAILED: {
      cls: 'bg-rose-50 text-rose-700 border-rose-200',
      icon: XCircle,
      label: 'Failed',
    },
    REJECTED: {
      cls: 'bg-rose-50 text-rose-700 border-rose-200',
      icon: ShieldAlert,
      label: 'Rejected',
    },
  };
  const cfg = map[normalized] || map.PENDING_VERIFICATION;
  const Icon = cfg.icon;
  return (
    <Badge variant="outline" className={`gap-1 text-[11px] font-semibold ${cfg.cls}`}>
      <Icon className="size-3" />
      {cfg.label}
    </Badge>
  );
}

export function StaleDataBadge({ isStale, lastSyncedAt }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
        isStale
          ? 'border-amber-200 bg-amber-50 text-amber-700'
          : 'border-slate-200 bg-slate-50 text-slate-600'
      }`}
    >
      <Clock className="size-3" />
      {isStale ? 'Stale • ' : 'Synced • '}
      {formatSyncTime(lastSyncedAt)}
    </span>
  );
}
