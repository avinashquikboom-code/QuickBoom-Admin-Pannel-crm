'use client';

import * as React from 'react';
import {
  BadgeCheck,
  Banknote,
  CheckCircle2,
  Clock,
  Download,
  FileSpreadsheet,
  Gift,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Send,
  ShoppingBag,
  Sparkles,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { Label } from '@/components/common/Label';
import { Textarea } from '@/components/common/Textarea';
import { FormDrawer } from '@/components/common/drawers/FormDrawer';
import { toast } from '@/hooks/use-toast';
import {
  approveHopKidCashReward,
  assignHopKidCoupon,
  bulkAssignHopKidCoupons,
  bulkGenerateHopKidCoupons,
  cancelHopKidCoupon,
  couponError,
  createHopKidCoupon,
  downloadHopKidCouponPdf,
  exportHopKidCoupons,
  fetchEmployeeOptions,
  fetchHopKidCouponDetail,
  fetchHopKidCoupons,
  fetchHopKidStats,
  markHopKidCouponSent,
  sendHopKidCouponDelivery,
  payHopKidCashReward,
  requestHopKidCashReward,
  retryHopKidSyncEvent,
} from '@/modules/hopkid-coupons/hopkid-coupons-api';

const STATUS_BADGES = {
  DRAFT: 'bg-slate-100 text-slate-700',
  GENERATED: 'bg-sky-50 text-sky-700',
  ASSIGNED: 'bg-indigo-50 text-indigo-700',
  SENT: 'bg-teal-50 text-teal-700',
  AVAILABLE: 'bg-emerald-50 text-emerald-700',
  REDEMPTION_REQUESTED: 'bg-amber-50 text-amber-700',
  SHOPPING_REDEEMED: 'bg-emerald-100 text-emerald-800',
  CASH_REWARD_REQUESTED: 'bg-orange-50 text-orange-700',
  CASH_REWARD_APPROVED: 'bg-violet-50 text-violet-700',
  CASH_REWARD_PAID: 'bg-green-100 text-green-800',
  EXPIRED: 'bg-rose-50 text-rose-700',
  CANCELLED: 'bg-slate-200 text-slate-600',
};

const ACTIVITY_OPTIONS = [
  ['AUDITION', 'Audition'],
  ['CLOTHING_SHOOT', 'Clothing Shoot'],
  ['INFLUENCER', 'Influencer Promotion'],
  ['CAMPAIGN', 'Brand Campaign'],
  ['OTHER', 'Other'],
];

const DELIVERY_OPTIONS = [
  ['WHATSAPP', 'WhatsApp'],
  ['EMAIL', 'Email'],
  ['PHYSICAL', 'Physical'],
  ['OTHER', 'Other'],
];

const formatInr = (value) =>
  `₹${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '—';

const defaultExpiry = () => {
  const d = new Date();
  d.setMonth(d.getMonth() + 6);
  return d.toISOString().slice(0, 10);
};

export default function HopKidGiftCouponsPage() {
  const [stats, setStats] = React.useState({});
  const [rows, setRows] = React.useState([]);
  const [pagination, setPagination] = React.useState({ total: 0, page: 1, limit: 20, totalPages: 1 });
  const [loading, setLoading] = React.useState(true);
  const [employees, setEmployees] = React.useState([]);
  const [selectedIds, setSelectedIds] = React.useState([]);

  const [filters, setFilters] = React.useState({
    search: '',
    status: '',
    activityType: '',
    assignedEmployeeId: '',
    issueDateFrom: '',
    expiryDateTo: '',
    page: 1,
    limit: 20,
  });

  // Drawers
  const [createOpen, setCreateOpen] = React.useState(false);
  const [bulkMode, setBulkMode] = React.useState(false);
  const [assignTarget, setAssignTarget] = React.useState(null);
  const [bulkAssignOpen, setBulkAssignOpen] = React.useState(false);
  const [detailCoupon, setDetailCoupon] = React.useState(null);
  const [cashModalCoupon, setCashModalCoupon] = React.useState(null);
  const [saving, setSaving] = React.useState(false);

  // Forms
  const [createForm, setCreateForm] = React.useState({
    count: 10,
    name: 'HopKid ₹1,000 Gift Coupon',
    couponValue: 1000,
    couponType: 'CASH_REWARD_ELIGIBLE',
    recipientName: '',
    childName: '',
    guardianName: '',
    guardianMobile: '',
    guardianEmail: '',
    guardianConsentRecorded: true,
    activityType: 'AUDITION',
    activityName: '',
    campaignReference: '',
    issueDate: new Date().toISOString().slice(0, 10),
    expiryDate: defaultExpiry(),
    assignedEmployeeId: '',
    deliveryMethod: 'WHATSAPP',
    notes: '',
  });

  const [assignForm, setAssignForm] = React.useState({
    recipientName: '',
    childName: '',
    guardianName: '',
    guardianMobile: '',
    guardianEmail: '',
    guardianConsentRecorded: true,
    assignedEmployeeId: '',
    deliveryMethod: 'WHATSAPP',
    markAsSent: false,
    notes: '',
  });

  const [cashForm, setCashForm] = React.useState({
    cashPaymentRef: '',
    cashTransactionId: '',
    payoutDate: new Date().toISOString().slice(0, 10),
    payoutAmount: 1000,
    notes: '',
  });

  const loadAll = React.useCallback(async () => {
    setLoading(true);
    try {
      const [s, list] = await Promise.all([
        fetchHopKidStats(),
        fetchHopKidCoupons(filters),
      ]);
      setStats(s || {});
      setRows(list.rows || []);
      setPagination(list.pagination || { total: 0, page: 1, limit: 20, totalPages: 1 });
    } catch (err) {
      toast.error(couponError(err));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  React.useEffect(() => {
    loadAll();
  }, [loadAll]);

  React.useEffect(() => {
    fetchEmployeeOptions().then(setEmployees);
  }, []);

  const openDetail = async (publicId) => {
    try {
      const data = await fetchHopKidCouponDetail(publicId);
      setDetailCoupon(data);
    } catch (err) {
      toast.error(couponError(err));
    }
  };

  const handleCreateSubmit = async () => {
    if (!createForm.name.trim() || !createForm.expiryDate) {
      toast.error('Coupon name and expiry date are required.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...createForm,
        couponValue: Number(createForm.couponValue || 1000),
        assignedEmployeeId: createForm.assignedEmployeeId
          ? Number(createForm.assignedEmployeeId)
          : undefined,
        issueDate: createForm.issueDate ? new Date(createForm.issueDate).toISOString() : undefined,
        expiryDate: new Date(`${createForm.expiryDate}T23:59:59.000Z`).toISOString(),
        guardianEmail: createForm.guardianEmail.trim() || undefined,
      };
      // The server rejects unknown fields, so each request sends only what its endpoint accepts:
      // `count` is for bulk only, and bulk takes no recipient details.
      const {
        count,
        recipientName,
        childName,
        guardianName,
        guardianMobile,
        guardianEmail,
        guardianConsentRecorded,
        deliveryMethod,
        ...shared
      } = payload;
      if (bulkMode) {
        const res = await bulkGenerateHopKidCoupons({ ...shared, count: Number(count || 1) });
        toast.success(`Generated ${res.count} HopKid gift coupons.`);
      } else {
        const created = await createHopKidCoupon({
          ...shared,
          recipientName,
          childName,
          guardianName,
          guardianMobile,
          guardianEmail,
          guardianConsentRecorded,
          deliveryMethod,
        });
        toast.success(`Coupon ${created.code} generated.`);
      }
      setCreateOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(couponError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleAssignSubmit = async () => {
    if (!assignForm.recipientName.trim() || !assignForm.guardianMobile.trim()) {
      toast.error('Recipient name and guardian mobile are required.');
      return;
    }
    setSaving(true);
    try {
      const base = {
        ...assignForm,
        assignedEmployeeId: assignForm.assignedEmployeeId
          ? Number(assignForm.assignedEmployeeId)
          : undefined,
        guardianEmail: assignForm.guardianEmail.trim() || undefined,
      };
      if (bulkAssignOpen) {
        await bulkAssignHopKidCoupons(
          selectedIds.map((publicId) => ({ publicId, ...base })),
        );
        toast.success(`Assigned ${selectedIds.length} coupons.`);
        setBulkAssignOpen(false);
        setSelectedIds([]);
      } else if (assignTarget) {
        await assignHopKidCoupon(assignTarget.publicId, base);
        toast.success(`Assigned ${assignTarget.code}.`);
        setAssignTarget(null);
      }
      await loadAll();
    } catch (err) {
      toast.error(couponError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleMarkSent = async (row) => {
    try {
      await markHopKidCouponSent(row.publicId, {
        deliveryMethod: row.deliveryMethod || 'WHATSAPP',
      });
      toast.success(`Marked ${row.code} as Sent.`);
      await loadAll();
      if (detailCoupon?.publicId === row.publicId) openDetail(row.publicId);
    } catch (err) {
      toast.error(couponError(err));
    }
  };

  const handleDelivery = async (publicId, channel) => {
    try {
      const data = await sendHopKidCouponDelivery(publicId, channel);
      setDetailCoupon(data);
      const result = (data.deliveries || []).find((d) => d.channel === channel);
      if (!result) toast.error('No recipient is saved for this channel.');
      else if (result.status === 'FAILED') toast.error(result.error || 'Delivery failed.');
      else toast.success(`${channel}: ${result.status}`);
    } catch (err) {
      toast.error(couponError(err));
    }
  };

  const handleCancel = async (row) => {
    try {
      await cancelHopKidCoupon(row.publicId, 'Cancelled from Quickboom Admin Panel');
      toast.success(`Cancelled ${row.code}.`);
      await loadAll();
      if (detailCoupon?.publicId === row.publicId) openDetail(row.publicId);
    } catch (err) {
      toast.error(couponError(err));
    }
  };

  const handleCashAction = async (action, coupon) => {
    setSaving(true);
    try {
      if (action === 'request') {
        await requestHopKidCashReward(coupon.publicId, { notes: cashForm.notes });
        toast.success('Cash reward requested.');
      } else if (action === 'approve') {
        await approveHopKidCashReward(coupon.publicId, cashForm.notes);
        toast.success('Cash reward approved.');
      } else if (action === 'pay') {
        if (!cashForm.cashPaymentRef.trim() || !cashForm.cashTransactionId.trim()) {
          toast.error('Payment reference and transaction ID are required.');
          setSaving(false);
          return;
        }
        await payHopKidCashReward(coupon.publicId, {
          cashPaymentRef: cashForm.cashPaymentRef.trim(),
          cashTransactionId: cashForm.cashTransactionId.trim(),
          payoutDate: cashForm.payoutDate
            ? new Date(cashForm.payoutDate).toISOString()
            : undefined,
          payoutAmount: Number(cashForm.payoutAmount || 1000),
          notes: cashForm.notes,
        });
        toast.success('Cash reward marked as Paid.');
        setCashModalCoupon(null);
      }
      await loadAll();
      if (detailCoupon?.publicId === coupon.publicId) openDetail(coupon.publicId);
    } catch (err) {
      toast.error(couponError(err));
    } finally {
      setSaving(false);
    }
  };

  const statCards = [
    { label: 'Total Generated', value: stats.totalCouponsGenerated ?? 0, icon: Gift, tone: 'bg-[#EDF9F5] text-[#133C33]' },
    { label: 'Assigned', value: stats.couponsAssigned ?? 0, icon: UserCheck, tone: 'bg-indigo-50 text-indigo-700' },
    { label: 'Sent', value: stats.couponsSent ?? 0, icon: Send, tone: 'bg-teal-50 text-teal-700' },
    { label: 'Not Yet Used', value: stats.couponsNotYetUsed ?? 0, icon: Clock, tone: 'bg-sky-50 text-sky-700' },
    { label: 'Redeemed', value: stats.couponsRedeemed ?? 0, icon: CheckCircle2, tone: 'bg-emerald-50 text-emerald-700' },
    { label: 'Cash Pending', value: stats.cashRewardsPending ?? 0, icon: Banknote, tone: 'bg-orange-50 text-orange-700' },
    { label: 'Cash Paid', value: stats.cashRewardsPaid ?? 0, icon: BadgeCheck, tone: 'bg-green-50 text-green-700' },
    { label: 'Expired', value: stats.expiredCoupons ?? 0, icon: Clock, tone: 'bg-rose-50 text-rose-700' },
    { label: 'Cancelled', value: stats.cancelledCoupons ?? 0, icon: XCircle, tone: 'bg-slate-100 text-slate-600' },
    { label: 'Total Reward Value', value: formatInr(stats.totalRewardValue), icon: Sparkles, tone: 'bg-[#FFF5F0] text-[#C2410C]' },
    { label: 'Shopping Redeemed', value: formatInr(stats.totalShoppingRedemptionValue), icon: ShoppingBag, tone: 'bg-emerald-50 text-emerald-800' },
  ];

  const toggleSelect = (publicId) => {
    setSelectedIds((prev) =>
      prev.includes(publicId) ? prev.filter((id) => id !== publicId) : [...prev, publicId],
    );
  };

  return (
    <div className="space-y-6 p-4 sm:p-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#D7EBE5] bg-gradient-to-r from-[#3BA38B] to-[#2A8570] p-5 text-white shadow-sm">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
            <Gift className="size-3.5" />
            <span>HopKid × Quickboom Rewards</span>
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight">Gift Coupons</h1>
          <p className="mt-1 text-sm text-emerald-50">
            Auditions, clothing shoots &amp; campaigns — mutually exclusive ₹1,000 Kids Wear coupon or ₹1,000 Cash reward.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={() => exportHopKidCoupons(filters, 'csv')}
            className="h-9 rounded-xl border-white/30 bg-white/10 text-xs font-semibold text-white hover:bg-white/20"
          >
            <Download className="mr-1.5 size-3.5" />
            CSV
          </Button>
          <Button
            variant="outline"
            onClick={() => exportHopKidCoupons(filters, 'xlsx')}
            className="h-9 rounded-xl border-white/30 bg-white/10 text-xs font-semibold text-white hover:bg-white/20"
          >
            <FileSpreadsheet className="mr-1.5 size-3.5" />
            Excel
          </Button>
          {selectedIds.length > 0 && (
            <Button
              variant="outline"
              onClick={() => setBulkAssignOpen(true)}
              className="h-9 rounded-xl border-white bg-white text-xs font-semibold text-[#133C33]"
            >
              Bulk Assign ({selectedIds.length})
            </Button>
          )}
          <Button
            onClick={() => {
              setBulkMode(true);
              setCreateOpen(true);
            }}
            variant="outline"
            className="h-9 rounded-xl border-white/40 bg-white/15 text-xs font-semibold text-white hover:bg-white/25"
          >
            Bulk Generate
          </Button>
          <Button
            onClick={() => {
              setBulkMode(false);
              setCreateOpen(true);
            }}
            className="h-9 rounded-xl bg-white text-xs font-semibold text-[#133C33] hover:bg-emerald-50"
          >
            <Plus className="mr-1.5 size-4" />
            Generate Coupon
          </Button>
        </div>
      </div>

      {/* 11 Dashboard KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  {card.label}
                </span>
                <span className={`rounded-lg p-1.5 ${card.tone}`}>
                  <Icon className="size-3.5" />
                </span>
              </div>
              <p className="mt-2 text-xl font-bold text-slate-900">{card.value}</p>
            </div>
          );
        })}
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-slate-400" />
            <Input
              className="pl-9"
              placeholder="Search code, recipient, guardian mobile, campaign..."
              value={filters.search}
              onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value, page: 1 }))}
            />
          </div>
          <select
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm"
            value={filters.status}
            onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value, page: 1 }))}
          >
            <option value="">All Statuses</option>
            {Object.keys(STATUS_BADGES).map((s) => (
              <option key={s} value={s}>
                {s.replace(/_/g, ' ')}
              </option>
            ))}
          </select>
          <select
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm"
            value={filters.activityType}
            onChange={(e) => setFilters((f) => ({ ...f, activityType: e.target.value, page: 1 }))}
          >
            <option value="">All Activities</option>
            {ACTIVITY_OPTIONS.map(([val, label]) => (
              <option key={val} value={val}>
                {label}
              </option>
            ))}
          </select>
          <select
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm"
            value={filters.assignedEmployeeId}
            onChange={(e) =>
              setFilters((f) => ({ ...f, assignedEmployeeId: e.target.value, page: 1 }))
            }
          >
            <option value="">All Employees</option>
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.label}
              </option>
            ))}
          </select>
          <Button variant="outline" onClick={loadAll} className="h-10">
            <RefreshCw className="mr-1.5 size-3.5" />
            Refresh
          </Button>
        </div>

        {/* Quick Filter Chips */}
        <div className="mt-3 flex flex-wrap gap-2">
          {[
            ['', 'All'],
            ['SHOPPING_REDEEMED', 'Shopping Redeemed'],
            ['CASH_REWARD_REQUESTED', 'Cash Reward Requested'],
            ['CASH_REWARD_APPROVED', 'Cash Approved'],
            ['CASH_REWARD_PAID', 'Cash Reward Paid'],
            ['EXPIRED', 'Expired'],
          ].map(([val, label]) => (
            <button
              key={label}
              type="button"
              onClick={() => setFilters((f) => ({ ...f, status: val, page: 1 }))}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                filters.status === val
                  ? 'bg-[#3BA38B] text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="p-3">Select</th>
                <th className="p-3">Coupon Code</th>
                <th className="p-3">Recipient &amp; Guardian</th>
                <th className="p-3">Activity</th>
                <th className="p-3">Value</th>
                <th className="p-3">Status</th>
                <th className="p-3">Assigned To</th>
                <th className="p-3">Validity</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-slate-500">
                    Loading HopKid gift coupons...
                  </td>
                </tr>
              )}
              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-slate-500">
                    No HopKid gift coupons match your filters.
                  </td>
                </tr>
              )}
              {!loading &&
                rows.map((row) => (
                  <tr key={row.publicId} className="hover:bg-slate-50/70">
                    <td className="p-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(row.publicId)}
                        onChange={() => toggleSelect(row.publicId)}
                        className="size-4 rounded border-slate-300"
                      />
                    </td>
                    <td className="p-3">
                      <button
                        type="button"
                        onClick={() => openDetail(row.publicId)}
                        className="font-mono text-xs font-bold text-[#133C33] underline decoration-[#3BA38B]"
                      >
                        {row.code}
                      </button>
                      <p className="text-xs text-slate-500">{row.name}</p>
                    </td>
                    <td className="p-3">
                      <p className="font-medium text-slate-900">
                        {row.recipientName || <span className="text-slate-400">Unassigned</span>}
                      </p>
                      <p className="text-xs text-slate-500">{row.guardianMobile || '—'}</p>
                    </td>
                    <td className="p-3">
                      <span className="text-xs font-medium text-slate-700">
                        {row.activityType.replace(/_/g, ' ')}
                      </span>
                      {row.activityName && (
                        <p className="text-xs text-slate-500">{row.activityName}</p>
                      )}
                    </td>
                    <td className="p-3 font-semibold text-slate-900">
                      {formatInr(row.couponValue)}
                      {row.rewardChoice && (
                        <p className="text-[11px] font-medium text-[#3BA38B]">
                          {row.rewardChoice}
                        </p>
                      )}
                    </td>
                    <td className="p-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          STATUS_BADGES[row.status] || 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {row.status.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="p-3 text-xs text-slate-600">
                      {row.assignedEmployee
                        ? `${row.assignedEmployee.firstName} ${row.assignedEmployee.lastName}`.trim()
                        : '—'}
                    </td>
                    <td className="p-3 text-xs text-slate-600">
                      <div>{formatDate(row.issueDate)}</div>
                      <div className="text-slate-400">to {formatDate(row.expiryDate)}</div>
                    </td>
                    <td className="p-3 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openDetail(row.publicId)}
                        >
                          Timeline
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => downloadHopKidCouponPdf(row.publicId, row.code)}
                          title="Download Printable PDF"
                        >
                          <Printer className="size-3.5" />
                        </Button>
                        {!['SHOPPING_REDEEMED', 'CASH_REWARD_PAID', 'EXPIRED', 'CANCELLED'].includes(
                          row.status,
                        ) && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setAssignTarget(row);
                              setAssignForm({
                                recipientName: row.recipientName || '',
                                childName: row.childName || '',
                                guardianName: row.guardianName || '',
                                guardianMobile: row.guardianMobile || '',
                                guardianEmail: row.guardianEmail || '',
                                guardianConsentRecorded: Boolean(row.guardianConsentRecorded),
                                assignedEmployeeId: row.assignedEmployeeId
                                  ? String(row.assignedEmployeeId)
                                  : '',
                                deliveryMethod: row.deliveryMethod || 'WHATSAPP',
                                markAsSent: false,
                                notes: '',
                              });
                            }}
                          >
                            Assign
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
          <span>
            Showing page {pagination.page} of {pagination.totalPages} ({pagination.total} coupons)
          </span>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={pagination.page <= 1}
              onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}
            >
              Previous
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}
            >
              Next
            </Button>
          </div>
        </div>
      </div>

      {/* Create / Bulk Generate Drawer */}
      <FormDrawer
        open={createOpen}
        onOpenChange={setCreateOpen}
        title={bulkMode ? 'Bulk Generate HopKid Coupons' : 'Generate HopKid ₹1,000 Gift Coupon'}
        description="Generates unique unpredictable HOPKID-XXXX-XXXX codes with secure QR tokens."
        onSubmit={handleCreateSubmit}
        submitLabel={saving ? 'Generating…' : bulkMode ? `Generate ${createForm.count} Coupons` : 'Generate Coupon'}
        loading={saving}
        size="md"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {bulkMode && (
            <Label className="grid gap-1 text-xs sm:col-span-2">
              <span>Number of Coupons (1–200) *</span>
              <Input
                type="number"
                min={1}
                max={200}
                value={createForm.count}
                onChange={(e) => setCreateForm((f) => ({ ...f, count: e.target.value }))}
              />
            </Label>
          )}
          <Label className="grid gap-1 text-xs sm:col-span-2">
            <span>Coupon Name *</span>
            <Input
              value={createForm.name}
              onChange={(e) => setCreateForm((f) => ({ ...f, name: e.target.value }))}
            />
          </Label>
          <Label className="grid gap-1 text-xs">
            <span>Coupon Value (₹) *</span>
            <Input
              type="number"
              value={createForm.couponValue}
              onChange={(e) => setCreateForm((f) => ({ ...f, couponValue: e.target.value }))}
            />
          </Label>
          <Label className="grid gap-1 text-xs">
            <span>Coupon Type</span>
            <select
              className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm"
              value={createForm.couponType}
              onChange={(e) => setCreateForm((f) => ({ ...f, couponType: e.target.value }))}
            >
              <option value="CASH_REWARD_ELIGIBLE">Shopping Gift / Cash Reward Eligible</option>
              <option value="SHOPPING_GIFT">Shopping Gift Only</option>
            </select>
          </Label>
          <Label className="grid gap-1 text-xs">
            <span>Activity Type</span>
            <select
              className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm"
              value={createForm.activityType}
              onChange={(e) => setCreateForm((f) => ({ ...f, activityType: e.target.value }))}
            >
              {ACTIVITY_OPTIONS.map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          </Label>
          <Label className="grid gap-1 text-xs">
            <span>Activity Name</span>
            <Input
              placeholder="e.g. Winter Kids Shoot"
              value={createForm.activityName}
              onChange={(e) => setCreateForm((f) => ({ ...f, activityName: e.target.value }))}
            />
          </Label>
          <Label className="grid gap-1 text-xs">
            <span>Campaign Reference</span>
            <Input
              placeholder="e.g. HK-AUD-2026"
              value={createForm.campaignReference}
              onChange={(e) => setCreateForm((f) => ({ ...f, campaignReference: e.target.value }))}
            />
          </Label>
          <Label className="grid gap-1 text-xs">
            <span>Assigned Employee</span>
            <select
              className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm"
              value={createForm.assignedEmployeeId}
              onChange={(e) =>
                setCreateForm((f) => ({ ...f, assignedEmployeeId: e.target.value }))
              }
            >
              <option value="">Unassigned</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.label}
                </option>
              ))}
            </select>
          </Label>
          <Label className="grid gap-1 text-xs">
            <span>Issue Date</span>
            <Input
              type="date"
              value={createForm.issueDate}
              onChange={(e) => setCreateForm((f) => ({ ...f, issueDate: e.target.value }))}
            />
          </Label>
          <Label className="grid gap-1 text-xs">
            <span>Expiry Date *</span>
            <Input
              type="date"
              value={createForm.expiryDate}
              onChange={(e) => setCreateForm((f) => ({ ...f, expiryDate: e.target.value }))}
            />
          </Label>
          {!bulkMode && (
            <>
              <Label className="grid gap-1 text-xs">
                <span>Recipient Name</span>
                <Input
                  value={createForm.recipientName}
                  onChange={(e) => setCreateForm((f) => ({ ...f, recipientName: e.target.value }))}
                />
              </Label>
              <Label className="grid gap-1 text-xs">
                <span>Child Name (optional)</span>
                <Input
                  value={createForm.childName}
                  onChange={(e) => setCreateForm((f) => ({ ...f, childName: e.target.value }))}
                />
              </Label>
              <Label className="grid gap-1 text-xs">
                <span>Parent / Guardian Name</span>
                <Input
                  value={createForm.guardianName}
                  onChange={(e) => setCreateForm((f) => ({ ...f, guardianName: e.target.value }))}
                />
              </Label>
              <Label className="grid gap-1 text-xs">
                <span>Guardian Mobile</span>
                <Input
                  value={createForm.guardianMobile}
                  onChange={(e) => setCreateForm((f) => ({ ...f, guardianMobile: e.target.value }))}
                />
              </Label>
              <Label className="grid gap-1 text-xs sm:col-span-2">
                <span>Guardian Email</span>
                <Input
                  type="email"
                  value={createForm.guardianEmail}
                  onChange={(e) => setCreateForm((f) => ({ ...f, guardianEmail: e.target.value }))}
                />
              </Label>
            </>
          )}
          <Label className="grid gap-1 text-xs sm:col-span-2">
            <span>Notes</span>
            <Textarea
              rows={2}
              value={createForm.notes}
              onChange={(e) => setCreateForm((f) => ({ ...f, notes: e.target.value }))}
            />
          </Label>
        </div>
      </FormDrawer>

      {/* Assign / Bulk Assign Drawer */}
      <FormDrawer
        open={Boolean(assignTarget) || bulkAssignOpen}
        onOpenChange={(open) => {
          if (!open) {
            setAssignTarget(null);
            setBulkAssignOpen(false);
          }
        }}
        title={
          bulkAssignOpen
            ? `Bulk Assign ${selectedIds.length} Coupons`
            : `Assign Coupon ${assignTarget?.code || ''}`
        }
        onSubmit={handleAssignSubmit}
        submitLabel={saving ? 'Saving…' : 'Confirm Assignment'}
        loading={saving}
        size="md"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Label className="grid gap-1 text-xs">
            <span>Recipient Name *</span>
            <Input
              value={assignForm.recipientName}
              onChange={(e) => setAssignForm((f) => ({ ...f, recipientName: e.target.value }))}
            />
          </Label>
          <Label className="grid gap-1 text-xs">
            <span>Child Name (optional)</span>
            <Input
              value={assignForm.childName}
              onChange={(e) => setAssignForm((f) => ({ ...f, childName: e.target.value }))}
            />
          </Label>
          <Label className="grid gap-1 text-xs">
            <span>Parent / Guardian Name</span>
            <Input
              value={assignForm.guardianName}
              onChange={(e) => setAssignForm((f) => ({ ...f, guardianName: e.target.value }))}
            />
          </Label>
          <Label className="grid gap-1 text-xs">
            <span>Guardian Mobile *</span>
            <Input
              value={assignForm.guardianMobile}
              onChange={(e) => setAssignForm((f) => ({ ...f, guardianMobile: e.target.value }))}
            />
          </Label>
          <Label className="grid gap-1 text-xs">
            <span>Guardian Email</span>
            <Input
              type="email"
              value={assignForm.guardianEmail}
              onChange={(e) => setAssignForm((f) => ({ ...f, guardianEmail: e.target.value }))}
            />
          </Label>
          <Label className="grid gap-1 text-xs">
            <span>Responsible Employee</span>
            <select
              className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm"
              value={assignForm.assignedEmployeeId}
              onChange={(e) =>
                setAssignForm((f) => ({ ...f, assignedEmployeeId: e.target.value }))
              }
            >
              <option value="">Select Employee</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.label}
                </option>
              ))}
            </select>
          </Label>
          <Label className="grid gap-1 text-xs">
            <span>Delivery Method</span>
            <select
              className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm"
              value={assignForm.deliveryMethod}
              onChange={(e) => setAssignForm((f) => ({ ...f, deliveryMethod: e.target.value }))}
            >
              {DELIVERY_OPTIONS.map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          </Label>
          <div className="flex flex-col justify-end gap-2 text-xs">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={assignForm.guardianConsentRecorded}
                onChange={(e) =>
                  setAssignForm((f) => ({ ...f, guardianConsentRecorded: e.target.checked }))
                }
              />
              <span>Guardian consent recorded</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={assignForm.markAsSent}
                onChange={(e) =>
                  setAssignForm((f) => ({ ...f, markAsSent: e.target.checked }))
                }
              />
              <span>Mark as Sent immediately</span>
            </label>
          </div>
          <Label className="grid gap-1 text-xs sm:col-span-2">
            <span>Notes</span>
            <Textarea
              rows={2}
              value={assignForm.notes}
              onChange={(e) => setAssignForm((f) => ({ ...f, notes: e.target.value }))}
            />
          </Label>
        </div>
      </FormDrawer>

      {/* Detail & Lifecycle Timeline Drawer */}
      <FormDrawer
        open={Boolean(detailCoupon)}
        onOpenChange={(open) => {
          if (!open) setDetailCoupon(null);
        }}
        title={detailCoupon ? `${detailCoupon.code} — Lifecycle & Sync` : 'Coupon Detail'}
        description={detailCoupon?.name}
        showFooter={false}
        size="lg"
      >
        {detailCoupon && (
          <div className="space-y-5 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D7EBE5] bg-[#EDF9F5] p-4">
              <div>
                <p className="text-xs font-semibold uppercase text-slate-500">Status</p>
                <p className="text-base font-bold text-[#133C33]">
                  {detailCoupon.status.replace(/_/g, ' ')}
                </p>
                <p className="text-xs text-slate-600">
                  Public ID: <span className="font-mono">{detailCoupon.publicId}</span>
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  onClick={() => downloadHopKidCouponPdf(detailCoupon.publicId, detailCoupon.code)}
                  className="bg-[#3BA38B] text-white hover:bg-[#2A8570]"
                >
                  <Printer className="mr-1.5 size-3.5" />
                  Print / PDF
                </Button>
                {['ASSIGNED', 'GENERATED'].includes(detailCoupon.status) && (
                  <Button size="sm" variant="outline" onClick={() => handleMarkSent(detailCoupon)}>
                    Mark Sent
                  </Button>
                )}
                {['ASSIGNED', 'SENT', 'AVAILABLE'].includes(detailCoupon.status) &&
                  detailCoupon.couponType === 'CASH_REWARD_ELIGIBLE' && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleCashAction('request', detailCoupon)}
                    >
                      Request ₹1,000 Cash
                    </Button>
                  )}
                {detailCoupon.status === 'CASH_REWARD_REQUESTED' && (
                  <Button
                    size="sm"
                    onClick={() => handleCashAction('approve', detailCoupon)}
                    className="bg-violet-600 text-white hover:bg-violet-700"
                  >
                    Approve Cash Reward
                  </Button>
                )}
                {detailCoupon.status === 'CASH_REWARD_APPROVED' && (
                  <Button
                    size="sm"
                    onClick={() => setCashModalCoupon(detailCoupon)}
                    className="bg-green-600 text-white hover:bg-green-700"
                  >
                    Record Cash Payout
                  </Button>
                )}
                {!['SHOPPING_REDEEMED', 'CASH_REWARD_PAID', 'CANCELLED'].includes(
                  detailCoupon.status,
                ) && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleCancel(detailCoupon)}
                    className="text-rose-600"
                  >
                    Cancel
                  </Button>
                )}
              </div>
            </div>

            {/* Metadata */}
            <div className="grid gap-3 rounded-xl border border-slate-200 p-4 sm:grid-cols-2">
              <div>
                <p className="text-xs text-slate-500">Recipient / Child</p>
                <p className="font-medium">
                  {detailCoupon.recipientName || '—'}{' '}
                  {detailCoupon.childName ? `(${detailCoupon.childName})` : ''}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Guardian</p>
                <p className="font-medium">
                  {detailCoupon.guardianName || '—'} · {detailCoupon.guardianMobile || '—'}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">HopKid Order / Redemption</p>
                <p className="font-medium">
                  {detailCoupon.hopkidOrderId
                    ? `${detailCoupon.hopkidOrderId} (${formatInr(detailCoupon.shoppingDiscountApplied)})`
                    : 'Not redeemed for shopping'}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Cash Payout Reference</p>
                <p className="font-medium">
                  {detailCoupon.cashTransactionId
                    ? `${detailCoupon.cashPaymentRef} / ${detailCoupon.cashTransactionId}`
                    : '—'}
                </p>
              </div>
            </div>

            {/* PDF delivery per channel */}
            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                PDF Delivery
              </h3>
              <div className="space-y-2">
                {['WHATSAPP', 'EMAIL'].map((channel) => {
                  const d = (detailCoupon.deliveries || []).find((x) => x.channel === channel);
                  return (
                    <div
                      key={channel}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-slate-900">
                          {channel}: {d ? d.status : 'NOT SENT'}
                        </p>
                        {d?.providerMessageId && <p className="break-all text-slate-500">ID: {d.providerMessageId}</p>}
                        {d?.error && <p className="text-rose-600">{d.error}</p>}
                      </div>
                      {(!d || d.status === 'FAILED' || d.status === 'PENDING') && (
                        <button
                          type="button"
                          className="rounded-md border border-slate-300 px-2 py-1 font-medium"
                          onClick={() => handleDelivery(detailCoupon.publicId, channel)}
                        >
                          {d ? 'Retry' : 'Send'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Immutable Audit Timeline */}
            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Lifecycle Audit Timeline
              </h3>
              <div className="space-y-2">
                {(detailCoupon.auditLogs || []).map((log) => (
                  <div
                    key={log.id}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">
                        {log.previousStatus ? `${log.previousStatus} → ` : ''}
                        {log.newStatus}
                      </span>
                      <span className="text-slate-500">
                        {new Date(log.createdAt).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <p className="mt-0.5 text-slate-600">
                      By <strong>{log.changedByLabel}</strong> ({log.actionSource})
                      {log.referenceId ? ` · Ref: ${log.referenceId}` : ''}
                    </p>
                    {log.notes && <p className="mt-0.5 text-slate-500">{log.notes}</p>}
                  </div>
                ))}
              </div>
            </div>

            {/* Sync Events */}
            {(detailCoupon.syncEvents || []).length > 0 && (
              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Quickboom ↔ HopKid Sync Log
                </h3>
                <div className="space-y-2">
                  {detailCoupon.syncEvents.map((evt) => (
                    <div
                      key={evt.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs"
                    >
                      <div>
                        <span className="font-semibold">{evt.eventType}</span> · {evt.direction} ·{' '}
                        <span className="font-mono">{evt.status}</span>
                      </div>
                      {evt.status === 'FAILED' && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => retryHopKidSyncEvent(evt.id).then(() => openDetail(detailCoupon.publicId))}
                        >
                          Retry Sync
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </FormDrawer>

      {/* Cash Payout Confirmation Drawer */}
      <FormDrawer
        open={Boolean(cashModalCoupon)}
        onOpenChange={(open) => {
          if (!open) setCashModalCoupon(null);
        }}
        title="Confirm ₹1,000 Cash Reward Payout"
        description="Only mark as CASH_REWARD_PAID after bank/UPI/cash payment is confirmed."
        onSubmit={() => handleCashAction('pay', cashModalCoupon)}
        submitLabel={saving ? 'Confirming…' : 'Confirm Cash Paid'}
        loading={saving}
        size="sm"
      >
        <div className="grid gap-3">
          <Label className="grid gap-1 text-xs">
            <span>Payment Reference *</span>
            <Input
              placeholder="e.g. UPI / IMPS / Cash Voucher"
              value={cashForm.cashPaymentRef}
              onChange={(e) => setCashForm((f) => ({ ...f, cashPaymentRef: e.target.value }))}
            />
          </Label>
          <Label className="grid gap-1 text-xs">
            <span>Transaction ID *</span>
            <Input
              placeholder="e.g. TXN123456789"
              value={cashForm.cashTransactionId}
              onChange={(e) => setCashForm((f) => ({ ...f, cashTransactionId: e.target.value }))}
            />
          </Label>
          <Label className="grid gap-1 text-xs">
            <span>Payout Date</span>
            <Input
              type="date"
              value={cashForm.payoutDate}
              onChange={(e) => setCashForm((f) => ({ ...f, payoutDate: e.target.value }))}
            />
          </Label>
          <Label className="grid gap-1 text-xs">
            <span>Payout Amount (₹)</span>
            <Input
              type="number"
              value={cashForm.payoutAmount}
              onChange={(e) => setCashForm((f) => ({ ...f, payoutAmount: e.target.value }))}
            />
          </Label>
        </div>
      </FormDrawer>
    </div>
  );
}
