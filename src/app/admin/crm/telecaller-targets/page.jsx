'use client';

import * as React from 'react';
import api from '../../../../../lib/api';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { Label } from '@/components/common/Label';
import { Badge } from '@/components/common/Badge';
import { FormDrawer, DrawerFormField } from '@/components/common/drawers/FormDrawer';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/common/Select';
import { toast } from '@/hooks/use-toast';

const METRICS = [
  { key: 'OUTGOING_CALLS', label: 'Total Outgoing Calls' },
  { key: 'CONNECTED_CALLS', label: 'Connected Calls' },
  { key: 'FOLLOW_UPS_COMPLETED', label: 'Follow-ups Completed' },
  { key: 'NEW_LEADS_CREATED', label: 'New Leads Created' },
  { key: 'VISITS_SCHEDULED', label: 'Visits Scheduled' },
  { key: 'VISITS_COMPLETED', label: 'Visits Completed' },
  { key: 'PROPOSALS_SENT', label: 'Proposals Sent' },
  { key: 'LEADS_WON', label: 'Leads Converted / Won' },
];

export default function TelecallerTargetsPage() {
  const [assignments, setAssignments] = React.useState([]);
  const [metricCatalog, setMetricCatalog] = React.useState(METRICS);
  const [history, setHistory] = React.useState([]);
  const [employees, setEmployees] = React.useState([]);
  const [departments, setDepartments] = React.useState([]);
  const [activeTab, setActiveTab] = React.useState('targets');
  const [withdrawals, setWithdrawals] = React.useState([]);
  const [withdrawalStatusFilter, setWithdrawalStatusFilter] = React.useState('ALL');
  const [withdrawalAction, setWithdrawalAction] = React.useState(null);
  const [withdrawalSubmitting, setWithdrawalSubmitting] = React.useState(false);
  const [policy, setPolicy] = React.useState({
    adjustForHalfDayLeave: true,
    excludeFullDayLeave: true,
    excludeHolidays: true,
    excludeWeeklyOff: true,
    autoSendOnFinalPunchOut: true,
    emailSubjectTemplate: 'Daily Performance Report - {{employeeName}} ({{reportDate}})',
    whatsappTemplateName: '',
    whatsappLanguageCode: 'en_US',
    maxRetryAttempts: 3,
    connectedStageId: null,
    inquiryStageId: null,
    visitStageId: null,
    rewardsEnabled: true,
    rewardPointsPerDay: 100,
    pointsPerRupee: 10,
    conversionInrAmount: 1,
    rewardEligibilityMode: 'ALL_MANDATORY',
    rewardEffectiveDate: '',
  });
  const [policyScope, setPolicyScope] = React.useState({ type: 'DEFAULT', id: '' });
  const [rewardPolicies, setRewardPolicies] = React.useState([]);
  const [bulkEmployeeIds, setBulkEmployeeIds] = React.useState([]);
  const [slabs, setSlabs] = React.useState([]);
  const [legacySlabCount, setLegacySlabCount] = React.useState(0);
  const [leadStages, setLeadStages] = React.useState([]);
  const [slabsSaving, setSlabsSaving] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [policySaving, setPolicySaving] = React.useState(false);
  const [assignScope, setAssignScope] = React.useState('INDIVIDUAL'); // INDIVIDUAL | BULK | DEPARTMENT
  const [form, setForm] = React.useState({
    employeeId: '',
    employeeIds: [],
    departmentId: '',
    metricKey: 'OUTGOING_CALLS',
    customMetricKey: '',
    customMetricLabel: '',
    periodType: 'DAILY',
    targetValue: 30,
    weightage: '',
    effectiveDate: new Date().toISOString().slice(0, 10),
    expiryDate: '',
    recurrence: 'RECURRING',
    isOverride: false,
    notes: '',
  });

  const applySlabs = React.useCallback((res) => {
    const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
    setSlabs(list.filter((s) => Number(s.thresholdPct) > 0));
    setLegacySlabCount(list.filter((s) => !(Number(s.thresholdPct) > 0)).length);
  }, []);

  React.useEffect(() => {
    api
      .get('/leads/stages')
      .then((res) => {
        const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
        setLeadStages(list.filter((st) => st && st.isActive !== false));
      })
      .catch(() => setLeadStages([]));
  }, []);

  const loadAll = React.useCallback(async () => {
    setLoading(true);
    try {
      const [assignRes, histRes, polRes, empRes, deptRes, slabRes, wdRes, rewardPolicyRes, metricRes] = await Promise.all([
        api.get('/telecaller-targets/assignments', { params: { activeOnly: 'false' } }),
        api.get('/telecaller-targets/history'),
        api.get('/telecaller-targets/policy'),
        api.get('/employees', { params: { limit: 200 } }),
        api.get('/departments', { params: { limit: 100 } }).catch(() => ({ data: [] })),
        api.get('/telecaller-targets/rewards/slabs').catch(() => ({ data: [] })),
        api.get('/telecaller-targets/withdrawals').catch(() => ({ data: [] })),
        api.get('/telecaller-targets/reward-policies').catch(() => ({ data: [] })),
        api.get('/telecaller-targets/metrics').catch(() => ({ data: [] })),
      ]);
      setAssignments(assignRes?.data || assignRes || []);
      setHistory(histRes?.data || histRes || []);
      if (polRes && typeof polRes === 'object') {
        setPolicy((prev) => ({ ...prev, ...polRes }));
      }
      applySlabs(slabRes);
      const wdList = Array.isArray(wdRes?.data) ? wdRes.data : Array.isArray(wdRes) ? wdRes : [];
      setWithdrawals(wdList);
      setRewardPolicies(Array.isArray(rewardPolicyRes?.data) ? rewardPolicyRes.data : Array.isArray(rewardPolicyRes) ? rewardPolicyRes : []);
      const metricList = Array.isArray(metricRes?.data) ? metricRes.data : Array.isArray(metricRes) ? metricRes : [];
      if (metricList.length) setMetricCatalog(metricList);
      const empList = Array.isArray(empRes?.data) ? empRes.data : Array.isArray(empRes) ? empRes : [];
      setEmployees(empList);
      const deptList = Array.isArray(deptRes?.data) ? deptRes.data : Array.isArray(deptRes) ? deptRes : [];
      setDepartments(deptList);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to load telecaller targets');
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    const params = policyScope.type === 'EMPLOYEE' && policyScope.id
      ? { employeeId: Number(policyScope.id) }
      : policyScope.type === 'DEPARTMENT' && policyScope.id
        ? { departmentId: Number(policyScope.id) }
        : {};
    if (policyScope.type !== 'DEFAULT' && !policyScope.id) { setSlabs([]); return; }
    api.get('/telecaller-targets/rewards/slabs', { params }).then(applySlabs).catch(() => applySlabs([]));
    if (policyScope.type === 'DEFAULT') {
      const row = rewardPolicies.find((p) => p.employeeId == null && p.departmentId == null);
      if (row) setPolicy((v) => ({ ...v, ...row }));
    } else if (policyScope.id) {
      const row = rewardPolicies.find((p) => String(policyScope.type === 'EMPLOYEE' ? p.employeeId : p.departmentId) === policyScope.id);
      if (row) setPolicy((v) => ({ ...v, ...row }));
    }
  }, [policyScope, rewardPolicies]);

  React.useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    try {
      const metricKey = form.metricKey === 'CUSTOM' ? form.customMetricKey.trim().toUpperCase() : form.metricKey;
      if (!metricKey) {
        toast.error('Please select or enter a metric key');
        return;
      }
      const payload = {
        metricKey,
        metricLabel: form.metricKey === 'CUSTOM' ? form.customMetricLabel.trim() || metricKey : undefined,
        periodType: form.periodType,
        targetValue: Number(form.targetValue),
        weightage: form.weightage !== '' ? Number(form.weightage) : undefined,
        effectiveDate: form.effectiveDate,
        expiryDate: form.expiryDate || undefined,
        recurrence: form.recurrence,
        isOverride: form.isOverride,
        notes: form.notes || undefined,
      };
      if (assignScope === 'INDIVIDUAL') {
        payload.employeeId = Number(form.employeeId);
      } else if (assignScope === 'BULK') {
        payload.employeeIds = form.employeeIds.map(Number);
      } else {
        payload.departmentId = Number(form.departmentId);
      }
      await api.post('/telecaller-targets/assignments', payload);
      toast.success('Target assigned successfully');
      setDrawerOpen(false);
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to assign target');
    }
  };

  const handleDeactivate = async (row) => {
    try {
      await api.patch(`/telecaller-targets/assignments/${row.id}`, {
        isActive: !row.isActive,
        reason: row.isActive ? 'Deactivated by admin' : 'Reactivated by admin',
      });
      toast.success(row.isActive ? 'Target deactivated' : 'Target reactivated');
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Update failed');
    }
  };

  const handleSavePolicy = async (e) => {
    e.preventDefault();
    setPolicySaving(true);
    try {
      const { id, customerId, createdAt, updatedAt, employee, department, employeeId, departmentId, ...fields } = policy;
      const body = Object.fromEntries(
        Object.entries(fields).map(([key, value]) => [key, value === '' ? null : value]),
      );
      if (policyScope.type === 'DEFAULT') {
        await api.put('/telecaller-targets/policy', body);
      } else {
        // Overrides change rewards only; report and stage settings stay company-wide.
        const { connectedStageId, inquiryStageId, visitStageId, ...rewardFields } = body;
        await api.put('/telecaller-targets/reward-policies', {
          ...rewardFields,
          employeeId: policyScope.type === 'EMPLOYEE' ? Number(policyScope.id) : undefined,
          departmentId: policyScope.type === 'DEPARTMENT' ? Number(policyScope.id) : undefined,
        });
      }
      toast.success('Target & report automation policy saved');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to save policy');
    } finally {
      setPolicySaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Telecaller Target Management"
        description="Assign daily, weekly, and monthly targets individually, in bulk, or department-wise with weightage and shift/leave rules."
        actions={
          <Button size="sm" onClick={() => setDrawerOpen(true)} className="bg-brand hover:bg-primary-hover text-primary-foreground text-xs h-9">
            Assign Target
          </Button>
        }
      />

      {/* Section Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab('targets')}
          className={`border-b-2 px-4 py-2 text-xs font-semibold transition ${
            activeTab === 'targets' ? 'border-[#107569] text-[#107569]' : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Targets &amp; Policy
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('withdrawals')}
          className={`border-b-2 px-4 py-2 text-xs font-semibold transition ${
            activeTab === 'withdrawals' ? 'border-[#107569] text-[#107569]' : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Reward Withdrawals ({withdrawals.length})
        </button>
      </div>

      {activeTab === 'withdrawals' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Employee Reward Withdrawal Requests</h3>
              <p className="text-xs text-slate-500">Approve, reject (with reason), or mark paid (with payment reference). Reserved amounts are excluded from payroll.</p>
            </div>
            <select
              value={withdrawalStatusFilter}
              onChange={(e) => setWithdrawalStatusFilter(e.target.value)}
              className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-800"
            >
              <option value="ALL">All Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="PROCESSING">Processing</option>
              <option value="PAID">Paid</option>
              <option value="REJECTED">Rejected</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Request ID</th>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Request Date</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3 text-right">Points</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Remarks / Ref</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {withdrawals
                  .filter((w) => withdrawalStatusFilter === 'ALL' || w.status === withdrawalStatusFilter)
                  .map((w) => (
                    <tr key={w.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono font-semibold text-slate-900">{w.requestCode}</td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">
                          {w.employee ? `${w.employee.firstName} ${w.employee.lastName}` : `Emp #${w.employeeId}`}
                        </div>
                        <div className="text-[11px] text-slate-500">{w.employee?.employeeCode || ''}</div>
                      </td>
                      <td className="px-4 py-3">{w.employee?.department?.name || '-'}</td>
                      <td className="px-4 py-3">{w.createdAt ? new Date(w.createdAt).toLocaleDateString() : '-'}</td>
                      <td className="px-4 py-3 text-right font-bold text-slate-900">₹{Number(w.amount || 0).toFixed(2)}</td>
                      <td className="px-4 py-3 text-right">{w.equivalentPoints} pts</td>
                      <td className="px-4 py-3">
                        <div>{w.paymentMethod}</div>
                        {w.upiId && <div className="text-[11px] text-slate-500">{w.upiId}</div>}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          className={
                            w.status === 'PAID'
                              ? 'bg-emerald-100 text-emerald-800 text-[10px]'
                              : w.status === 'APPROVED' || w.status === 'PROCESSING'
                                ? 'bg-indigo-100 text-indigo-800 text-[10px]'
                                : w.status === 'REJECTED' || w.status === 'CANCELLED'
                                  ? 'bg-rose-100 text-rose-800 text-[10px]'
                                  : 'bg-amber-100 text-amber-800 text-[10px]'
                          }
                        >
                          {w.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 max-w-[180px] truncate">
                        {w.paymentReference ? `Ref: ${w.paymentReference}` : w.rejectionReason || w.adminRemarks || '-'}
                      </td>
                      <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                        {w.status === 'PENDING' && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-[11px]"
                            onClick={() => setWithdrawalAction({ type: 'APPROVE', row: w, adminRemarks: '' })}
                          >
                            Approve
                          </Button>
                        )}
                        {(w.status === 'APPROVED' || w.status === 'PROCESSING') && (
                          <Button
                            size="sm"
                            className="h-7 bg-emerald-700 text-white text-[11px]"
                            onClick={() => setWithdrawalAction({ type: 'MARK_PAID', row: w, paymentReference: '', adminRemarks: '' })}
                          >
                            Mark Paid
                          </Button>
                        )}
                        {['PENDING', 'APPROVED', 'PROCESSING'].includes(w.status) && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-[11px] text-rose-600"
                            onClick={() => setWithdrawalAction({ type: 'REJECT', row: w, rejectionReason: '', adminRemarks: '' })}
                          >
                            Reject
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                {withdrawals.filter((w) => withdrawalStatusFilter === 'ALL' || w.status === withdrawalStatusFilter).length === 0 && (
                  <tr>
                    <td colSpan={10} className="px-4 py-10 text-center text-slate-500">
                      No withdrawal requests found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {withdrawalAction && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    setWithdrawalSubmitting(true);
                    const id = withdrawalAction.row.id;
                    if (withdrawalAction.type === 'APPROVE') {
                      await api.post(`/telecaller-targets/withdrawals/${id}/approve`, {
                        adminRemarks: withdrawalAction.adminRemarks,
                      });
                      toast.success('Withdrawal approved');
                    } else if (withdrawalAction.type === 'REJECT') {
                      await api.post(`/telecaller-targets/withdrawals/${id}/reject`, {
                        rejectionReason: withdrawalAction.rejectionReason,
                        adminRemarks: withdrawalAction.adminRemarks,
                      });
                      toast.success('Withdrawal rejected and balance restored');
                    } else if (withdrawalAction.type === 'MARK_PAID') {
                      await api.post(`/telecaller-targets/withdrawals/${id}/mark-paid`, {
                        paymentReference: withdrawalAction.paymentReference,
                        adminRemarks: withdrawalAction.adminRemarks,
                      });
                      toast.success('Withdrawal marked as paid');
                    }
                    setWithdrawalAction(null);
                    loadAll();
                  } catch (err) {
                    toast.error(err?.response?.data?.message || 'Action failed');
                  } finally {
                    setWithdrawalSubmitting(false);
                  }
                }}
                className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl space-y-4"
              >
                <h4 className="text-sm font-bold text-slate-900">
                  {withdrawalAction.type === 'APPROVE'
                    ? `Approve ${withdrawalAction.row.requestCode}`
                    : withdrawalAction.type === 'REJECT'
                      ? `Reject ${withdrawalAction.row.requestCode}`
                      : `Mark Paid ${withdrawalAction.row.requestCode}`}
                </h4>
                {withdrawalAction.type === 'REJECT' && (
                  <div className="space-y-1">
                    <Label className="text-xs">Rejection Reason *</Label>
                    <Input
                      required
                      value={withdrawalAction.rejectionReason}
                      onChange={(e) => setWithdrawalAction((a) => ({ ...a, rejectionReason: e.target.value }))}
                      placeholder="Enter reason for rejection"
                      className="h-9 text-xs"
                    />
                  </div>
                )}
                {withdrawalAction.type === 'MARK_PAID' && (
                  <div className="space-y-1">
                    <Label className="text-xs">Payment Reference / UTR *</Label>
                    <Input
                      required
                      value={withdrawalAction.paymentReference}
                      onChange={(e) => setWithdrawalAction((a) => ({ ...a, paymentReference: e.target.value }))}
                      placeholder="e.g. UTR1234567890"
                      className="h-9 text-xs"
                    />
                  </div>
                )}
                <div className="space-y-1">
                  <Label className="text-xs">Admin Remarks</Label>
                  <Input
                    value={withdrawalAction.adminRemarks}
                    onChange={(e) => setWithdrawalAction((a) => ({ ...a, adminRemarks: e.target.value }))}
                    placeholder="Optional remarks"
                    className="h-9 text-xs"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => setWithdrawalAction(null)}>
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" disabled={withdrawalSubmitting} className="bg-brand text-white">
                    {withdrawalSubmitting ? 'Saving...' : 'Confirm'}
                  </Button>
                </div>
              </form>
            </div>
          )}
        </div>
      ) : (
        <>

      {/* Policy & Automation Settings */}
      <form onSubmit={handleSavePolicy} className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Shift, Leave & Daily Report Automation Policy</h3>
            <p className="text-xs text-slate-500">Configure half-day proportional adjustment, holiday exclusions, and Email/WhatsApp report templates.</p>
          </div>
          <Button type="submit" size="sm" disabled={policySaving} className="bg-brand text-white text-xs h-8">
            {policySaving ? 'Saving...' : 'Save Policy'}
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-lg bg-slate-50 p-3">
          <Select value={policyScope.type} onValueChange={(type) => { setPolicyScope({ type, id: '' }); }}>
            <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="DEFAULT">Default policy</SelectItem><SelectItem value="DEPARTMENT">Department policy</SelectItem><SelectItem value="EMPLOYEE">Employee policy</SelectItem></SelectContent>
          </Select>
          {policyScope.type !== 'DEFAULT' && <Select value={policyScope.id} onValueChange={(id) => { setPolicyScope((s) => ({ ...s, id })); const p = rewardPolicies.find((x) => String(s.type === 'EMPLOYEE' ? x.employeeId : x.departmentId) === id); if (p) setPolicy((v) => ({ ...v, ...p })); }}>
            <SelectTrigger className="h-9 text-xs"><SelectValue placeholder={policyScope.type === 'EMPLOYEE' ? 'Choose employee' : 'Choose department'} /></SelectTrigger>
            <SelectContent>{(policyScope.type === 'EMPLOYEE' ? employees : departments).map((x) => <SelectItem key={x.id} value={String(x.id)}>{x.name || `${x.firstName || ''} ${x.lastName || ''}`.trim()}</SelectItem>)}</SelectContent>
          </Select>}
          {policyScope.type === 'EMPLOYEE' && <div className="sm:col-span-3 space-y-2">
            <Label className="text-xs">Bulk employee policy (select multiple)</Label>
            <select multiple value={bulkEmployeeIds} onChange={(e) => setBulkEmployeeIds(Array.from(e.target.selectedOptions).map((o) => o.value))} className="w-full min-h-20 rounded border border-slate-300 bg-white p-2 text-xs">
              {employees.map((x) => <option key={x.id} value={x.id}>{x.employeeCode} · {x.firstName} {x.lastName}</option>)}
            </select>
            <Button type="button" size="sm" variant="outline" onClick={async () => { if (!bulkEmployeeIds.length) return toast.error('Choose employees for the bulk policy'); try { await api.post('/telecaller-targets/reward-policies/bulk', { ...policy, employeeIds: bulkEmployeeIds.map(Number), effectiveDate: policy.rewardEffectiveDate || new Date().toISOString().slice(0, 10) }); toast.success('Bulk employee reward policies saved'); loadAll(); } catch (err) { toast.error(err?.response?.data?.message || 'Bulk policy save failed'); } }}>Apply policy to selected employees</Button>
          </div>}
          <div className="text-[11px] text-slate-500 self-center">Employee policy → department → default.</div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          {[
            ['adjustForHalfDayLeave', 'Adjust for Half-Day Leave'],
            ['excludeFullDayLeave', 'Exclude Full-Day Leave'],
            ['excludeHolidays', 'Exclude Public Holidays'],
            ['excludeWeeklyOff', 'Exclude Weekly Offs'],
            ['autoSendOnFinalPunchOut', 'Auto-Send on Final Punch-Out'],
          ].map(([key, label]) => (
            <label key={key} className="flex items-center gap-2 rounded-lg border border-slate-200 p-2.5 cursor-pointer bg-slate-50/50">
              <input
                type="checkbox"
                checked={Boolean(policy[key])}
                onChange={(e) => setPolicy((p) => ({ ...p, [key]: e.target.checked }))}
                className="size-4 accent-[#107569]"
              />
              <span className="font-medium text-slate-700">{label}</span>
            </label>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          <div className="space-y-1 md:col-span-2">
            <Label className="text-xs text-slate-600">Email Subject Template</Label>
            <Input
              value={policy.emailSubjectTemplate || ''}
              onChange={(e) => setPolicy((p) => ({ ...p, emailSubjectTemplate: e.target.value }))}
              className="h-9 text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-slate-600">WhatsApp Template</Label>
            <Input
              placeholder="e.g. daily_telecaller_report"
              value={policy.whatsappTemplateName || ''}
              onChange={(e) => setPolicy((p) => ({ ...p, whatsappTemplateName: e.target.value }))}
              className="h-9 text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-slate-600">Connected Calls stage</Label>
            <select
              value={policy.connectedStageId ?? ''}
              disabled={policyScope.type !== 'DEFAULT'}
              onChange={(e) => setPolicy((p) => ({ ...p, connectedStageId: e.target.value ? Number(e.target.value) : null }))}
              className="h-9 w-full rounded-md border border-slate-200 bg-white px-2 text-xs disabled:opacity-60"
            >
              <option value="">Not counted</option>
              {leadStages.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-slate-600">Today's Inquiries stage</Label>
            <select
              value={policy.inquiryStageId ?? ''}
              disabled={policyScope.type !== 'DEFAULT'}
              onChange={(e) => setPolicy((p) => ({ ...p, inquiryStageId: e.target.value ? Number(e.target.value) : null }))}
              className="h-9 w-full rounded-md border border-slate-200 bg-white px-2 text-xs disabled:opacity-60"
            >
              <option value="">Not counted</option>
              {leadStages.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-slate-600">Today's Visits stage</Label>
            <select
              value={policy.visitStageId ?? ''}
              disabled={policyScope.type !== 'DEFAULT'}
              onChange={(e) => setPolicy((p) => ({ ...p, visitStageId: e.target.value ? Number(e.target.value) : null }))}
              className="h-9 w-full rounded-md border border-slate-200 bg-white px-2 text-xs disabled:opacity-60"
            >
              <option value="">Not counted</option>
              {leadStages.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-slate-600">Max Auto-Retries</Label>
            <Input
              type="number"
              min={1}
              max={10}
              value={policy.maxRetryAttempts ?? 3}
              onChange={(e) => setPolicy((p) => ({ ...p, maxRetryAttempts: Number(e.target.value) }))}
              className="h-9 text-xs"
            />
          </div>
        </div>

        {/* Reward Points & Salary Incentive Configuration */}
        <div className="pt-2 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <label className="flex items-center gap-2 rounded-lg border border-slate-200 p-2.5 cursor-pointer bg-emerald-50/50 text-xs h-9">
            <input
              type="checkbox"
              checked={policy.rewardsEnabled !== false}
              onChange={(e) => setPolicy((p) => ({ ...p, rewardsEnabled: e.target.checked }))}
              className="size-4 accent-[#107569]"
            />
            <span className="font-semibold text-slate-800">Enable Reward System</span>
          </label>
          <div className="space-y-1">
            <Label className="text-xs text-slate-600">Points for 100% Target</Label>
            <Input
              type="number"
              min={0}
              value={policy.rewardPointsPerDay ?? 100}
              onChange={(e) => setPolicy((p) => ({ ...p, rewardPointsPerDay: Number(e.target.value) }))}
              className="h-9 text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-slate-600">Conversion Points</Label>
            <Input
              type="number"
              step="0.5"
              min={0.0001}
              value={policy.pointsPerRupee ?? 10}
              onChange={(e) => setPolicy((p) => ({ ...p, pointsPerRupee: Number(e.target.value) }))}
              className="h-9 text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-slate-600">Conversion INR Amount</Label>
            <Input type="number" min="0.01" step="0.01" value={policy.conversionInrAmount ?? 1} onChange={(e) => setPolicy((p) => ({ ...p, conversionInrAmount: Number(e.target.value) }))} className="h-9 text-xs" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-slate-600">Eligibility Criteria</Label>
            <Select
              value={policy.rewardEligibilityMode || 'ALL_MANDATORY'}
              onValueChange={(v) => setPolicy((p) => ({ ...p, rewardEligibilityMode: v }))}
            >
              <SelectTrigger className="h-9 text-xs w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL_MANDATORY" className="text-xs">100% All Mandatory Targets</SelectItem>
                <SelectItem value="CALL_TARGET_ONLY" className="text-xs">100% Call Target Only</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-slate-600">Reward Effective Date</Label>
            <Input
              type="date"
              value={policy.rewardEffectiveDate ? String(policy.rewardEffectiveDate).slice(0, 10) : ''}
              onChange={(e) => setPolicy((p) => ({ ...p, rewardEffectiveDate: e.target.value }))}
              className="h-9 text-xs"
            />
          </div>
        </div>

        {/* 10:00 PM Scheduled Performance Report & Multi-Channel Notification Config */}
        <div className="pt-3 border-t border-slate-200 space-y-3">
          <div>
            <h4 className="text-xs font-bold text-slate-900">10:00 PM Scheduled Report, Classification & Notification Channels</h4>
            <p className="text-[11px] text-slate-500">Configure daily Asia/Kolkata delivery time, Poor/Average/Good thresholds, channel toggles, and templates.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end text-xs">
            <div className="space-y-1">
              <Label className="text-xs text-slate-600">Delivery Time (IST)</Label>
              <Input
                type="time"
                value={policy.reportDeliveryTime || '22:00'}
                onChange={(e) => setPolicy((p) => ({ ...p, reportDeliveryTime: e.target.value }))}
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-slate-600">Poor Below (%)</Label>
              <Input
                type="number"
                min={0}
                max={99}
                value={policy.poorThresholdPct ?? 70}
                onChange={(e) => setPolicy((p) => ({ ...p, poorThresholdPct: Number(e.target.value) }))}
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-slate-600">Good At/Above (%)</Label>
              <Input
                type="number"
                min={1}
                value={policy.goodThresholdPct ?? 100}
                onChange={(e) => setPolicy((p) => ({ ...p, goodThresholdPct: Number(e.target.value) }))}
                className="h-9 text-xs"
              />
            </div>
            {[
              ['emailEnabled', 'Email Channel'],
              ['whatsappEnabled', 'WhatsApp Channel'],
              ['pushEnabled', 'Push Channel'],
            ].map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 rounded-lg border border-slate-200 p-2.5 cursor-pointer bg-slate-50/50 h-9">
                <input
                  type="checkbox"
                  checked={policy[key] !== false}
                  onChange={(e) => setPolicy((p) => ({ ...p, [key]: e.target.checked }))}
                  className="size-4 accent-[#107569]"
                />
                <span className="font-medium text-slate-700">{label}</span>
              </label>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="space-y-1">
              <Label className="text-xs text-slate-600">Email Template (Poor / Avg / Good)</Label>
              <div className="grid grid-cols-3 gap-1.5">
                <Input value={policy.emailTemplatePoor || 'daily_performance_poor'} onChange={(e) => setPolicy((p) => ({ ...p, emailTemplatePoor: e.target.value }))} className="h-8 text-[11px]" placeholder="Poor" />
                <Input value={policy.emailTemplateAverage || 'daily_performance_average'} onChange={(e) => setPolicy((p) => ({ ...p, emailTemplateAverage: e.target.value }))} className="h-8 text-[11px]" placeholder="Average" />
                <Input value={policy.emailTemplateGood || 'daily_performance_good'} onChange={(e) => setPolicy((p) => ({ ...p, emailTemplateGood: e.target.value }))} className="h-8 text-[11px]" placeholder="Good" />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-slate-600">WhatsApp Template (Poor / Avg / Good)</Label>
              <div className="grid grid-cols-3 gap-1.5">
                <Input value={policy.whatsappTemplatePoor || 'daily_performance_poor'} onChange={(e) => setPolicy((p) => ({ ...p, whatsappTemplatePoor: e.target.value }))} className="h-8 text-[11px]" placeholder="Poor" />
                <Input value={policy.whatsappTemplateAverage || 'daily_performance_average'} onChange={(e) => setPolicy((p) => ({ ...p, whatsappTemplateAverage: e.target.value }))} className="h-8 text-[11px]" placeholder="Average" />
                <Input value={policy.whatsappTemplateGood || 'daily_performance_good'} onChange={(e) => setPolicy((p) => ({ ...p, whatsappTemplateGood: e.target.value }))} className="h-8 text-[11px]" placeholder="Good" />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-slate-600">Push Titles (Poor / Avg / Good)</Label>
              <div className="grid grid-cols-3 gap-1.5">
                <Input value={policy.pushTitlePoor || '🚨 Poor Performance'} onChange={(e) => setPolicy((p) => ({ ...p, pushTitlePoor: e.target.value }))} className="h-8 text-[11px]" />
                <Input value={policy.pushTitleAverage || '⭐ Average Performance'} onChange={(e) => setPolicy((p) => ({ ...p, pushTitleAverage: e.target.value }))} className="h-8 text-[11px]" />
                <Input value={policy.pushTitleGood || '🏆 Target Achieved!'} onChange={(e) => setPolicy((p) => ({ ...p, pushTitleGood: e.target.value }))} className="h-8 text-[11px]" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-200 text-xs">
            <div className="space-y-1">
              <Label className="text-xs text-slate-600">Min Withdrawal (₹)</Label>
              <Input
                type="number"
                min={1}
                value={policy.minWithdrawalAmount ?? 100}
                onChange={(e) => setPolicy((p) => ({ ...p, minWithdrawalAmount: Number(e.target.value) }))}
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-slate-600">Max Withdrawal (₹)</Label>
              <Input
                type="number"
                min={1}
                value={policy.maxWithdrawalAmount ?? 50000}
                onChange={(e) => setPolicy((p) => ({ ...p, maxWithdrawalAmount: Number(e.target.value) }))}
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label className="text-xs text-slate-600">Withdrawal Terms</Label>
              <Input
                value={policy.withdrawalTerms || ''}
                onChange={(e) => setPolicy((p) => ({ ...p, withdrawalTerms: e.target.value }))}
                placeholder="Withdrawal settlement terms shown to employees"
                className="h-8 text-xs"
              />
            </div>
          </div>
        </div>
      </form>

      {/* Daily Call Reward Slabs */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Daily Call Reward Points Slabs</h3>
            <p className="text-xs text-slate-500">
              Each slab is a percentage of the employee's own daily call target (100% = target reached). No points are given until a slab is saved.
            </p>
            {legacySlabCount > 0 && (
              <p className="mt-1 text-xs text-amber-700">
                {legacySlabCount} older call-count slab(s) are no longer used. Saving here replaces them.
              </p>
            )}
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="text-xs h-8"
              onClick={() => setSlabs((prev) => [...prev, { label: '', thresholdPct: '', rewardPoints: '' }])}
            >
              Add Slab
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={slabsSaving || (policyScope.type !== 'DEFAULT' && !policyScope.id)}
              className="bg-brand text-white text-xs h-8"
              onClick={async () => {
                setSlabsSaving(true);
                try {
                  await api.put('/telecaller-targets/rewards/slabs', {
                    employeeId: policyScope.type === 'EMPLOYEE' ? Number(policyScope.id) : undefined,
                    departmentId: policyScope.type === 'DEPARTMENT' ? Number(policyScope.id) : undefined,
                    slabs: slabs.map((s, idx) => ({
                      label: s.label || undefined,
                      thresholdPct: Number(s.thresholdPct),
                      rewardPoints: Number(s.rewardPoints) || 0,
                      sortOrder: idx + 1,
                    })),
                  });
                  toast.success('Reward slabs saved');
                  loadAll();
                } catch (err) {
                  toast.error(err?.response?.data?.message || 'Failed to save reward slabs');
                } finally {
                  setSlabsSaving(false);
                }
              }}
            >
              {slabsSaving ? 'Saving...' : 'Save Slabs'}
            </Button>
          </div>
        </div>
        <div className="space-y-2">
          {slabs.map((slab, idx) => (
            <div key={idx} className="grid grid-cols-1 sm:grid-cols-5 gap-2 items-center rounded-lg border border-slate-200 p-2.5 bg-slate-50/50">
              <Input
                placeholder="Label (optional)"
                value={slab.label || ''}
                onChange={(e) => setSlabs((prev) => prev.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x)))}
                className="h-8 text-xs bg-white sm:col-span-2"
              />
              <Input
                type="number"
                min={1}
                placeholder="% of target (e.g. 100)"
                value={slab.thresholdPct ?? ''}
                onChange={(e) => setSlabs((prev) => prev.map((x, i) => (i === idx ? { ...x, thresholdPct: e.target.value } : x)))}
                className="h-8 text-xs bg-white sm:col-span-2"
              />
              <div className="flex gap-1.5">
                <Input
                  type="number"
                  placeholder="Points"
                  value={slab.rewardPoints ?? ''}
                  onChange={(e) => setSlabs((prev) => prev.map((x, i) => (i === idx ? { ...x, rewardPoints: e.target.value } : x)))}
                  className="h-8 text-xs bg-white"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs text-rose-600"
                  onClick={() => setSlabs((prev) => prev.filter((_, i) => i !== idx))}
                >
                  ×
                </Button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Active & Historical Target Assignments */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">Target Assignments ({assignments.length})</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Scope</th>
                <th className="px-4 py-3">Metric</th>
                <th className="px-4 py-3">Period</th>
                <th className="px-4 py-3">Target</th>
                <th className="px-4 py-3">Weightage</th>
                <th className="px-4 py-3">Effective</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-slate-500">Loading targets...</td></tr>
              ) : assignments.length === 0 ? (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-slate-500">No targets configured yet.</td></tr>
              ) : (
                assignments.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-medium text-slate-800">
                      {row.employee
                        ? `${row.employee.firstName} ${row.employee.lastName} (${row.employee.employeeCode})`
                        : `Department #${row.departmentId}`}
                      {row.isOverride && <Badge className="ml-2 bg-amber-100 text-amber-800 text-[10px]">Override</Badge>}
                    </td>
                    <td className="px-4 py-3">{row.metricLabel}</td>
                    <td className="px-4 py-3">{row.periodType} ({row.recurrence})</td>
                    <td className="px-4 py-3 font-bold">{row.targetValue}</td>
                    <td className="px-4 py-3">{row.weightage != null ? `${row.weightage}%` : 'Equal'}</td>
                    <td className="px-4 py-3">
                      {String(row.effectiveDate).slice(0, 10)}
                      {row.expiryDate ? ` → ${String(row.expiryDate).slice(0, 10)}` : ''}
                    </td>
                    <td className="px-4 py-3">
                      <Badge className={row.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}>
                        {row.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => handleDeactivate(row)}>
                        {row.isActive ? 'Deactivate' : 'Activate'}
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modification History */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h3 className="text-sm font-bold text-slate-900">Target Modification Audit History</h3>
        </div>
        <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
          {history.length === 0 ? (
            <div className="p-4 text-xs text-slate-500 text-center">No history recorded yet.</div>
          ) : (
            history.slice(0, 20).map((h) => (
              <div key={h.id} className="px-4 py-2.5 flex items-center justify-between text-xs">
                <div>
                  <span className="font-semibold text-slate-800">Assignment #{h.assignmentId}</span>{' '}
                  <Badge className="ml-1 bg-slate-100 text-slate-700 text-[10px]">{h.action}</Badge>
                  <span className="ml-2 text-slate-500">{h.reason}</span>
                </div>
                <span className="text-slate-400">{String(h.createdAt).slice(0, 19).replace('T', ' ')}</span>
              </div>
            ))
          )}
        </div>
      </div>

      <FormDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        title="Assign Telecaller Target"
        description="Assign targets individually, in bulk, or to a department."
        onSubmit={handleAssignSubmit}
        submitLabel="Save Target"
        size="standard"
      >
        <DrawerFormField label="Assignment Scope" required>
          <Select value={assignScope} onValueChange={setAssignScope}>
            <SelectTrigger className="h-9 text-xs w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="INDIVIDUAL" className="text-xs">Individual Employee</SelectItem>
              <SelectItem value="BULK" className="text-xs">Bulk Employees</SelectItem>
              <SelectItem value="DEPARTMENT" className="text-xs">Department-wise</SelectItem>
            </SelectContent>
          </Select>
        </DrawerFormField>

        {assignScope === 'INDIVIDUAL' && (
          <DrawerFormField label="Employee" required>
            <Select value={form.employeeId} onValueChange={(v) => setForm((f) => ({ ...f, employeeId: v }))}>
              <SelectTrigger className="h-9 text-xs w-full"><SelectValue placeholder="Select employee" /></SelectTrigger>
              <SelectContent>
                {employees.map((e) => (
                  <SelectItem key={e.id} value={String(e.id)} className="text-xs">
                    {e.firstName} {e.lastName} ({e.employeeCode})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </DrawerFormField>
        )}

        {assignScope === 'BULK' && (
          <DrawerFormField label="Select Employees (Ctrl/Cmd + Click)" required>
            <select
              multiple
              className="w-full rounded-md border border-slate-200 p-2 text-xs h-28"
              value={form.employeeIds}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  employeeIds: Array.from(e.target.selectedOptions).map((o) => o.value),
                }))
              }
            >
              {employees.map((e) => (
                <option key={e.id} value={String(e.id)}>
                  {e.firstName} {e.lastName} ({e.employeeCode})
                </option>
              ))}
            </select>
          </DrawerFormField>
        )}

        {assignScope === 'DEPARTMENT' && (
          <DrawerFormField label="Department" required>
            <Select value={form.departmentId} onValueChange={(v) => setForm((f) => ({ ...f, departmentId: v }))}>
              <SelectTrigger className="h-9 text-xs w-full"><SelectValue placeholder="Select department" /></SelectTrigger>
              <SelectContent>
                {departments.map((d) => (
                  <SelectItem key={d.id} value={String(d.id)} className="text-xs">{d.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </DrawerFormField>
        )}

        <DrawerFormField label="Target Metric" required>
          <Select value={form.metricKey} onValueChange={(v) => setForm((f) => ({ ...f, metricKey: v }))}>
            <SelectTrigger className="h-9 text-xs w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              {metricCatalog.map((m) => (
                <SelectItem key={m.key} value={m.key} className="text-xs">{m.label}</SelectItem>
              ))}
              <SelectItem value="CUSTOM" className="text-xs">Custom CRM Metric</SelectItem>
            </SelectContent>
          </Select>
        </DrawerFormField>

        {form.metricKey === 'CUSTOM' && (
          <div className="grid grid-cols-2 gap-3">
            <DrawerFormField label="Metric Key" required>
              <Input value={form.customMetricKey} onChange={(e) => setForm((f) => ({ ...f, customMetricKey: e.target.value }))} placeholder="DEMO_BOOKED" className="h-9 text-xs" />
            </DrawerFormField>
            <DrawerFormField label="Metric Label" required>
              <Input value={form.customMetricLabel} onChange={(e) => setForm((f) => ({ ...f, customMetricLabel: e.target.value }))} placeholder="Demos Booked" className="h-9 text-xs" />
            </DrawerFormField>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <DrawerFormField label="Period" required>
            <Select value={form.periodType} onValueChange={(v) => setForm((f) => ({ ...f, periodType: v }))}>
              <SelectTrigger className="h-9 text-xs w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="DAILY" className="text-xs">Daily</SelectItem>
                <SelectItem value="WEEKLY" className="text-xs">Weekly</SelectItem>
                <SelectItem value="MONTHLY" className="text-xs">Monthly</SelectItem>
              </SelectContent>
            </Select>
          </DrawerFormField>
          <DrawerFormField label="Recurrence" required>
            <Select value={form.recurrence} onValueChange={(v) => setForm((f) => ({ ...f, recurrence: v }))}>
              <SelectTrigger className="h-9 text-xs w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="RECURRING" className="text-xs">Recurring</SelectItem>
                <SelectItem value="ONE_TIME" className="text-xs">One-Time</SelectItem>
              </SelectContent>
            </Select>
          </DrawerFormField>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <DrawerFormField label="Target Quantity" required>
            <Input type="number" min={1} value={form.targetValue} onChange={(e) => setForm((f) => ({ ...f, targetValue: Number(e.target.value) }))} className="h-9 text-xs" />
          </DrawerFormField>
          <DrawerFormField label="Weightage % (Optional)">
            <Input type="number" min={0} max={100} placeholder="Equal if empty" value={form.weightage} onChange={(e) => setForm((f) => ({ ...f, weightage: e.target.value }))} className="h-9 text-xs" />
          </DrawerFormField>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <DrawerFormField label="Effective Date" required>
            <Input type="date" value={form.effectiveDate} onChange={(e) => setForm((f) => ({ ...f, effectiveDate: e.target.value }))} className="h-9 text-xs" />
          </DrawerFormField>
          <DrawerFormField label="Expiry Date (Optional)">
            <Input type="date" value={form.expiryDate} onChange={(e) => setForm((f) => ({ ...f, expiryDate: e.target.value }))} className="h-9 text-xs" />
          </DrawerFormField>
        </div>

        <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
          <input type="checkbox" checked={form.isOverride} onChange={(e) => setForm((f) => ({ ...f, isOverride: e.target.checked }))} className="size-4 accent-[#107569]" />
          <span>Employee-Specific Override (takes precedence over department target)</span>
        </label>

        <DrawerFormField label="Notes">
          <Input value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} className="h-9 text-xs" />
        </DrawerFormField>
      </FormDrawer>
        </>
      )}
    </div>
  );
}
