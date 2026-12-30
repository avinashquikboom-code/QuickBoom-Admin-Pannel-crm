'use client';

import * as React from 'react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/common/Button';
import { getCustomerDataAudit, getLeadDataAudit, crmError } from '@/modules/crm/crm-api';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Database,
  FileWarning,
  Loader2,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';

const GROUP_LABELS = {
  CRM_DATA: 'CRM Data',
  CUSTOMER_ACCOUNT_DATA: 'Customer & Account Data',
  POS_DATA: 'POS & Orders',
  SUBSCRIPTION_DATA: 'Subscriptions & Installments',
  PAYMENT_INVOICE_DATA: 'Payments & Invoices',
  CALENDAR_DATA: 'Calendar Activities',
  DOCUMENTS_ATTACHMENTS: 'Files & Attachments',
  AUTHENTICATION_DATA: 'Authentication & Access',
};

const POLICY_BADGES = {
  DELETE: {
    label: 'Eligible for Delete',
    cls: 'bg-red-50 text-red-700 border-red-200',
  },
  CLEANUP_EXTERNAL_FILE: {
    label: 'External File',
    cls: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  RETAIN_DETACH: {
    label: 'Retained by Policy',
    cls: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  MARK_LEAD_DELETED: {
    label: 'Retained by Policy',
    cls: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  BLOCKED_OR_REVIEW: {
    label: 'Requires Review',
    cls: 'bg-red-100 text-red-800 border-red-300',
  },
  AUDIT_FAILED: {
    label: 'Audit Failed',
    cls: 'bg-red-100 text-red-800 border-red-300',
  },
};

function formatAuditStatusLabel(status, hasFailedChecks) {
  if (hasFailedChecks) return 'Incomplete Audit';
  switch (String(status || '').toUpperCase()) {
    case 'SAFE_TO_DELETE':
      return 'Safe to Delete';
    case 'DELETE_WITH_RETENTION':
      return 'Delete with Retention';
    case 'BLOCKED':
      return 'Deletion Blocked';
    default:
      return status || 'Ready';
  }
}

export function DataAuditPreviewModal({
  open,
  onOpenChange,
  targetType, // 'CUSTOMER' | 'LEAD'
  targetId,
  targetName,
  onProceedToDelete,
}) {
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');
  const [errorMeta, setErrorMeta] = React.useState(null);
  const [audit, setAudit] = React.useState(null);
  const [expandedRows, setExpandedRows] = React.useState({});
  const inFlightRef = React.useRef(false);
  const requestSeqRef = React.useRef(0);

  const runAudit = React.useCallback(() => {
    if (!open || !targetId || inFlightRef.current) return;
    inFlightRef.current = true;
    const seq = ++requestSeqRef.current;
    setLoading(true);
    setError('');
    setErrorMeta(null);
    setAudit(null);

    const req =
      targetType === 'CUSTOMER'
        ? getCustomerDataAudit(targetId)
        : getLeadDataAudit(targetId);

    req
      .then((data) => {
        if (requestSeqRef.current === seq) {
          setAudit(data);
        }
      })
      .catch((err) => {
        if (requestSeqRef.current === seq) {
          const status = err?.response?.status;
          const serverMsg =
            err?.response?.data?.message ||
            err?.response?.data?.error ||
            err?.message;
          const requestId =
            err?.response?.headers?.['x-request-id'] ||
            err?.response?.data?.requestId ||
            null;
          setError(crmError(err) || serverMsg || 'Data dependency audit failed.');
          setErrorMeta({
            status: status || null,
            detail:
              typeof serverMsg === 'string' && serverMsg !== crmError(err)
                ? serverMsg
                : null,
            requestId,
          });
        }
      })
      .finally(() => {
        if (requestSeqRef.current === seq) {
          inFlightRef.current = false;
          setLoading(false);
        }
      });
  }, [open, targetType, targetId]);

  React.useEffect(() => {
    if (!open || !targetId) {
      requestSeqRef.current += 1;
      inFlightRef.current = false;
      setAudit(null);
      setError('');
      setErrorMeta(null);
      setExpandedRows({});
      setLoading(false);
      return;
    }
    runAudit();
    return () => {
      requestSeqRef.current += 1;
      inFlightRef.current = false;
    };
  }, [open, targetType, targetId, runAudit]);

  const toggleRow = (key) =>
    setExpandedRows((prev) => ({ ...prev, [key]: !prev[key] }));

  const summary = audit?.summary || {};
  const failedChecks = audit?.failedChecks || [];
  const blockingDependencies = audit?.blockingDependencies || [];
  const hasFailedChecks = failedChecks.length > 0;
  const blocked = Number(summary.blockingCount || 0) > 0 || hasFailedChecks;
  const statusLabel = formatAuditStatusLabel(summary.status, hasFailedChecks);
  const displayName =
    audit?.target?.companyName ||
    audit?.target?.name ||
    targetName ||
    `${targetType} #${targetId}`;
  const linkedLeadId =
    audit?.target?.linkedLeadId ?? (targetType === 'LEAD' ? targetId : null);
  const linkedCustomerId =
    audit?.target?.linkedCustomerId ??
    (targetType === 'CUSTOMER' ? targetId : null);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="w-[calc(100vw-1rem)] sm:w-full sm:max-w-[960px] max-h-[85vh] flex flex-col p-0 gap-0 overflow-hidden bg-white border border-slate-200 rounded-2xl shadow-2xl"
      >
        {/* Fixed Header */}
        <div className="shrink-0 px-5 sm:px-6 py-4 border-b border-slate-200 bg-slate-50/90 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
              <Database className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <DialogTitle className="text-base sm:text-lg font-semibold text-slate-900">
                  Data Dependency Audit
                </DialogTitle>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-200/80 text-slate-700 whitespace-nowrap">
                  <ShieldCheck className="w-3 h-3 text-emerald-700" />
                  Read-Only Preview
                </span>
              </div>
              <DialogDescription className="text-xs text-slate-500 mt-0.5">
                Hard Delete Preview &amp; Dependency Analysis — No records are modified while inspecting.
              </DialogDescription>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-700">
                <span className="font-semibold text-slate-900 truncate max-w-[320px] sm:max-w-[460px]">
                  {displayName}
                </span>
                <span className="px-2 py-0.5 rounded bg-white border border-slate-200 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                  {targetType} #{targetId}
                </span>
                {linkedLeadId && targetType !== 'LEAD' && (
                  <span className="px-2 py-0.5 rounded bg-white border border-slate-200 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                    Lead #{linkedLeadId}
                  </span>
                )}
                {linkedCustomerId && targetType !== 'CUSTOMER' && (
                  <span className="px-2 py-0.5 rounded bg-white border border-slate-200 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                    Customer #{linkedCustomerId}
                  </span>
                )}
              </div>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => onOpenChange(false)}
            aria-label="Close audit modal"
            className="shrink-0 text-slate-500 hover:text-slate-800 hover:bg-slate-200/60 rounded-lg"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-5 sm:px-6 py-5 space-y-5 bg-white">
          {loading ? (
            <div className="py-16 flex flex-col items-center justify-center text-slate-500 gap-3">
              <Loader2 className="w-7 h-7 animate-spin text-emerald-600" />
              <div className="text-sm font-medium text-slate-700">
                Inspecting database tables and foreign-key dependencies...
              </div>
              <div className="text-xs text-slate-400">
                Running read-only dependency checks for {targetType} #{targetId}
              </div>
            </div>
          ) : error ? (
            <div className="p-4 sm:p-5 rounded-xl border border-red-200 bg-red-50 text-red-800 text-sm flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="flex items-start gap-3 min-w-0">
                <ShieldAlert className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                <div className="space-y-1 min-w-0">
                  <div className="font-semibold text-red-900">
                    Could not complete data audit
                  </div>
                  <div className="text-red-700 break-words">{error}</div>
                  {(errorMeta?.status || errorMeta?.requestId || errorMeta?.detail) && (
                    <div className="text-xs text-red-600 font-mono break-all pt-1">
                      {errorMeta.status ? `HTTP ${errorMeta.status}` : ''}
                      {errorMeta.requestId ? ` • Req ID: ${errorMeta.requestId}` : ''}
                      {errorMeta.detail ? ` • ${errorMeta.detail}` : ''}
                    </div>
                  )}
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={runAudit}
                disabled={loading}
                className="shrink-0 self-start border-red-300 bg-white text-red-800 hover:bg-red-100"
              >
                <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
                Retry Audit
              </Button>
            </div>
          ) : audit ? (
            <>
              {/* 5 Summary Statistic Cards */}
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
                <div className="min-w-0 min-h-[88px] rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 flex flex-col justify-between">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 whitespace-nowrap">
                      Total Records
                    </span>
                    <Database className="w-4 h-4 text-slate-400 shrink-0" />
                  </div>
                  <div className="text-2xl font-bold text-slate-900 tabular-nums mt-2">
                    {summary.totalRecordsFound ?? 0}
                  </div>
                </div>

                <div className="min-w-0 min-h-[88px] rounded-xl border border-red-200 bg-red-50/60 p-3.5 flex flex-col justify-between">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-red-700 whitespace-nowrap">
                      Eligible to Delete
                    </span>
                    <Trash2 className="w-4 h-4 text-red-500 shrink-0" />
                  </div>
                  <div className="text-2xl font-bold text-red-700 tabular-nums mt-2">
                    {summary.eligibleForDeletionCount ?? 0}
                  </div>
                </div>

                <div className="min-w-0 min-h-[88px] rounded-xl border border-blue-200 bg-blue-50/60 p-3.5 flex flex-col justify-between">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-blue-700 whitespace-nowrap">
                      Retained by Policy
                    </span>
                    <Lock className="w-4 h-4 text-blue-500 shrink-0" />
                  </div>
                  <div className="text-2xl font-bold text-blue-700 tabular-nums mt-2">
                    {summary.retainedCount ?? 0}
                  </div>
                </div>

                <div className="min-w-0 min-h-[88px] rounded-xl border border-amber-200 bg-amber-50/60 p-3.5 flex flex-col justify-between">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-amber-800 whitespace-nowrap">
                      External Files
                    </span>
                    <FileWarning className="w-4 h-4 text-amber-600 shrink-0" />
                  </div>
                  <div className="text-2xl font-bold text-amber-800 tabular-nums mt-2">
                    {summary.externalFilesCount ?? 0}
                  </div>
                </div>

                <div
                  className={`col-span-2 md:col-span-1 min-w-0 min-h-[88px] rounded-xl border p-3.5 flex flex-col justify-between ${
                    blocked
                      ? 'border-red-300 bg-red-50'
                      : Number(summary.retainedCount || 0) > 0
                        ? 'border-emerald-200 bg-emerald-50/70'
                        : 'border-emerald-200 bg-emerald-50/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span
                      className={`text-[11px] font-semibold uppercase tracking-wide whitespace-nowrap ${
                        blocked ? 'text-red-800' : 'text-emerald-800'
                      }`}
                    >
                      Audit Status
                    </span>
                    {blocked ? (
                      <ShieldAlert className="w-4 h-4 text-red-600 shrink-0" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    )}
                  </div>
                  <div
                    className={`text-sm font-bold leading-snug mt-2 ${
                      blocked ? 'text-red-800' : 'text-emerald-800'
                    }`}
                  >
                    {statusLabel}
                  </div>
                </div>
              </div>

              {/* Audit Status Banner */}
              <div
                className={`rounded-xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${
                  blocked
                    ? 'border-red-200 bg-red-50/80 text-red-900'
                    : Number(summary.retainedCount || 0) > 0
                      ? 'border-blue-200 bg-blue-50/70 text-blue-900'
                      : 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
                }`}
              >
                <div className="flex items-start sm:items-center gap-2">
                  {blocked ? (
                    <ShieldAlert className="w-4 h-4 text-red-600 shrink-0 mt-0.5 sm:mt-0" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5 sm:mt-0" />
                  )}
                  <span>
                    {hasFailedChecks
                      ? `Audit incomplete: ${failedChecks.length} dependency check(s) failed. Hard delete is disabled until all sections succeed.`
                      : blocked
                        ? `Hard delete is blocked due to ${blockingDependencies.length} blocking dependency conflict(s).`
                        : Number(summary.retainedCount || 0) > 0
                          ? `Audit succeeded. ${summary.eligibleForDeletionCount ?? 0} record(s) will be deleted; ${summary.retainedCount ?? 0} financial/compliance record(s) will be retained and detached by policy.`
                          : `Audit succeeded. All ${summary.eligibleForDeletionCount ?? 0} linked record(s) are eligible for permanent deletion.`}
                  </span>
                </div>
                {audit.auditedAt && (
                  <span className="text-[11px] opacity-75 whitespace-nowrap shrink-0">
                    Audited {new Date(audit.auditedAt).toLocaleTimeString()}
                  </span>
                )}
              </div>

              {/* Failed Audit Sections */}
              {hasFailedChecks && (
                <div className="rounded-xl border border-red-300 bg-red-50 p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm font-semibold text-red-900 flex items-center gap-1.5">
                      <ShieldAlert className="w-4 h-4" />
                      Failed Dependency Checks ({failedChecks.length})
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={runAudit}
                      disabled={loading}
                      className="border-red-300 bg-white text-red-800 hover:bg-red-100 h-7 text-xs"
                    >
                      <RefreshCw className="w-3 h-3 mr-1" />
                      Retry Audit
                    </Button>
                  </div>
                  {failedChecks.map((fc, i) => (
                    <div
                      key={i}
                      className="text-xs text-red-800 bg-white rounded-lg px-3 py-2 border border-red-200"
                    >
                      <span className="font-semibold">
                        {fc.module} ({fc.tableName}):
                      </span>{' '}
                      {fc.error}
                    </div>
                  ))}
                </div>
              )}

              {/* Blocking Dependencies */}
              {blockingDependencies.length > 0 && (
                <div className="rounded-xl border border-red-300 bg-red-50 p-4 space-y-2">
                  <div className="text-sm font-semibold text-red-900 flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4" />
                    Blocking Dependencies ({blockingDependencies.length})
                  </div>
                  {blockingDependencies.map((b, i) => (
                    <div
                      key={i}
                      className="text-xs text-red-800 bg-white rounded-lg px-3 py-2 border border-red-200"
                    >
                      <span className="font-semibold">[{b.code}]</span> {b.message}
                    </div>
                  ))}
                </div>
              )}

              {/* Shared / Duplicate Email Conflicts */}
              {audit.sharedConflicts?.length > 0 && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-2">
                  <div className="text-sm font-semibold text-amber-900 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" />
                    Shared / Duplicate Account References ({audit.sharedConflicts.length})
                  </div>
                  {audit.sharedConflicts.map((c, i) => (
                    <div
                      key={i}
                      className="text-xs text-amber-900 bg-white rounded-lg px-3 py-2 border border-amber-200"
                    >
                      {c.message}
                    </div>
                  ))}
                </div>
              )}

              {/* Grouped Dependency Details */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Dependency Breakdown by Module
                  </h3>
                  <span className="text-xs text-slate-400">
                    Click any row to inspect record IDs and retention rules
                  </span>
                </div>

                {Object.entries(GROUP_LABELS).map(([groupKey, groupTitle]) => {
                  const items = (audit.groups?.[groupKey] || []).filter(
                    (it) => it.count > 0,
                  );
                  const groupCount = items.reduce((s, it) => s + it.count, 0);
                  return (
                    <div
                      key={groupKey}
                      className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-2xs"
                    >
                      <div className="px-4 py-2.5 bg-slate-50/80 border-b border-slate-200 flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-800">
                          {groupTitle}
                        </span>
                        <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-200/80 text-slate-700 whitespace-nowrap">
                          {groupCount} record{groupCount === 1 ? '' : 's'}
                        </span>
                      </div>
                      {items.length === 0 ? (
                        <div className="px-4 py-2.5 text-xs text-slate-400">
                          No linked records found in this category.
                        </div>
                      ) : (
                        <div className="divide-y divide-slate-100">
                          {items.map((item) => {
                            const rowKey = `${groupKey}:${item.tableName}`;
                            const isExpanded = Boolean(expandedRows[rowKey]);
                            const badge =
                              POLICY_BADGES[item.actionPolicy] ||
                              POLICY_BADGES.DELETE;
                            return (
                              <div key={rowKey} className="px-4 py-3">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() => toggleRow(rowKey)}
                                    aria-expanded={isExpanded}
                                    className="flex items-start sm:items-center gap-2 text-left min-w-0 group"
                                  >
                                    <span className="mt-0.5 sm:mt-0 text-slate-400 group-hover:text-emerald-700 shrink-0">
                                      {isExpanded ? (
                                        <ChevronDown className="w-4 h-4" />
                                      ) : (
                                        <ChevronRight className="w-4 h-4" />
                                      )}
                                    </span>
                                    <div className="min-w-0">
                                      <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-slate-800 group-hover:text-emerald-700">
                                        <span>{item.module}</span>
                                        <span className="text-slate-400 font-mono font-normal">
                                          ({item.tableName})
                                        </span>
                                      </div>
                                      {item.reason && (
                                        <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                                          {item.reason}
                                        </div>
                                      )}
                                    </div>
                                  </button>
                                  <div className="flex items-center justify-between sm:justify-end gap-2.5 pl-6 sm:pl-0 shrink-0">
                                    <span
                                      className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full border whitespace-nowrap ${badge.cls}`}
                                    >
                                      {badge.label}
                                    </span>
                                    <span className="text-sm font-bold text-slate-900 tabular-nums min-w-[28px] text-right">
                                      {item.count}
                                    </span>
                                  </div>
                                </div>

                                {isExpanded && (
                                  <div className="mt-3 ml-0 sm:ml-6 rounded-lg border border-slate-200 bg-slate-50/80 overflow-hidden">
                                    <table className="w-full text-left text-[11px]">
                                      <tbody className="divide-y divide-slate-200/70">
                                        <tr>
                                          <th className="py-2 px-3 font-semibold text-slate-600 w-36 bg-slate-100/60">
                                            Policy Reason
                                          </th>
                                          <td className="py-2 px-3 text-slate-700">
                                            {item.reason}
                                          </td>
                                        </tr>
                                        <tr>
                                          <th className="py-2 px-3 font-semibold text-slate-600 bg-slate-100/60">
                                            Relationship
                                          </th>
                                          <td className="py-2 px-3 text-slate-700 font-mono">
                                            {item.relationshipType} ({item.ownership})
                                          </td>
                                        </tr>
                                        <tr>
                                          <th className="py-2 px-3 font-semibold text-slate-600 bg-slate-100/60 align-top">
                                            Record IDs
                                          </th>
                                          <td className="py-2 px-3 text-slate-700 font-mono break-all">
                                            {item.recordIds?.length
                                              ? item.recordIds.join(', ')
                                              : '—'}
                                            {item.count > (item.recordIds?.length || 0)
                                              ? ` (showing first ${item.recordIds.length} of ${item.count})`
                                              : ''}
                                          </td>
                                        </tr>
                                        <tr>
                                          <th className="py-2 px-3 font-semibold text-slate-600 bg-slate-100/60">
                                            Timestamps
                                          </th>
                                          <td className="py-2 px-3 text-slate-600">
                                            <span className="mr-4">
                                              <span className="font-medium text-slate-700">Oldest:</span>{' '}
                                              {item.oldestCreatedAt
                                                ? new Date(item.oldestCreatedAt).toLocaleString()
                                                : '—'}
                                            </span>
                                            <span>
                                              <span className="font-medium text-slate-700">Updated:</span>{' '}
                                              {item.newestUpdatedAt
                                                ? new Date(item.newestUpdatedAt).toLocaleString()
                                                : '—'}
                                            </span>
                                          </td>
                                        </tr>
                                      </tbody>
                                    </table>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* External Files */}
              {audit.externalFiles?.length > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 space-y-2">
                  <div className="text-xs font-semibold text-amber-900 flex items-center gap-1.5">
                    <FileWarning className="w-4 h-4 shrink-0" />
                    External Storage Files Requiring Cleanup ({audit.externalFiles.length})
                  </div>
                  <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
                    {audit.externalFiles.map((f, i) => (
                      <div
                        key={i}
                        className="text-[11px] text-slate-700 font-mono bg-white/80 rounded px-2.5 py-1 border border-amber-200/70 break-all"
                      >
                        [{f.source} #{f.recordId}] {f.storageKeyOrUrl}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : null}
        </div>

        {/* Fixed Footer */}
        <div className="shrink-0 px-5 sm:px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="w-full sm:w-auto"
          >
            Cancel
          </Button>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={runAudit}
              disabled={loading || !targetId}
              className="w-full sm:w-auto"
            >
              <RefreshCw className={`w-4 h-4 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh Audit
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={loading || Boolean(error) || !audit || blocked}
              onClick={() => {
                onOpenChange(false);
                onProceedToDelete?.(audit);
              }}
              className="w-full sm:w-auto"
            >
              <Trash2 className="w-4 h-4 mr-1.5" />
              {hasFailedChecks
                ? 'Audit Incomplete'
                : blocked
                  ? 'Deletion Blocked'
                  : 'Proceed to Hard Delete'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
