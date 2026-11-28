'use client';

import * as React from 'react';
import {
  Award,
  Bell,
  CalendarClock,
  CheckCircle2,
  Clock,
  Coins,
  History,
  Mail,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  Target,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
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

// Targets are daily only; older weekly/monthly rows are kept as history and cannot be reactivated.
// Stored in UTC; show the Asia/Kolkata calendar day the target starts/ends on.
const istDate = (value) =>
  value ? new Date(value).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) : '';
const isRetiredTarget = (row) => String(row.periodType || 'DAILY').toUpperCase() !== 'DAILY';

export default function TelecallerTargetsPage() {
  const [assignments, setAssignments] = React.useState([]);
  const [metricCatalog, setMetricCatalog] = React.useState(METRICS);
  const [history, setHistory] = React.useState([]);
  const [employees, setEmployees] = React.useState([]);
  const [departments, setDepartments] = React.useState([]);
  const [activeTab, setActiveTab] = React.useState('assignments');
  const [assignmentSearch, setAssignmentSearch] = React.useState('');
  const [assignmentStatusFilter, setAssignmentStatusFilter] = React.useState('ALL');
  const [assignmentScopeFilter, setAssignmentScopeFilter] = React.useState('ALL');
  const [walletSummaries, setWalletSummaries] = React.useState([]);
  const [walletTransactions, setWalletTransactions] = React.useState([]);
  const [notificationHistory, setNotificationHistory] = React.useState([]);
  const [historySubTab, setHistorySubTab] = React.useState('audit');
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
      const [assignRes, histRes, polRes, empRes, deptRes, slabRes, wdRes, rewardPolicyRes, metricRes, walletRes, notifRes] = await Promise.all([
        api.get('/telecaller-targets/assignments', { params: { activeOnly: 'false' } }),
        api.get('/telecaller-targets/history'),
        api.get('/telecaller-targets/policy'),
        api.get('/employees', { params: { limit: 200 } }),
        api.get('/departments', { params: { limit: 100 } }).catch(() => ({ data: [] })),
        api.get('/telecaller-targets/rewards/slabs').catch(() => ({ data: [] })),
        api.get('/telecaller-targets/withdrawals').catch(() => ({ data: [] })),
        api.get('/telecaller-targets/reward-policies').catch(() => ({ data: [] })),
        api.get('/telecaller-targets/metrics').catch(() => ({ data: [] })),
        api.get('/telecaller-targets/wallets/summary').catch(() => ({ data: {} })),
        api.get('/telecaller-targets/notifications/history').catch(() => ({ data: [] })),
      ]);
      setAssignments(assignRes?.data || assignRes || []);
      setHistory(histRes?.data || histRes || []);
      if (polRes && typeof polRes === 'object') {
        setPolicy((prev) => ({ ...prev, ...polRes }));
      }
      applySlabs(slabRes);
      const wdList = Array.isArray(wdRes?.data) ? wdRes.data : Array.isArray(wdRes) ? wdRes : [];
      setWithdrawals(wdList);
      const walletData = walletRes?.data || walletRes || {};
      setWalletSummaries(Array.isArray(walletData.wallets) ? walletData.wallets : []);
      setWalletTransactions(Array.isArray(walletData.recentTransactions) ? walletData.recentTransactions : []);
      setNotificationHistory(Array.isArray(notifRes?.data) ? notifRes.data : Array.isArray(notifRes) ? notifRes : []);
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
        periodType: 'DAILY',
        targetValue: Number(form.targetValue),
        weightage: form.weightage !== '' ? Number(form.weightage) : undefined,
        effectiveDate: form.effectiveDate,
        expiryDate: form.expiryDate || undefined,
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

  const handleDeleteAssignment = async (row) => {
    const label = row.employee
      ? `${row.employee.firstName} ${row.employee.lastName} (${row.metricLabel})`
      : `Department #${row.departmentId} (${row.metricLabel})`;
    if (!window.confirm(`Delete target assignment for ${label}?`)) return;
    try {
      await api.delete(`/telecaller-targets/assignments/${row.id}`);
      toast.success('Target assignment deleted');
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Delete failed');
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

  const activeDailyCount = React.useMemo(
    () => assignments.filter((a) => a.isActive && !isRetiredTarget(a)).length,
    [assignments]
  );

  const pendingWithdrawals = React.useMemo(
    () => withdrawals.filter((w) => ['PENDING', 'APPROVED', 'PROCESSING'].includes(w.status)),
    [withdrawals]
  );

  const pendingWithdrawalAmount = React.useMemo(
    () => pendingWithdrawals.reduce((sum, w) => sum + Number(w.amount || 0), 0),
    [pendingWithdrawals]
  );

  const filteredAssignments = React.useMemo(() => {
    const q = assignmentSearch.trim().toLowerCase();
    return assignments.filter((row) => {
      if (assignmentStatusFilter === 'ACTIVE' && !row.isActive) return false;
      if (assignmentStatusFilter === 'INACTIVE' && row.isActive) return false;
      if (assignmentScopeFilter === 'EMPLOYEE' && !row.employee) return false;
      if (assignmentScopeFilter === 'DEPARTMENT' && row.employee) return false;
      if (!q) return true;
      const scopeName = row.employee
        ? `${row.employee.firstName || ''} ${row.employee.lastName || ''} ${row.employee.employeeCode || ''}`
        : `Department #${row.departmentId || ''}`;
      return (
        scopeName.toLowerCase().includes(q) ||
        String(row.metricLabel || '').toLowerCase().includes(q)
      );
    });
  }, [assignments, assignmentSearch, assignmentStatusFilter, assignmentScopeFilter]);

  const maxSlabPoints = React.useMemo(
    () => slabs.reduce((m, s) => Math.max(m, Number(s.rewardPoints) || 0), 0),
    [slabs]
  );

  const tabs = [
    { id: 'assignments', label: 'Target Assignments', icon: Target, count: assignments.length },
    { id: 'policy', label: 'Reward Policy & Slabs', icon: Award, count: slabs.length },
    { id: 'automation', label: '10 PM Automation & Templates', icon: Bell },
    { id: 'wallets', label: 'Employee Wallets & Credits', icon: Coins, count: walletSummaries.length },
    {
      id: 'withdrawals',
      label: 'Reward Withdrawals',
      icon: Wallet,
      count: withdrawals.length,
      highlight: pendingWithdrawals.length > 0 ? pendingWithdrawals.length : 0,
    },
    { id: 'history', label: 'Audit & Notifications', icon: History, count: history.length + notificationHistory.length },
  ];

  const renderPolicyScopeBar = () => (
    <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-xs font-semibold text-slate-700">Policy Scope:</span>
          <Select value={policyScope.type} onValueChange={(type) => setPolicyScope({ type, id: '' })}>
            <SelectTrigger className="h-9 w-44 bg-white text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="DEFAULT" className="text-xs">Default Policy</SelectItem>
              <SelectItem value="DEPARTMENT" className="text-xs">Department Policy</SelectItem>
              <SelectItem value="EMPLOYEE" className="text-xs">Employee Policy</SelectItem>
            </SelectContent>
          </Select>

          {policyScope.type !== 'DEFAULT' && (
            <Select
              value={policyScope.id}
              onValueChange={(id) => {
                setPolicyScope((s) => ({ ...s, id }));
                const p = rewardPolicies.find(
                  (x) => String(policyScope.type === 'EMPLOYEE' ? x.employeeId : x.departmentId) === id
                );
                if (p) setPolicy((v) => ({ ...v, ...p }));
              }}
            >
              <SelectTrigger className="h-9 w-60 bg-white text-xs">
                <SelectValue placeholder={policyScope.type === 'EMPLOYEE' ? 'Choose employee' : 'Choose department'} />
              </SelectTrigger>
              <SelectContent>
                {(policyScope.type === 'EMPLOYEE' ? employees : departments).map((x) => (
                  <SelectItem key={x.id} value={String(x.id)} className="text-xs">
                    {x.name || `${x.firstName || ''} ${x.lastName || ''}`.trim()}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        <span className="text-[11px] font-medium text-slate-500">
          Priority: Employee → Department → Default
        </span>
      </div>

      {policyScope.type === 'EMPLOYEE' && (
        <div className="pt-2 border-t border-slate-200/80 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label className="text-xs font-medium text-slate-700">
              Bulk Employee Policy (Ctrl/Cmd + Click to select multiple)
            </Label>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-8 bg-white text-xs"
              onClick={async () => {
                if (!bulkEmployeeIds.length) return toast.error('Choose employees for the bulk policy');
                try {
                  await api.post('/telecaller-targets/reward-policies/bulk', {
                    ...policy,
                    employeeIds: bulkEmployeeIds.map(Number),
                    effectiveDate: policy.rewardEffectiveDate || new Date().toISOString().slice(0, 10),
                  });
                  toast.success('Bulk employee reward policies saved');
                  loadAll();
                } catch (err) {
                  toast.error(err?.response?.data?.message || 'Bulk policy save failed');
                }
              }}
            >
              Apply Policy to Selected ({bulkEmployeeIds.length})
            </Button>
          </div>
          <select
            multiple
            value={bulkEmployeeIds}
            onChange={(e) => setBulkEmployeeIds(Array.from(e.target.selectedOptions).map((o) => o.value))}
            className="w-full min-h-20 rounded-lg border border-slate-300 bg-white p-2 text-xs"
          >
            {employees.map((x) => (
              <option key={x.id} value={x.id}>
                {x.employeeCode} · {x.firstName} {x.lastName}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Telecaller Target Management"
        description="Assign daily targets individually, in bulk, or department-wise. Each target applies automatically every working day until changed or deactivated."
        actions={
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={loadAll}
              disabled={loading}
              className="h-9 text-xs gap-1.5"
            >
              <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button
              size="sm"
              onClick={() => setDrawerOpen(true)}
              className="bg-brand hover:bg-primary-hover text-primary-foreground text-xs h-9 gap-1.5"
            >
              <Plus className="size-3.5" />
              Assign Target
            </Button>
          </div>
        }
      />

      {/* Executive KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs flex items-start justify-between">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Active Daily Targets</p>
            <p className="text-2xl font-bold text-slate-900">{activeDailyCount}</p>
            <p className="text-xs text-slate-500">{assignments.length} total assignments</p>
          </div>
          <div className="rounded-lg bg-emerald-50 p-2.5 text-[#107569]">
            <Target className="size-5" />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs flex items-start justify-between">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Daily Reward Slabs</p>
            <p className="text-2xl font-bold text-slate-900">{slabs.length}</p>
            <p className="text-xs text-slate-500">
              {slabs.length > 0 ? `Up to ${maxSlabPoints} pts / day` : 'No slabs saved yet'}
            </p>
          </div>
          <div className="rounded-lg bg-amber-50 p-2.5 text-amber-600">
            <Award className="size-5" />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs flex items-start justify-between">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Conversion &amp; Limits</p>
            <p className="text-2xl font-bold text-slate-900">
              {policy.pointsPerRupee ?? 10} pts = ₹{policy.conversionInrAmount ?? 1}
            </p>
            <p className="text-xs text-slate-500">
              Min ₹{policy.minWithdrawalAmount ?? 100} · Max ₹{policy.maxWithdrawalAmount ?? 50000}
            </p>
          </div>
          <div className="rounded-lg bg-sky-50 p-2.5 text-sky-600">
            <Coins className="size-5" />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs flex items-start justify-between">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Pending Withdrawals</p>
            <p className="text-2xl font-bold text-slate-900">{pendingWithdrawals.length}</p>
            <p className="text-xs text-slate-500">₹{pendingWithdrawalAmount.toFixed(0)} awaiting payout</p>
          </div>
          <div className="rounded-lg bg-indigo-50 p-2.5 text-indigo-600">
            <Wallet className="size-5" />
          </div>
        </div>
      </div>

      {/* Section Navigation Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-200">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-2.5 text-xs font-semibold transition ${
                isActive
                  ? 'border-[#107569] text-[#107569]'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon className="size-3.5" />
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    isActive ? 'bg-[#107569]/10 text-[#107569]' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {tab.count}
                </span>
              )}
              {tab.highlight > 0 && (
                <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                  {tab.highlight} pending
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Target Assignments */}
      {activeTab === 'assignments' && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Daily Target Assignments ({filteredAssignments.length})
              </h3>
              <p className="text-xs text-slate-500">
                Active daily targets repeat automatically every working day and reset counters at midnight IST.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="size-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={assignmentSearch}
                  onChange={(e) => setAssignmentSearch(e.target.value)}
                  placeholder="Search employee or metric..."
                  className="h-8 pl-8 w-52 text-xs"
                />
              </div>
              <select
                value={assignmentScopeFilter}
                onChange={(e) => setAssignmentScopeFilter(e.target.value)}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700"
              >
                <option value="ALL">All Scopes</option>
                <option value="EMPLOYEE">Employee</option>
                <option value="DEPARTMENT">Department</option>
              </select>
              <select
                value={assignmentStatusFilter}
                onChange={(e) => setAssignmentStatusFilter(e.target.value)}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700"
              >
                <option value="ALL">All Statuses</option>
                <option value="ACTIVE">Active Only</option>
                <option value="INACTIVE">Inactive Only</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Assignee</th>
                  <th className="px-4 py-3">Metric</th>
                  <th className="px-4 py-3">Period</th>
                  <th className="px-4 py-3 text-right">Daily Target</th>
                  <th className="px-4 py-3">Weightage</th>
                  <th className="px-4 py-3">Effective Range (IST)</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                      Loading targets...
                    </td>
                  </tr>
                ) : filteredAssignments.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                      No matching target assignments found.
                    </td>
                  </tr>
                ) : (
                  filteredAssignments.map((row) => {
                    const empName = row.employee
                      ? `${row.employee.firstName} ${row.employee.lastName}`
                      : `Department #${row.departmentId}`;
                    const initials = row.employee
                      ? `${row.employee.firstName?.[0] || ''}${row.employee.lastName?.[0] || ''}`.toUpperCase()
                      : 'DP';
                    return (
                      <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <div className="size-8 rounded-full bg-slate-100 text-slate-700 font-bold text-[11px] flex items-center justify-center shrink-0">
                              {initials}
                            </div>
                            <div>
                              <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                                <span>{empName}</span>
                                {row.isOverride && (
                                  <Badge className="bg-amber-100 text-amber-800 text-[10px]">Override</Badge>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {row.employee ? row.employee.employeeCode : 'Department-wide'}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-700 font-medium">{row.metricLabel}</td>
                        <td className="px-4 py-3">
                          {isRetiredTarget(row) ? (
                            <Badge className="bg-slate-100 text-slate-600 text-[10px]">
                              {String(row.periodType).charAt(0) + String(row.periodType).slice(1).toLowerCase()} (retired)
                            </Badge>
                          ) : (
                            <Badge className="bg-emerald-50 text-[#107569] border border-emerald-200 text-[10px]">
                              Daily
                            </Badge>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-slate-900 text-sm">
                          {row.targetValue}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {row.weightage != null ? `${row.weightage}%` : 'Equal'}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {istDate(row.effectiveDate)}
                          {row.expiryDate ? ` → ${istDate(row.expiryDate)}` : ' → until changed'}
                        </td>
                        <td className="px-4 py-3">
                          <Badge
                            className={
                              row.isActive
                                ? 'bg-emerald-100 text-emerald-800 text-[10px]'
                                : 'bg-slate-200 text-slate-600 text-[10px]'
                            }
                          >
                            {row.isActive ? 'Active' : 'Inactive'}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {(row.isActive || !isRetiredTarget(row)) && (
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-7 text-xs"
                                onClick={() => handleDeactivate(row)}
                              >
                                {row.isActive ? 'Deactivate' : 'Activate'}
                              </Button>
                            )}
                            <Button
                              variant="outline"
                              size="sm"
                              title="Delete assignment"
                              className="h-7 w-7 p-0 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                              onClick={() => handleDeleteAssignment(row)}
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: Reward Policy & Slabs */}
      {activeTab === 'policy' && (
        <div className="space-y-6">
          <form onSubmit={handleSavePolicy} className="rounded-xl border border-slate-200 bg-white p-5 space-y-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="rounded-lg bg-emerald-50 p-2 text-[#107569]">
                  <Settings2 className="size-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Shift, Leave &amp; Reward Policy</h3>
                  <p className="text-xs text-slate-500">
                    Configure leave/holiday exclusions, reward points conversion, and wallet withdrawal limits.
                  </p>
                </div>
              </div>
              <Button type="submit" size="sm" disabled={policySaving} className="bg-brand text-white text-xs h-9 px-4">
                {policySaving ? 'Saving...' : 'Save Policy'}
              </Button>
            </div>

            {renderPolicyScopeBar()}

            {/* Attendance & Leave Exclusions */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Attendance &amp; Leave Rules</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
                {[
                  ['adjustForHalfDayLeave', 'Adjust for Half-Day Leave'],
                  ['excludeFullDayLeave', 'Exclude Full-Day Leave'],
                  ['excludeHolidays', 'Exclude Public Holidays'],
                  ['excludeWeeklyOff', 'Exclude Weekly Offs'],
                  ['autoSendOnFinalPunchOut', 'Auto-Send on Punch-Out'],
                ].map(([key, label]) => (
                  <label
                    key={key}
                    className="flex items-center gap-2.5 rounded-lg border border-slate-200 p-3 cursor-pointer bg-slate-50/50 hover:bg-slate-50 transition"
                  >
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
            </div>

            {/* Reward Points & Conversion */}
            <div className="pt-3 border-t border-slate-200 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Reward Points &amp; Wallet Conversion
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
                <label className="flex items-center gap-2 rounded-lg border border-emerald-200 p-2.5 cursor-pointer bg-emerald-50/60 text-xs h-9">
                  <input
                    type="checkbox"
                    checked={policy.rewardsEnabled !== false}
                    onChange={(e) => setPolicy((p) => ({ ...p, rewardsEnabled: e.target.checked }))}
                    className="size-4 accent-[#107569]"
                  />
                  <span className="font-semibold text-slate-800">Enable Rewards</span>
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
                  <Label className="text-xs text-slate-600">Conversion INR (₹)</Label>
                  <Input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={policy.conversionInrAmount ?? 1}
                    onChange={(e) => setPolicy((p) => ({ ...p, conversionInrAmount: Number(e.target.value) }))}
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-slate-600">Eligibility Criteria</Label>
                  <Select
                    value={policy.rewardEligibilityMode || 'ALL_MANDATORY'}
                    onValueChange={(v) => setPolicy((p) => ({ ...p, rewardEligibilityMode: v }))}
                  >
                    <SelectTrigger className="h-9 text-xs w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL_MANDATORY" className="text-xs">100% All Mandatory</SelectItem>
                      <SelectItem value="CALL_TARGET_ONLY" className="text-xs">100% Call Target Only</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-slate-600">Effective Date</Label>
                  <Input
                    type="date"
                    value={policy.rewardEffectiveDate ? String(policy.rewardEffectiveDate).slice(0, 10) : ''}
                    onChange={(e) => setPolicy((p) => ({ ...p, rewardEffectiveDate: e.target.value }))}
                    className="h-9 text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Withdrawal Limits */}
            <div className="pt-3 border-t border-slate-200 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Withdrawal Limits &amp; Settlement Terms
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                <div className="space-y-1">
                  <Label className="text-xs text-slate-600">Min Withdrawal (₹)</Label>
                  <Input
                    type="number"
                    min={1}
                    value={policy.minWithdrawalAmount ?? 100}
                    onChange={(e) => setPolicy((p) => ({ ...p, minWithdrawalAmount: Number(e.target.value) }))}
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-slate-600">Max Withdrawal (₹)</Label>
                  <Input
                    type="number"
                    min={1}
                    value={policy.maxWithdrawalAmount ?? 50000}
                    onChange={(e) => setPolicy((p) => ({ ...p, maxWithdrawalAmount: Number(e.target.value) }))}
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label className="text-xs text-slate-600">Withdrawal Terms</Label>
                  <Input
                    value={policy.withdrawalTerms || ''}
                    onChange={(e) => setPolicy((p) => ({ ...p, withdrawalTerms: e.target.value }))}
                    placeholder="Withdrawal settlement terms shown to employees"
                    className="h-9 text-xs"
                  />
                </div>
              </div>
            </div>
          </form>

          {/* Daily Call Reward Points Slabs */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="rounded-lg bg-amber-50 p-2 text-amber-600">
                  <Award className="size-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Daily Call Reward Points Slabs</h3>
                  <p className="text-xs text-slate-500">
                    Each slab is a percentage of the employee&apos;s own daily call target (100% = target reached). No points are given until a slab is saved.
                  </p>
                  {legacySlabCount > 0 && (
                    <p className="mt-1 text-xs text-amber-700">
                      {legacySlabCount} older call-count slab(s) are no longer used. Saving here replaces them.
                    </p>
                  )}
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="text-xs h-8 gap-1"
                  onClick={() => setSlabs((prev) => [...prev, { label: '', thresholdPct: '', rewardPoints: '' }])}
                >
                  <Plus className="size-3.5" />
                  Add Slab
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={slabsSaving || (policyScope.type !== 'DEFAULT' && !policyScope.id)}
                  className="bg-brand text-white text-xs h-8 px-4"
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

            {slabs.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/50 py-8 text-center text-xs text-slate-500">
                No reward slabs configured for this scope. Click <strong>Add Slab</strong> to define % milestones.
              </div>
            ) : (
              <div className="space-y-2">
                <div className="hidden sm:grid sm:grid-cols-12 gap-3 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <div className="col-span-5">Slab Label (Optional)</div>
                  <div className="col-span-3">% of Daily Target</div>
                  <div className="col-span-3">Reward Points</div>
                  <div className="col-span-1 text-right">Remove</div>
                </div>
                {slabs.map((slab, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center rounded-lg border border-slate-200 p-2.5 bg-slate-50/50"
                  >
                    <div className="sm:col-span-5">
                      <Input
                        placeholder="e.g. Target Achieved (100%)"
                        value={slab.label || ''}
                        onChange={(e) =>
                          setSlabs((prev) => prev.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x)))
                        }
                        className="h-9 text-xs bg-white"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <Input
                        type="number"
                        min={1}
                        placeholder="e.g. 100"
                        value={slab.thresholdPct ?? ''}
                        onChange={(e) =>
                          setSlabs((prev) => prev.map((x, i) => (i === idx ? { ...x, thresholdPct: e.target.value } : x)))
                        }
                        className="h-9 text-xs bg-white"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <Input
                        type="number"
                        placeholder="Points"
                        value={slab.rewardPoints ?? ''}
                        onChange={(e) =>
                          setSlabs((prev) => prev.map((x, i) => (i === idx ? { ...x, rewardPoints: e.target.value } : x)))
                        }
                        className="h-9 text-xs bg-white"
                      />
                    </div>
                    <div className="sm:col-span-1 flex justify-end">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-9 w-9 p-0 text-rose-600 hover:bg-rose-50"
                        onClick={() => setSlabs((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: 10 PM Automation & Templates */}
      {activeTab === 'automation' && (
        <form onSubmit={handleSavePolicy} className="rounded-xl border border-slate-200 bg-white p-5 space-y-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="rounded-lg bg-indigo-50 p-2 text-indigo-600">
                <CalendarClock className="size-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">10:00 PM Scheduled Report &amp; Notification Channels</h3>
                <p className="text-xs text-slate-500">
                  Configure daily Asia/Kolkata dispatch time, Poor/Average/Good thresholds, channels, and full-width templates.
                </p>
              </div>
            </div>
            <Button type="submit" size="sm" disabled={policySaving} className="bg-brand text-white text-xs h-9 px-4">
              {policySaving ? 'Saving...' : 'Save Automation'}
            </Button>
          </div>

          {/* Schedule & Channels */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            {[
              ['emailEnabled', 'Email Channel (with PDF Report)', Mail],
              ['whatsappEnabled', 'WhatsApp Channel', MessageSquare],
              ['pushEnabled', 'Mobile Push Notification', Bell],
            ].map(([key, label, Icon]) => (
              <label
                key={key}
                className="flex items-center justify-between rounded-lg border border-slate-200 p-3 cursor-pointer bg-slate-50/60 hover:bg-slate-50"
              >
                <span className="flex items-center gap-2 font-semibold text-slate-700">
                  <Icon className="size-4 text-[#107569]" />
                  {label}
                </span>
                <input
                  type="checkbox"
                  checked={policy[key] !== false}
                  onChange={(e) => setPolicy((p) => ({ ...p, [key]: e.target.checked }))}
                  className="size-4 accent-[#107569]"
                />
              </label>
            ))}
          </div>

          {/* General Email Subject & Fallback WhatsApp Template */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-200">
            <div className="space-y-1">
              <Label className="text-xs text-slate-600">Email Subject Template</Label>
              <Input
                value={policy.emailSubjectTemplate || ''}
                onChange={(e) => setPolicy((p) => ({ ...p, emailSubjectTemplate: e.target.value }))}
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-slate-600">Default WhatsApp Template</Label>
              <Input
                placeholder="e.g. daily_telecaller_report"
                value={policy.whatsappTemplateName || ''}
                onChange={(e) => setPolicy((p) => ({ ...p, whatsappTemplateName: e.target.value }))}
                className="h-9 text-xs"
              />
            </div>
          </div>

          {/* Full-width Tiered Templates (Poor / Average / Good) — zero truncation */}
          <div className="space-y-3 pt-2 border-t border-slate-200">
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Performance Tier Templates (Poor / Average / Good)
              </h4>
              <p className="text-[11px] text-slate-500">
                Each performance tier has its own Email template, WhatsApp template, and Push Notification title.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3">
              {[
                {
                  tier: 'Poor Performance',
                  badgeClass: 'bg-rose-100 text-rose-800',
                  hint: `< ${policy.poorThresholdPct ?? 70}%`,
                  emailKey: 'emailTemplatePoor',
                  emailFallback: 'daily_performance_poor',
                  waKey: 'whatsappTemplatePoor',
                  waFallback: 'daily_performance_poor',
                  pushKey: 'pushTitlePoor',
                  pushFallback: '🚨 Poor Performance',
                },
                {
                  tier: 'Average Performance',
                  badgeClass: 'bg-amber-100 text-amber-800',
                  hint: `${policy.poorThresholdPct ?? 70}% – ${(policy.goodThresholdPct ?? 100) - 1}%`,
                  emailKey: 'emailTemplateAverage',
                  emailFallback: 'daily_performance_average',
                  waKey: 'whatsappTemplateAverage',
                  waFallback: 'daily_performance_average',
                  pushKey: 'pushTitleAverage',
                  pushFallback: '⭐ Average Performance',
                },
                {
                  tier: 'Good / Target Achieved',
                  badgeClass: 'bg-emerald-100 text-emerald-800',
                  hint: `≥ ${policy.goodThresholdPct ?? 100}%`,
                  emailKey: 'emailTemplateGood',
                  emailFallback: 'daily_performance_good',
                  waKey: 'whatsappTemplateGood',
                  waFallback: 'daily_performance_good',
                  pushKey: 'pushTitleGood',
                  pushFallback: '🏆 Target Achieved!',
                },
              ].map((row) => (
                <div key={row.tier} className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 space-y-2.5">
                  <div className="flex items-center gap-2">
                    <Badge className={`${row.badgeClass} text-[10px]`}>{row.tier}</Badge>
                    <span className="text-[11px] font-medium text-slate-500">{row.hint}</span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <Label className="text-[11px] text-slate-600">Email Template</Label>
                      <Input
                        value={policy[row.emailKey] || row.emailFallback}
                        onChange={(e) => setPolicy((p) => ({ ...p, [row.emailKey]: e.target.value }))}
                        className="h-9 bg-white text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px] text-slate-600">WhatsApp Template</Label>
                      <Input
                        value={policy[row.waKey] || row.waFallback}
                        onChange={(e) => setPolicy((p) => ({ ...p, [row.waKey]: e.target.value }))}
                        className="h-9 bg-white text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px] text-slate-600">Push Notification Title</Label>
                      <Input
                        value={policy[row.pushKey] || row.pushFallback}
                        onChange={(e) => setPolicy((p) => ({ ...p, [row.pushKey]: e.target.value }))}
                        className="h-9 bg-white text-xs"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </form>
      )}

      {/* TAB 4: Reward Withdrawals */}
      {activeTab === 'withdrawals' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Employee Reward Withdrawal Requests</h3>
              <p className="text-xs text-slate-500">
                Approve, reject (with reason), or mark paid (with payment reference). Reserved amounts are excluded from payroll.
              </p>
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

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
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
                            onClick={() =>
                              setWithdrawalAction({ type: 'MARK_PAID', row: w, paymentReference: '', adminRemarks: '' })
                            }
                          >
                            Mark Paid
                          </Button>
                        )}
                        {['PENDING', 'APPROVED', 'PROCESSING'].includes(w.status) && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-[11px] text-rose-600"
                            onClick={() =>
                              setWithdrawalAction({ type: 'REJECT', row: w, rejectionReason: '', adminRemarks: '' })
                            }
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
      )}

      {/* TAB 4B: Employee Wallets & Daily Credits */}
      {activeTab === 'wallets' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Employee-Wise Daily Wallet Credits &amp; Balances</h3>
                <p className="text-xs text-slate-500">
                  Live breakdown of today&apos;s credited rewards, available balance, reserved withdrawal amounts, paid withdrawals, and payroll-settled incentives.
                </p>
              </div>
              <Badge className="bg-emerald-50 text-[#107569] border border-emerald-200 text-[11px]">
                {walletSummaries.length} employees
              </Badge>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Employee</th>
                    <th className="px-4 py-3">Department</th>
                    <th className="px-4 py-3 text-right">Today Pts</th>
                    <th className="px-4 py-3 text-right">Today Credited</th>
                    <th className="px-4 py-3 text-right">Available</th>
                    <th className="px-4 py-3 text-right">Reserved</th>
                    <th className="px-4 py-3 text-right">Withdrawn</th>
                    <th className="px-4 py-3 text-right">Payroll Settled</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {walletSummaries.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                        No employee wallet records found.
                      </td>
                    </tr>
                  ) : (
                    walletSummaries.map((w) => (
                      <tr key={w.employeeId} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">{w.employeeName}</div>
                          <div className="text-[11px] text-slate-500">{w.employeeCode}</div>
                        </td>
                        <td className="px-4 py-3 text-slate-600">{w.department}</td>
                        <td className="px-4 py-3 text-right font-medium text-slate-700">+{w.todayPoints} pts</td>
                        <td className="px-4 py-3 text-right font-semibold text-emerald-700">
                          ₹{Number(w.todayCreditedAmount || 0).toFixed(2)}
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-slate-900">
                          ₹{Number(w.availableBalance || 0).toFixed(2)}
                        </td>
                        <td className="px-4 py-3 text-right text-amber-700">
                          ₹{Number(w.reservedAmount || 0).toFixed(2)}
                        </td>
                        <td className="px-4 py-3 text-right text-indigo-700">
                          ₹{Number(w.withdrawnAmount || 0).toFixed(2)}
                        </td>
                        <td className="px-4 py-3 text-right text-slate-600">
                          ₹{Number(w.payrollSettledAmount || 0).toFixed(2)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Recent Wallet Credit &amp; Withdrawal Ledger</h3>
              <Badge className="bg-slate-100 text-slate-700 text-[11px]">{walletTransactions.length} entries</Badge>
            </div>
            <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
              {walletTransactions.length === 0 ? (
                <div className="p-8 text-xs text-slate-500 text-center">No wallet transactions recorded yet.</div>
              ) : (
                walletTransactions.map((tx) => (
                  <div key={tx.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs hover:bg-slate-50/70">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">{tx.employeeName}</span>
                        <Badge className="bg-slate-100 text-slate-700 text-[10px]">{tx.type}</Badge>
                      </div>
                      <p className="text-slate-600">{tx.description}</p>
                    </div>
                    <div className="text-right">
                      <div className={`font-bold ${Number(tx.amount) >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                        {Number(tx.amount) >= 0 ? '+' : ''}₹{Number(tx.amount || 0).toFixed(2)}
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono">
                        {String(tx.createdAt).slice(0, 19).replace('T', ' ')}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: Audit & Notification History */}
      {activeTab === 'history' && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {historySubTab === 'audit' ? 'Target Modification Audit History' : 'Reward & Withdrawal Notification Delivery History'}
              </h3>
              <p className="text-xs text-slate-500">
                {historySubTab === 'audit'
                  ? 'Chronological log of target assignments, updates, and deactivations.'
                  : 'Push notifications dispatched for daily wallet credits, withdrawal status updates, and 10 PM reports.'}
              </p>
            </div>
            <div className="flex items-center gap-1.5 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setHistorySubTab('audit')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  historySubTab === 'audit' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Target Audit ({history.length})
              </button>
              <button
                type="button"
                onClick={() => setHistorySubTab('notifications')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  historySubTab === 'notifications' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Notifications ({notificationHistory.length})
              </button>
            </div>
          </div>
          <div className="divide-y divide-slate-100 max-h-[520px] overflow-y-auto">
            {historySubTab === 'audit' ? (
              history.length === 0 ? (
                <div className="p-8 text-xs text-slate-500 text-center">No history recorded yet.</div>
              ) : (
                history.slice(0, 50).map((h) => {
                  const action = String(h.action || '').toUpperCase();
                  const actionBadge =
                    action === 'CREATED'
                      ? 'bg-emerald-100 text-emerald-800'
                      : action === 'DEACTIVATED'
                        ? 'bg-rose-100 text-rose-800'
                        : 'bg-sky-100 text-sky-800';
                  return (
                    <div key={h.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs hover:bg-slate-50/70">
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono font-semibold text-slate-800">Assignment #{h.assignmentId}</span>
                        <Badge className={`${actionBadge} text-[10px]`}>{h.action}</Badge>
                        <span className="text-slate-600">{h.reason}</span>
                      </div>
                      <span className="text-[11px] text-slate-400 font-mono">
                        {String(h.createdAt).slice(0, 19).replace('T', ' ')}
                      </span>
                    </div>
                  );
                })
              )
            ) : notificationHistory.length === 0 ? (
              <div className="p-8 text-xs text-slate-500 text-center">No reward or withdrawal notifications dispatched yet.</div>
            ) : (
              notificationHistory.map((n) => (
                <div key={n.id} className="px-5 py-3 flex flex-wrap items-start justify-between gap-3 text-xs hover:bg-slate-50/70">
                  <div className="space-y-1 max-w-2xl">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-900">{n.title}</span>
                      <Badge className="bg-indigo-50 text-indigo-700 text-[10px]">{n.type}</Badge>
                    </div>
                    <p className="text-slate-600">{n.message || n.body}</p>
                  </div>
                  <span className="text-[11px] text-slate-400 font-mono whitespace-nowrap">
                    {String(n.createdAt).slice(0, 19).replace('T', ' ')}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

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

        <DrawerFormField label="Period">
          <div className="flex h-9 items-center rounded-md border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700">
            Daily (Applies automatically every working day until changed or deactivated)
          </div>
        </DrawerFormField>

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
    </div>
  );
}
