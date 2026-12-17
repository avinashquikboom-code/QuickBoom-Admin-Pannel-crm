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
  ShieldAlert,
  Trash2,
} from 'lucide-react';

const GROUP_LABELS = {
  CRM_DATA: 'CRM Data',
  CUSTOMER_ACCOUNT_DATA: 'Customer Account Data',
  POS_DATA: 'POS Data',
  SUBSCRIPTION_DATA: 'Subscription Data',
  PAYMENT_INVOICE_DATA: 'Payment and Invoice Data',
  CALENDAR_DATA: 'Calendar Data',
  DOCUMENTS_ATTACHMENTS: 'Documents and Attachments',
  AUTHENTICATION_DATA: 'Authentication Data',
};

const POLICY_BADGES = {
  DELETE: { label: 'Eligible for Delete', cls: 'bg-red-50 text-red-700 border-red-200' },
  CLEANUP_EXTERNAL_FILE: { label: 'File Cleanup', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  RETAIN_DETACH: { label: 'Retained (Detached)', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  MARK_LEAD_DELETED: { label: 'Marked LEAD_DELETED', cls: 'bg-slate-100 text-slate-700 border-slate-200' },
  BLOCKED_OR_REVIEW: { label: 'Blocked / Review', cls: 'bg-red-100 text-red-800 border-red-300' },
};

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
  const [audit, setAudit] = React.useState(null);
  const [expandedRows, setExpandedRows] = React.useState({});

  React.useEffect(() => {
    if (!open || !targetId) {
      setAudit(null);
      setError('');
      setExpandedRows({});
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError('');
    const req =
      targetType === 'CUSTOMER'
        ? getCustomerDataAudit(targetId)
        : getLeadDataAudit(targetId);

    req
      .then((data) => {
        if (!cancelled) setAudit(data);
      })
      .catch((err) => {
        if (!cancelled) setError(crmError(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, targetType, targetId]);

  const toggleRow = (key) =>
    setExpandedRows((prev) => ({ ...prev, [key]: !prev[key] }));

  const summary = audit?.summary || {};
  const blocked = Number(summary.blockingCount || 0) > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[88vh] flex flex-col p-0 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-start justify-between gap-4">
          <div>
            <DialogTitle className="text-lg font-semibold text-slate-900 flex items-center gap-2">
              <Database className="w-5 h-5 text-emerald-700" />
              Data Dependency Audit & Hard Delete Preview
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-600 mt-1">
              Read-only database audit for{' '}
              <span className="font-semibold text-slate-800">
                {audit?.target?.name || targetName || `${targetType} #${targetId}`}
              </span>{' '}
              ({targetType} #{targetId}). No records are modified while viewing this preview.
            </DialogDescription>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center text-slate-500 gap-2">
              <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
              <span className="text-sm">Inspecting database tables and foreign key dependencies...</span>
            </div>
          ) : error ? (
            <div className="p-4 rounded-lg border border-red-200 bg-red-50 text-red-700 text-sm flex items-start gap-2">
              <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">Could not complete data audit</div>
                <div>{error}</div>
              </div>
            </div>
          ) : audit ? (
            <>
              {/* Summary Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div className="rounded-lg border border-slate-200 p-3 bg-white">
                  <div className="text-[11px] uppercase font-medium text-slate-500">Total Records</div>
                  <div className="text-xl font-bold text-slate-900 mt-0.5">{summary.totalRecordsFound ?? 0}</div>
                </div>
                <div className="rounded-lg border border-red-200 p-3 bg-red-50/40">
                  <div className="text-[11px] uppercase font-medium text-red-700">Eligible to Delete</div>
                  <div className="text-xl font-bold text-red-700 mt-0.5">{summary.eligibleForDeletionCount ?? 0}</div>
                </div>
                <div className="rounded-lg border border-blue-200 p-3 bg-blue-50/40">
                  <div className="text-[11px] uppercase font-medium text-blue-700">Retained (Policy)</div>
                  <div className="text-xl font-bold text-blue-700 mt-0.5">{summary.retainedCount ?? 0}</div>
                </div>
                <div className="rounded-lg border border-amber-200 p-3 bg-amber-50/40">
                  <div className="text-[11px] uppercase font-medium text-amber-800">External Files</div>
                  <div className="text-xl font-bold text-amber-800 mt-0.5">{summary.externalFilesCount ?? 0}</div>
                </div>
                <div className={`rounded-lg border p-3 ${blocked ? 'border-red-300 bg-red-50' : 'border-emerald-200 bg-emerald-50/50'}`}>
                  <div className={`text-[11px] uppercase font-medium ${blocked ? 'text-red-800' : 'text-emerald-800'}`}>
                    Audit Status
                  </div>
                  <div className={`text-sm font-bold mt-1 flex items-center gap-1 ${blocked ? 'text-red-800' : 'text-emerald-800'}`}>
                    {blocked ? <ShieldAlert className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
                    {summary.status || 'SAFE_TO_DELETE'}
                  </div>
                </div>
              </div>

              {/* Blocking Dependencies */}
              {audit.blockingDependencies?.length > 0 && (
                <div className="rounded-lg border border-red-300 bg-red-50 p-3.5 space-y-2">
                  <div className="text-sm font-semibold text-red-900 flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4" />
                    Blocking Dependencies ({audit.blockingDependencies.length})
                  </div>
                  {audit.blockingDependencies.map((b, i) => (
                    <div key={i} className="text-xs text-red-800 bg-white/80 rounded px-3 py-2 border border-red-200">
                      <span className="font-semibold">[{b.code}]</span> {b.message}
                    </div>
                  ))}
                </div>
              )}

              {/* Shared / Duplicate Email Conflicts */}
              {audit.sharedConflicts?.length > 0 && (
                <div className="rounded-lg border border-amber-300 bg-amber-50 p-3.5 space-y-2">
                  <div className="text-sm font-semibold text-amber-900 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" />
                    Shared / Duplicate Account References ({audit.sharedConflicts.length})
                  </div>
                  {audit.sharedConflicts.map((c, i) => (
                    <div key={i} className="text-xs text-amber-900 bg-white/80 rounded px-3 py-2 border border-amber-200">
                      {c.message}
                    </div>
                  ))}
                </div>
              )}

              {/* Grouped Table Breakdown */}
              <div className="space-y-3">
                {Object.entries(GROUP_LABELS).map(([groupKey, groupTitle]) => {
                  const items = (audit.groups?.[groupKey] || []).filter((it) => it.count > 0);
                  const groupCount = items.reduce((s, it) => s + it.count, 0);
                  return (
                    <div key={groupKey} className="rounded-lg border border-slate-200 bg-white overflow-hidden">
                      <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                        <span className="text-sm font-semibold text-slate-800">{groupTitle}</span>
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
                          {groupCount} record{groupCount === 1 ? '' : 's'}
                        </span>
                      </div>
                      {items.length === 0 ? (
                        <div className="px-4 py-2.5 text-xs text-slate-400">No linked records found in this group.</div>
                      ) : (
                        <div className="divide-y divide-slate-100">
                          {items.map((item) => {
                            const rowKey = `${groupKey}:${item.tableName}`;
                            const isExpanded = Boolean(expandedRows[rowKey]);
                            const badge = POLICY_BADGES[item.actionPolicy] || POLICY_BADGES.DELETE;
                            return (
                              <div key={rowKey} className="px-4 py-2.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() => toggleRow(rowKey)}
                                    className="flex items-center gap-1.5 text-left text-xs font-semibold text-slate-800 hover:text-emerald-700"
                                  >
                                    {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                                    <span>{item.module}</span>
                                    <span className="text-slate-400 font-normal">({item.tableName})</span>
                                  </button>
                                  <div className="flex items-center gap-2">
                                    <span className={`text-[11px] font-medium px-2 py-0.5 rounded border ${badge.cls}`}>
                                      {badge.label}
                                    </span>
                                    <span className="text-xs font-bold text-slate-900 min-w-[24px] text-right">
                                      {item.count}
                                    </span>
                                  </div>
                                </div>
                                {isExpanded && (
                                  <div className="mt-2 pl-5 text-[11px] text-slate-600 space-y-1 bg-slate-50 rounded p-2 border border-slate-100">
                                    <div><span className="font-semibold">Policy:</span> {item.reason}</div>
                                    <div><span className="font-semibold">Relationship:</span> {item.relationshipType} ({item.ownership})</div>
                                    <div>
                                      <span className="font-semibold">Record IDs:</span>{' '}
                                      {item.recordIds?.length ? item.recordIds.join(', ') : '—'}
                                      {item.count > (item.recordIds?.length || 0) ? ` (showing first ${item.recordIds.length} of ${item.count})` : ''}
                                    </div>
                                    <div className="flex flex-wrap gap-4">
                                      <span><span className="font-semibold">Oldest Created:</span> {item.oldestCreatedAt ? new Date(item.oldestCreatedAt).toLocaleString() : '—'}</span>
                                      <span><span className="font-semibold">Last Updated:</span> {item.newestUpdatedAt ? new Date(item.newestUpdatedAt).toLocaleString() : '—'}</span>
                                    </div>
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
                <div className="rounded-lg border border-amber-200 bg-amber-50/40 p-3.5 space-y-1.5">
                  <div className="text-xs font-semibold text-amber-900 flex items-center gap-1.5">
                    <FileWarning className="w-4 h-4" />
                    External Storage Files Requiring Cleanup ({audit.externalFiles.length})
                  </div>
                  <div className="max-h-32 overflow-y-auto space-y-1">
                    {audit.externalFiles.map((f, i) => (
                      <div key={i} className="text-[11px] text-slate-700 font-mono truncate">
                        [{f.source} #{f.recordId}] {f.storageKeyOrUrl}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : null}
        </div>

        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={loading || Boolean(error) || !audit || blocked}
            onClick={() => {
              onOpenChange(false);
              onProceedToDelete?.(audit);
            }}
          >
            <Trash2 className="w-4 h-4 mr-1.5" />
            {blocked ? 'Deletion Blocked' : 'Proceed to Hard Delete'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
