'use client';

import * as React from 'react';
import {
  CheckSquare,
  Edit3,
  History,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Users,
  X,
} from 'lucide-react';
import api from '../../../lib/api';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { Label } from '@/components/common/Label';
import { Badge } from '@/components/common/Badge';
import { toast } from '@/hooks/use-toast';
import {
  bulkManageEmployeeQuotas,
  captureError,
  loadEmployeeQuotas,
  loadQuotaHistory,
  manageEmployeeQuota,
} from './capture-api';

const formatIstDateTime = (val) => {
  if (!val) return 'Never';
  try {
    return new Date(val).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return String(val);
  }
};

export function EmployeeQuotaManagement() {
  const [rows, setRows] = React.useState([]);
  const [departments, setDepartments] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState('');
  const [departmentFilter, setDepartmentFilter] = React.useState('ALL');
  const [selectedIds, setSelectedIds] = React.useState([]);

  // Single or Bulk action modal state
  const [modal, setModal] = React.useState(null);
  const [submitting, setSubmitting] = React.useState(false);

  // History modal state
  const [historyModal, setHistoryModal] = React.useState(null);
  const [historyRows, setHistoryRows] = React.useState([]);
  const [historyLoading, setHistoryLoading] = React.useState(false);

  const fetchQuotas = React.useCallback(async () => {
    setLoading(true);
    try {
      const [quotaList, deptRes] = await Promise.all([
        loadEmployeeQuotas({
          ...(departmentFilter !== 'ALL' ? { departmentId: departmentFilter } : {}),
        }),
        api.get('/departments', { params: { limit: 100 } }).catch(() => ({ data: [] })),
      ]);
      setRows(quotaList);
      const deptList = Array.isArray(deptRes?.data)
        ? deptRes.data
        : Array.isArray(deptRes)
          ? deptRes
          : [];
      setDepartments(deptList);
    } catch (err) {
      toast.error(captureError(err) || 'Failed to load employee quotas');
    } finally {
      setLoading(false);
    }
  }, [departmentFilter]);

  React.useEffect(() => {
    fetchQuotas();
  }, [fetchQuotas]);

  const filteredRows = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        String(r.employeeName || '').toLowerCase().includes(q) ||
        String(r.employeeCode || '').toLowerCase().includes(q) ||
        String(r.departmentName || '').toLowerCase().includes(q),
    );
  }, [rows, search]);

  const allSelected =
    filteredRows.length > 0 &&
    filteredRows.every((r) => selectedIds.includes(r.employeeId));

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredRows.map((r) => r.employeeId));
    }
  };

  const toggleRow = (empId) => {
    setSelectedIds((prev) =>
      prev.includes(empId) ? prev.filter((id) => id !== empId) : [...prev, empId],
    );
  };

  const openHistory = async (empRow = null) => {
    setHistoryModal(
      empRow
        ? { title: `Quota History — ${empRow.employeeName} (${empRow.employeeCode})` }
        : { title: 'All Employee Quota History' },
    );
    setHistoryLoading(true);
    try {
      const list = await loadQuotaHistory(
        empRow ? { employeeId: empRow.employeeId } : {},
      );
      setHistoryRows(list);
    } catch (err) {
      toast.error(captureError(err) || 'Failed to load quota history');
      setHistoryRows([]);
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleConfirmAction = async (e) => {
    e.preventDefault();
    if (!modal) return;
    setSubmitting(true);
    try {
      const payload = {
        action: modal.action,
        ...(modal.action === 'INCREASE' ? { amount: Number(modal.amount) } : {}),
        ...(modal.action === 'EDIT' || modal.action === 'RESET_AND_ASSIGN'
          ? { assignedQuota: Number(modal.assignedQuota) }
          : {}),
        reason: modal.reason?.trim() || undefined,
      };

      if (modal.mode === 'SINGLE') {
        await manageEmployeeQuota(modal.row.employeeId, payload);
        toast.success(`Quota updated for ${modal.row.employeeName}`);
      } else {
        const bulkPayload = {
          ...payload,
          scope: modal.scope,
          ...(modal.scope === 'SELECTED' ? { employeeIds: selectedIds } : {}),
          ...(modal.scope === 'DEPARTMENT' ? { departmentId: Number(modal.departmentId) } : {}),
        };
        const res = await bulkManageEmployeeQuotas(bulkPayload);
        const count = res?.data?.processedCount ?? res?.processedCount ?? 0;
        toast.success(`Bulk quota action applied to ${count} employee(s)`);
        if (modal.scope === 'SELECTED') setSelectedIds([]);
      }
      setModal(null);
      fetchQuotas();
    } catch (err) {
      toast.error(captureError(err) || 'Quota update failed');
    } finally {
      setSubmitting(false);
    }
  };

  const openBulkModal = (action) => {
    const scope =
      selectedIds.length > 0
        ? 'SELECTED'
        : departmentFilter !== 'ALL'
          ? 'DEPARTMENT'
          : 'ALL';
    setModal({
      mode: 'BULK',
      scope,
      departmentId: departmentFilter !== 'ALL' ? departmentFilter : '',
      action,
      amount: 50,
      assignedQuota: 100,
      reason: '',
    });
  };

  const summary = React.useMemo(() => {
    const totalAssigned = rows.reduce((s, r) => s + Number(r.assignedQuota || 0), 0);
    const totalUsed = rows.reduce((s, r) => s + Number(r.usedQuota || 0), 0);
    const totalRemaining = rows.reduce((s, r) => s + Number(r.remainingQuota || 0), 0);
    const exhaustedCount = rows.filter((r) => Number(r.remainingQuota || 0) <= 0).length;
    return { totalAssigned, totalUsed, totalRemaining, exhaustedCount };
  }, [rows]);

  return (
    <div className="space-y-5">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Total Assigned Quota
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {summary.totalAssigned.toLocaleString()}
          </p>
          <p className="text-xs text-slate-500">{rows.length} active employees</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Total Used Quota
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {summary.totalUsed.toLocaleString()}
          </p>
          <p className="text-xs text-slate-500">Successful captures counted</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Available Remaining
          </p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">
            {summary.totalRemaining.toLocaleString()}
          </p>
          <p className="text-xs text-slate-500">Across all employees</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Exhausted Quotas
          </p>
          <p className="mt-1 text-2xl font-bold text-rose-600">{summary.exhaustedCount}</p>
          <p className="text-xs text-slate-500">Employees at 0 remaining</p>
        </div>
      </div>

      {/* Filters & Bulk Actions Toolbar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="size-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search employee name, ID or dept..."
                className="h-9 pl-8 w-64 text-xs"
              />
            </div>
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-700"
            >
              <option value="ALL">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={String(d.id)}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 text-xs gap-1.5"
              onClick={() => openHistory(null)}
            >
              <History className="size-3.5" />
              Audit History
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 text-xs gap-1.5"
              onClick={fetchQuotas}
              disabled={loading}
            >
              <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </div>

        {/* Bulk Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <Users className="size-4 text-[#173D30]" />
            <span>
              {selectedIds.length > 0 ? (
                <strong>{selectedIds.length} employee(s) selected</strong>
              ) : departmentFilter !== 'ALL' ? (
                <span>Bulk scope: Selected Department</span>
              ) : (
                <span>Bulk scope: All Eligible Employees ({rows.length})</span>
              )}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-8 text-xs gap-1 border-emerald-200 text-emerald-800 hover:bg-emerald-50"
              onClick={() => openBulkModal('INCREASE')}
            >
              <Plus className="size-3.5" />
              Bulk Increase
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-8 text-xs gap-1"
              onClick={() => openBulkModal('EDIT')}
            >
              <Edit3 className="size-3.5" />
              Bulk Edit Limit
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-8 text-xs gap-1 text-amber-800 border-amber-200 hover:bg-amber-50"
              onClick={() => openBulkModal('RESET')}
            >
              <RotateCcw className="size-3.5" />
              Bulk Reset Used
            </Button>
            <Button
              type="button"
              size="sm"
              className="h-8 text-xs gap-1 bg-[#173D30] text-white hover:bg-[#102b22]"
              onClick={() => openBulkModal('RESET_AND_ASSIGN')}
            >
              <CheckSquare className="size-3.5" />
              Bulk Reset &amp; Assign
            </Button>
          </div>
        </div>
      </div>

      {/* Employee Quota Table */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 w-10">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleSelectAll}
                    className="size-4 accent-[#173D30] cursor-pointer"
                  />
                </th>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3 text-right">Assigned</th>
                <th className="px-4 py-3 text-right">Used</th>
                <th className="px-4 py-3 text-right">Remaining</th>
                <th className="px-4 py-3 w-40">Utilization</th>
                <th className="px-4 py-3">Last Reset</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-slate-500">
                    Loading employee quotas...
                  </td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-slate-500">
                    No matching employees found.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => {
                  const pct = Math.min(100, Math.max(0, Number(row.utilizationPct || 0)));
                  const isExhausted = Number(row.remainingQuota || 0) <= 0;
                  return (
                    <tr key={row.employeeId} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(row.employeeId)}
                          onChange={() => toggleRow(row.employeeId)}
                          className="size-4 accent-[#173D30] cursor-pointer"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{row.employeeName}</div>
                        <div className="text-[11px] text-slate-500">{row.employeeCode}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{row.departmentName}</td>
                      <td className="px-4 py-3 text-right font-bold text-slate-900">
                        {row.assignedQuota}
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-slate-700">
                        {row.usedQuota}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Badge
                          className={
                            isExhausted
                              ? 'bg-rose-100 text-rose-800 text-[11px]'
                              : pct >= 80
                                ? 'bg-amber-100 text-amber-800 text-[11px]'
                                : 'bg-emerald-100 text-emerald-800 text-[11px]'
                          }
                        >
                          {row.remainingQuota}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="h-2 flex-1 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                isExhausted
                                  ? 'bg-rose-500'
                                  : pct >= 80
                                    ? 'bg-amber-500'
                                    : 'bg-emerald-600'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="text-[11px] font-semibold text-slate-700 w-10 text-right">
                            {pct.toFixed(0)}%
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                        {formatIstDateTime(row.lastResetAt)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-[11px] text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                          title="Increase Quota"
                          onClick={() =>
                            setModal({
                              mode: 'SINGLE',
                              row,
                              action: 'INCREASE',
                              amount: 50,
                              assignedQuota: row.assignedQuota,
                              reason: '',
                            })
                          }
                        >
                          +Quota
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-[11px]"
                          title="Edit Quota"
                          onClick={() =>
                            setModal({
                              mode: 'SINGLE',
                              row,
                              action: 'EDIT',
                              amount: 50,
                              assignedQuota: row.assignedQuota,
                              reason: '',
                            })
                          }
                        >
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-[11px] text-amber-700 border-amber-200 hover:bg-amber-50"
                          title="Reset Used Quota to 0"
                          onClick={() =>
                            setModal({
                              mode: 'SINGLE',
                              row,
                              action: 'RESET',
                              amount: 0,
                              assignedQuota: row.assignedQuota,
                              reason: '',
                            })
                          }
                        >
                          Reset
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-[11px]"
                          title="Reset & Assign New Quota"
                          onClick={() =>
                            setModal({
                              mode: 'SINGLE',
                              row,
                              action: 'RESET_AND_ASSIGN',
                              amount: 0,
                              assignedQuota: row.assignedQuota,
                              reason: '',
                            })
                          }
                        >
                          Reset+Set
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 w-7 p-0"
                          title="View History"
                          onClick={() => openHistory(row)}
                        >
                          <History className="size-3.5" />
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Individual / Bulk Quota Action Modal */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <form
            onSubmit={handleConfirmAction}
            className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-slate-900">
                {modal.action === 'INCREASE'
                  ? 'Increase Data Capture Quota'
                  : modal.action === 'EDIT'
                    ? 'Edit Assigned Quota Limit'
                    : modal.action === 'RESET'
                      ? 'Reset Used Quota to Zero'
                      : 'Reset Usage & Assign New Quota'}
              </h4>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="size-4" />
              </button>
            </div>

            {modal.mode === 'SINGLE' ? (
              <div className="rounded-xl bg-slate-50 p-3 text-xs space-y-1">
                <div className="font-semibold text-slate-900">
                  {modal.row.employeeName} ({modal.row.employeeCode})
                </div>
                <div className="text-slate-600">
                  Current Limit: <strong>{modal.row.assignedQuota}</strong> · Used:{' '}
                  <strong>{modal.row.usedQuota}</strong> · Remaining:{' '}
                  <strong>{modal.row.remainingQuota}</strong>
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-slate-50 p-3 text-xs space-y-2">
                <Label className="text-xs font-semibold text-slate-700">Bulk Target Scope</Label>
                <select
                  value={modal.scope}
                  onChange={(e) => setModal((m) => ({ ...m, scope: e.target.value }))}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                >
                  {selectedIds.length > 0 && (
                    <option value="SELECTED">
                      Selected Employees ({selectedIds.length})
                    </option>
                  )}
                  <option value="DEPARTMENT">Department-wise</option>
                  <option value="ALL">All Eligible Employees ({rows.length})</option>
                </select>
                {modal.scope === 'DEPARTMENT' && (
                  <select
                    required
                    value={modal.departmentId}
                    onChange={(e) => setModal((m) => ({ ...m, departmentId: e.target.value }))}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  >
                    <option value="">Choose Department...</option>
                    {departments.map((d) => (
                      <option key={d.id} value={String(d.id)}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}

            {modal.action === 'INCREASE' && (
              <div className="space-y-1">
                <Label className="text-xs">Additional Quota to Add *</Label>
                <Input
                  type="number"
                  min={1}
                  required
                  value={modal.amount}
                  onChange={(e) => setModal((m) => ({ ...m, amount: e.target.value }))}
                  className="h-9 text-xs"
                />
                {modal.mode === 'SINGLE' && (
                  <p className="text-[11px] text-emerald-700">
                    New Assigned Limit:{' '}
                    {Number(modal.row.assignedQuota) + (Number(modal.amount) || 0)} · New Remaining:{' '}
                    {Math.max(
                      Number(modal.row.assignedQuota) +
                        (Number(modal.amount) || 0) -
                        Number(modal.row.usedQuota),
                      0,
                    )}
                  </p>
                )}
              </div>
            )}

            {(modal.action === 'EDIT' || modal.action === 'RESET_AND_ASSIGN') && (
              <div className="space-y-1">
                <Label className="text-xs">New Assigned Quota Limit *</Label>
                <Input
                  type="number"
                  min={0}
                  required
                  value={modal.assignedQuota}
                  onChange={(e) => setModal((m) => ({ ...m, assignedQuota: e.target.value }))}
                  className="h-9 text-xs"
                />
                {modal.mode === 'SINGLE' && (
                  <p className="text-[11px] text-emerald-700">
                    {modal.action === 'RESET_AND_ASSIGN'
                      ? `Used resets to 0 · New Remaining: ${Number(modal.assignedQuota) || 0}`
                      : `New Remaining: ${Math.max((Number(modal.assignedQuota) || 0) - Number(modal.row.usedQuota), 0)}`}
                  </p>
                )}
              </div>
            )}

            {modal.action === 'RESET' && (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3">
                This will reset Used Quota to <strong>0</strong> while keeping the Assigned Quota
                limit unchanged. Existing captured leads and customers are preserved.
              </p>
            )}

            <div className="space-y-1">
              <Label className="text-xs">Reason / Audit Note</Label>
              <Input
                value={modal.reason}
                onChange={(e) => setModal((m) => ({ ...m, reason: e.target.value }))}
                placeholder="Optional reason for audit log"
                className="h-9 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setModal(null)}>
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={submitting}
                className="bg-[#173D30] text-white hover:bg-[#102b22]"
              >
                {submitting ? 'Applying...' : 'Confirm & Notify'}
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Quota History Modal */}
      {historyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h4 className="text-sm font-bold text-slate-900">{historyModal.title}</h4>
              <button
                type="button"
                onClick={() => setHistoryModal(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="divide-y divide-slate-100 max-h-[65vh] overflow-y-auto">
              {historyLoading ? (
                <div className="p-8 text-center text-xs text-slate-500">Loading history...</div>
              ) : historyRows.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">No quota history found.</div>
              ) : (
                historyRows.map((h) => (
                  <div
                    key={h.id}
                    className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs hover:bg-slate-50/70"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">{h.employeeName}</span>
                        <Badge className="bg-slate-100 text-slate-700 text-[10px]">
                          {h.action}
                        </Badge>
                      </div>
                      <div className="text-slate-600">
                        Limit: {h.previousQuota} → <strong>{h.newQuota}</strong> · Used:{' '}
                        {h.previousUsed} → <strong>{h.newUsed}</strong>
                        {h.reason ? ` · ${h.reason}` : ''}
                      </div>
                    </div>
                    <div className="text-right text-[11px] text-slate-400">
                      <div>{h.actorName || 'System'}</div>
                      <div className="font-mono">{formatIstDateTime(h.createdAt)}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
