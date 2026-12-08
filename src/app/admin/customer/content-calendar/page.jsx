'use client';

import * as React from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Edit3,
  Loader2,
  MessageSquare,
  RefreshCw,
  Search,
  User,
  XCircle,
} from 'lucide-react';
import { PageTitleCard } from '@/components/common/PageTitleCard';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { Label } from '@/components/common/Label';
import { FormDrawer } from '@/components/common/drawers/FormDrawer';
import { toast } from '@/hooks/use-toast';
import { crmError, loadEmployees } from '@/modules/crm/crm-api';
import {
  editCalendarItem,
  loadCalendarCustomers,
  loadCustomerCalendar,
  loadChangeRequests,
  reviewChangeRequest,
} from '@/modules/customer/content-calendar-api';

const WORK_TYPES = [
  'REEL',
  'CREATIVE_POST',
  'STORY',
  'INFLUENCER_PROMOTION',
  'AD_CAMPAIGN',
  'ANALYTICS_REPORT',
  'OTHER',
];

const WORK_STATUSES = [
  'SCHEDULED',
  'ASSIGNED',
  'IN_PROGRESS',
  'UNDER_REVIEW',
  'COMPLETED',
  'APPROVED',
  'CANCELLED',
];

const REQUEST_STATUSES = [
  { value: '', label: 'All Requests' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'UNDER_REVIEW', label: 'Under Review' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'COMPLETED', label: 'Completed' },
];

const FROZEN_STATUSES = new Set(['COMPLETED', 'APPROVED', 'CANCELLED']);

function fmtDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value).slice(0, 10);
  return d.toISOString().slice(0, 10);
}

function StatusPill({ status }) {
  const s = String(status || '').toUpperCase();
  const styles = {
    COMPLETED: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    APPROVED: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    IN_PROGRESS: 'border-sky-200 bg-sky-50 text-sky-700',
    UNDER_REVIEW: 'border-amber-200 bg-amber-50 text-amber-800',
    PENDING: 'border-amber-200 bg-amber-50 text-amber-800',
    ASSIGNED: 'border-indigo-200 bg-indigo-50 text-indigo-700',
    SCHEDULED: 'border-slate-200 bg-slate-50 text-slate-700',
    REJECTED: 'border-rose-200 bg-rose-50 text-rose-700',
    CANCELLED: 'border-rose-200 bg-rose-50 text-rose-700',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
        styles[s] || 'border-slate-200 bg-slate-50 text-slate-600'
      }`}
    >
      {s.replace(/_/g, ' ') || 'UNKNOWN'}
    </span>
  );
}

export default function ContentCalendarPage() {
  const now = new Date();
  const [tab, setTab] = React.useState('calendar');
  const [customers, setCustomers] = React.useState([]);
  const [customerSearch, setCustomerSearch] = React.useState('');
  const [selectedCustomerId, setSelectedCustomerId] = React.useState('');
  const [employees, setEmployees] = React.useState([]);

  const [month, setMonth] = React.useState(String(now.getMonth() + 1));
  const [year, setYear] = React.useState(String(now.getFullYear()));
  const [statusFilter, setStatusFilter] = React.useState('');
  const [requestStatusFilter, setRequestStatusFilter] = React.useState('');

  const [calendarItems, setCalendarItems] = React.useState([]);
  const [changeRequests, setChangeRequests] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [refreshTick, setRefreshTick] = React.useState(0);

  // Edit Calendar Item Drawer
  const [editingItem, setEditingItem] = React.useState(null);
  const [editForm, setEditForm] = React.useState({});
  const [savingEdit, setSavingEdit] = React.useState(false);

  // Review Change Request Drawer
  const [reviewingReq, setReviewingReq] = React.useState(null);
  const [reviewForm, setReviewForm] = React.useState({
    status: 'APPROVED',
    adminResponse: '',
    rejectionReason: '',
  });
  const [savingReview, setSavingReview] = React.useState(false);

  React.useEffect(() => {
    loadEmployees({ page: 1, limit: 200 })
      .then((list) => setEmployees(Array.isArray(list) ? list : []))
      .catch(() => setEmployees([]));
  }, []);

  React.useEffect(() => {
    let active = true;
    loadCalendarCustomers(customerSearch)
      .then((list) => {
        if (!active) return;
        setCustomers(list);
        if (!selectedCustomerId && list.length > 0) {
          setSelectedCustomerId(String(list[0].id));
        }
      })
      .catch((err) => {
        if (active) toast.error(crmError(err));
      });
    return () => {
      active = false;
    };
  }, [customerSearch, refreshTick]);

  React.useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      selectedCustomerId
        ? loadCustomerCalendar({
            customerId: selectedCustomerId,
            month: month || undefined,
            year: year || undefined,
            status: statusFilter || undefined,
          })
        : Promise.resolve([]),
      loadChangeRequests({
        customerId: selectedCustomerId || undefined,
        status: requestStatusFilter || undefined,
      }),
    ])
      .then(([items, reqs]) => {
        if (!active) return;
        setCalendarItems(items);
        setChangeRequests(reqs);
      })
      .catch((err) => {
        if (active) toast.error(crmError(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedCustomerId, month, year, statusFilter, requestStatusFilter, refreshTick]);

  const openEditDrawer = (item) => {
    setEditingItem(item);
    setEditForm({
      title: item.title || '',
      workType: item.workType || 'REEL',
      scheduledDate: fmtDate(item.scheduledDate),
      scheduledTime: item.scheduledTime || '',
      topic: item.topic || '',
      caption: item.caption || '',
      description: item.description || '',
      assignedToId: item.assignedToId ? String(item.assignedToId) : '',
      status: item.status || 'SCHEDULED',
      customerRemarks: item.customerRemarks || '',
      internalNotes: item.internalNotes || '',
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingItem || savingEdit) return;
    const isFrozen = FROZEN_STATUSES.has(String(editingItem.status || '').toUpperCase());
    setSavingEdit(true);
    try {
      const payload = isFrozen
        ? {
            customerRemarks: editForm.customerRemarks,
            internalNotes: editForm.internalNotes,
          }
        : {
            title: editForm.title,
            workType: editForm.workType,
            scheduledDate: editForm.scheduledDate,
            scheduledTime: editForm.scheduledTime || null,
            topic: editForm.topic || null,
            caption: editForm.caption || null,
            description: editForm.description || null,
            assignedToId: editForm.assignedToId ? Number(editForm.assignedToId) : null,
            status: editForm.status,
            customerRemarks: editForm.customerRemarks || null,
            internalNotes: editForm.internalNotes || null,
          };
      await editCalendarItem(editingItem.id, payload);
      toast.success('Calendar item updated & synchronized');
      setEditingItem(null);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      toast.error(crmError(err));
    } finally {
      setSavingEdit(false);
    }
  };

  const openReviewDrawer = (req, defaultStatus = 'APPROVED') => {
    setReviewingReq(req);
    setReviewForm({
      status: defaultStatus,
      adminResponse: req.adminResponse || '',
      rejectionReason: req.rejectionReason || '',
    });
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!reviewingReq || savingReview) return;
    if (reviewForm.status === 'REJECTED' && !reviewForm.rejectionReason.trim()) {
      toast.error('Please provide a rejection reason.');
      return;
    }
    setSavingReview(true);
    try {
      await reviewChangeRequest(reviewingReq.id, {
        status: reviewForm.status,
        adminResponse: reviewForm.adminResponse.trim() || undefined,
        rejectionReason:
          reviewForm.status === 'REJECTED'
            ? reviewForm.rejectionReason.trim()
            : undefined,
      });
      toast.success(`Request marked as ${reviewForm.status.replace(/_/g, ' ')}`);
      setReviewingReq(null);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      toast.error(crmError(err));
    } finally {
      setSavingReview(false);
    }
  };

  const selectedCustomer = customers.find((c) => String(c.id) === String(selectedCustomerId));
  const pendingCount = changeRequests.filter((r) =>
    ['PENDING', 'UNDER_REVIEW'].includes(String(r.status || '').toUpperCase()),
  ).length;

  return (
    <div className="space-y-5 pb-20">
      <PageTitleCard
        moduleName="Customer Management"
        breadcrumb="Content Calendar"
        title="Customer Content Calendar"
        description="Manage customer-wise deliverables, reschedule or reassign tasks, and review customer customization requests."
        icon={Calendar}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => setRefreshTick((t) => t + 1)}
            className="h-9 gap-1.5 rounded-xl border-slate-200 bg-white text-xs font-semibold"
          >
            <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        }
      />

      {/* Customer Selector Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3">
        <div className="grid gap-3 md:grid-cols-12 md:items-end">
          <div className="md:col-span-4">
            <Label className="mb-1 block text-xs font-semibold text-slate-600">
              Search Subscribed Customer
            </Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-slate-400" />
              <Input
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                placeholder="Search customer name..."
                className="h-9 rounded-xl pl-9 text-xs"
              />
            </div>
          </div>
          <div className="md:col-span-5">
            <Label className="mb-1 block text-xs font-semibold text-slate-600">
              Active Customer
            </Label>
            <select
              value={selectedCustomerId}
              onChange={(e) => setSelectedCustomerId(e.target.value)}
              className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800"
            >
              {customers.length === 0 && <option value="">No subscribed customers found</option>}
              {customers.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name}
                  {c.openChangeRequests > 0 ? ` (${c.openChangeRequests} open requests)` : ''}
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-2 md:col-span-3 md:justify-end">
            <Button
              type="button"
              size="sm"
              variant={tab === 'calendar' ? 'default' : 'outline'}
              onClick={() => setTab('calendar')}
              className={`h-9 rounded-xl text-xs font-semibold ${
                tab === 'calendar' ? 'bg-[#173D30] text-white' : ''
              }`}
            >
              Calendar ({calendarItems.length})
            </Button>
            <Button
              type="button"
              size="sm"
              variant={tab === 'requests' ? 'default' : 'outline'}
              onClick={() => setTab('requests')}
              className={`h-9 rounded-xl text-xs font-semibold ${
                tab === 'requests' ? 'bg-[#173D30] text-white' : ''
              }`}
            >
              Requests ({pendingCount})
            </Button>
          </div>
        </div>

        {selectedCustomer && (
          <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-2.5 text-xs text-slate-600">
            <span className="font-semibold text-slate-800">{selectedCustomer.name}</span>
            {selectedCustomer.planName && (
              <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-medium text-[#173D30]">
                Plan: {selectedCustomer.planName}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Tab 1: Calendar Items */}
      {tab === 'calendar' && (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 bg-slate-50/70 p-4">
            <select
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
            >
              <option value="">All Months</option>
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                <option key={m} value={String(m)}>
                  {new Date(2026, m - 1, 1).toLocaleString('en-US', { month: 'long' })}
                </option>
              ))}
            </select>
            <Input
              type="number"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              placeholder="Year"
              className="h-8 w-24 rounded-lg text-xs"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
            >
              <option value="">All Statuses</option>
              {WORK_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-14 text-xs text-slate-500">
              <Loader2 className="size-4 animate-spin" />
              Loading customer calendar…
            </div>
          ) : calendarItems.length === 0 ? (
            <div className="py-14 text-center text-xs text-slate-500">
              No calendar items found for the selected customer and period.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/60 text-[11px] font-bold uppercase text-slate-500">
                    <th className="py-3 px-4">Deliverable</th>
                    <th className="py-3 px-3">Type</th>
                    <th className="py-3 px-3">Scheduled Date</th>
                    <th className="py-3 px-3">Assigned To</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {calendarItems.map((item) => {
                    const isRescheduled =
                      item.originalScheduledDate &&
                      fmtDate(item.originalScheduledDate) !== fmtDate(item.scheduledDate);
                    const assigneeName = item.assignedTo
                      ? `${item.assignedTo.firstName || ''} ${item.assignedTo.lastName || ''}`.trim()
                      : '';
                    return (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 max-w-[260px]">
                          <p className="font-semibold text-slate-900 truncate">{item.title}</p>
                          {item.topic && (
                            <p className="text-[11px] text-slate-500 truncate">
                              Topic: {item.topic}
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                            {String(item.workType || '').replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <div className="font-medium text-slate-800">
                            {fmtDate(item.scheduledDate)}
                            {item.scheduledTime ? ` · ${item.scheduledTime}` : ''}
                          </div>
                          {isRescheduled && (
                            <div className="text-[10px] text-amber-700">
                              Orig: {fmtDate(item.originalScheduledDate)}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          {assigneeName ? (
                            <span className="inline-flex items-center gap-1 text-slate-700">
                              <User className="size-3 text-slate-400" />
                              {assigneeName}
                            </span>
                          ) : (
                            <span className="text-slate-400">Unassigned</span>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <StatusPill status={item.status} />
                        </td>
                        <td className="py-3 px-4 text-right">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => openEditDrawer(item)}
                            className="h-7 gap-1 rounded-lg border-slate-200 px-2.5 text-[11px] font-semibold"
                          >
                            <Edit3 className="size-3" />
                            Edit
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Customization Requests */}
      {tab === 'requests' && (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 bg-slate-50/70 p-4">
            <select
              value={requestStatusFilter}
              onChange={(e) => setRequestStatusFilter(e.target.value)}
              className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
            >
              {REQUEST_STATUSES.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-14 text-xs text-slate-500">
              <Loader2 className="size-4 animate-spin" />
              Loading customization requests…
            </div>
          ) : changeRequests.length === 0 ? (
            <div className="py-14 text-center text-xs text-slate-500">
              No customization requests found.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {changeRequests.map((req) => {
                const isActionable = ['PENDING', 'UNDER_REVIEW'].includes(
                  String(req.status || '').toUpperCase(),
                );
                return (
                  <div
                    key={req.id}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="space-y-1.5 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-slate-900">
                          {req.work?.title || `Work #${req.workId}`}
                        </span>
                        <StatusPill status={req.status} />
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                          {req.requestType}
                        </span>
                      </div>
                      {req.customer?.name && (
                        <p className="text-[11px] font-medium text-slate-600">
                          Customer: {req.customer.name}
                        </p>
                      )}
                      {req.reason && (
                        <p className="text-slate-700">
                          <span className="font-semibold">Customer note:</span> {req.reason}
                        </p>
                      )}
                      <div className="flex flex-wrap gap-3 text-[11px] text-slate-500">
                        {req.requestedDate && (
                          <span>Requested Date: {fmtDate(req.requestedDate)}</span>
                        )}
                        {req.requestedTime && <span>Time: {req.requestedTime}</span>}
                        {req.requestedTopic && <span>Topic: {req.requestedTopic}</span>}
                      </div>
                      {(req.adminResponse || req.rejectionReason) && (
                        <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-700">
                          <span className="font-semibold">Admin Response: </span>
                          {req.rejectionReason || req.adminResponse}
                        </div>
                      )}
                    </div>

                    {isActionable && (
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => openReviewDrawer(req, 'APPROVED')}
                          className="h-8 gap-1 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold"
                        >
                          <CheckCircle2 className="size-3.5" />
                          Approve
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => openReviewDrawer(req, 'REJECTED')}
                          className="h-8 gap-1 rounded-lg border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold"
                        >
                          <XCircle className="size-3.5" />
                          Reject
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Edit Calendar Item Drawer */}
      <FormDrawer
        open={Boolean(editingItem)}
        onOpenChange={(next) => {
          if (!next && !savingEdit) setEditingItem(null);
        }}
        title={editingItem ? `Edit: ${editingItem.title}` : 'Edit Calendar Item'}
        description={
          editingItem && FROZEN_STATUSES.has(String(editingItem.status || '').toUpperCase())
            ? 'This deliverable is completed/closed. Its schedule and content are preserved; only remarks and internal notes can be edited.'
            : 'Changes synchronize automatically to the Customer App and assigned Employee App.'
        }
        onSubmit={handleSaveEdit}
        loading={savingEdit}
        submitLabel="Save Changes"
      >
        {editingItem && (
          <div className="grid gap-3 sm:grid-cols-2">
            {!FROZEN_STATUSES.has(String(editingItem.status || '').toUpperCase()) && (
              <>
                <div className="sm:col-span-2">
                  <Label className="mb-1 block text-xs">Title</Label>
                  <Input
                    required
                    value={editForm.title || ''}
                    onChange={(e) => setEditForm((p) => ({ ...p, title: e.target.value }))}
                  />
                </div>
                <div>
                  <Label className="mb-1 block text-xs">Scheduled Date</Label>
                  <Input
                    type="date"
                    required
                    value={editForm.scheduledDate || ''}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, scheduledDate: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <Label className="mb-1 block text-xs">Scheduled Time</Label>
                  <Input
                    value={editForm.scheduledTime || ''}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, scheduledTime: e.target.value }))
                    }
                    placeholder="e.g. 11:00 AM"
                  />
                </div>
                <div>
                  <Label className="mb-1 block text-xs">Work Type</Label>
                  <select
                    value={editForm.workType || 'REEL'}
                    onChange={(e) => setEditForm((p) => ({ ...p, workType: e.target.value }))}
                    className="h-9 w-full rounded-md border border-slate-200 bg-white px-2 text-xs"
                  >
                    {WORK_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t.replace(/_/g, ' ')}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label className="mb-1 block text-xs">Status</Label>
                  <select
                    value={editForm.status || 'SCHEDULED'}
                    onChange={(e) => setEditForm((p) => ({ ...p, status: e.target.value }))}
                    className="h-9 w-full rounded-md border border-slate-200 bg-white px-2 text-xs"
                  >
                    {WORK_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s.replace(/_/g, ' ')}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <Label className="mb-1 block text-xs">Assigned Employee</Label>
                  <select
                    value={editForm.assignedToId || ''}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, assignedToId: e.target.value }))
                    }
                    className="h-9 w-full rounded-md border border-slate-200 bg-white px-2 text-xs"
                  >
                    <option value="">Unassigned</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={String(emp.id)}>
                        {emp.name}
                        {emp.department ? ` (${emp.department})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <Label className="mb-1 block text-xs">Topic</Label>
                  <Input
                    value={editForm.topic || ''}
                    onChange={(e) => setEditForm((p) => ({ ...p, topic: e.target.value }))}
                  />
                </div>
                <div className="sm:col-span-2">
                  <Label className="mb-1 block text-xs">Caption</Label>
                  <textarea
                    rows={3}
                    value={editForm.caption || ''}
                    onChange={(e) => setEditForm((p) => ({ ...p, caption: e.target.value }))}
                    className="w-full rounded-md border border-slate-200 p-2 text-xs"
                  />
                </div>
              </>
            )}
            <div className="sm:col-span-2">
              <Label className="mb-1 block text-xs">Customer-Facing Remarks</Label>
              <textarea
                rows={2}
                value={editForm.customerRemarks || ''}
                onChange={(e) =>
                  setEditForm((p) => ({ ...p, customerRemarks: e.target.value }))
                }
                className="w-full rounded-md border border-slate-200 p-2 text-xs"
              />
            </div>
            <div className="sm:col-span-2">
              <Label className="mb-1 block text-xs">Internal Notes (Admin/Staff only)</Label>
              <textarea
                rows={2}
                value={editForm.internalNotes || ''}
                onChange={(e) =>
                  setEditForm((p) => ({ ...p, internalNotes: e.target.value }))
                }
                className="w-full rounded-md border border-slate-200 p-2 text-xs"
              />
            </div>
          </div>
        )}
      </FormDrawer>

      {/* Review Change Request Drawer */}
      <FormDrawer
        open={Boolean(reviewingReq)}
        onOpenChange={(next) => {
          if (!next && !savingReview) setReviewingReq(null);
        }}
        title="Review Customization Request"
        description={reviewingReq?.work?.title || 'Customer request'}
        onSubmit={handleSubmitReview}
        loading={savingReview}
        submitLabel="Submit Decision"
      >
        {reviewingReq && (
          <div className="space-y-3 text-xs">
            <div>
              <Label className="mb-1 block text-xs">Decision</Label>
              <select
                value={reviewForm.status}
                onChange={(e) => setReviewForm((p) => ({ ...p, status: e.target.value }))}
                className="h-9 w-full rounded-md border border-slate-200 bg-white px-2 text-xs"
              >
                <option value="APPROVED">Approve & Apply Changes</option>
                <option value="UNDER_REVIEW">Mark Under Review</option>
                <option value="REJECTED">Reject Request</option>
                <option value="COMPLETED">Mark Completed</option>
              </select>
            </div>
            {reviewForm.status === 'REJECTED' ? (
              <div>
                <Label className="mb-1 block text-xs">Rejection Reason (Required)</Label>
                <textarea
                  rows={3}
                  required
                  value={reviewForm.rejectionReason}
                  onChange={(e) =>
                    setReviewForm((p) => ({ ...p, rejectionReason: e.target.value }))
                  }
                  placeholder="Explain why this change cannot be accommodated..."
                  className="w-full rounded-md border border-slate-200 p-2 text-xs"
                />
              </div>
            ) : (
              <div>
                <Label className="mb-1 block text-xs">Admin Response</Label>
                <textarea
                  rows={3}
                  value={reviewForm.adminResponse}
                  onChange={(e) =>
                    setReviewForm((p) => ({ ...p, adminResponse: e.target.value }))
                  }
                  placeholder="Optional note to customer & assigned employee..."
                  className="w-full rounded-md border border-slate-200 p-2 text-xs"
                />
              </div>
            )}
          </div>
        )}
      </FormDrawer>
    </div>
  );
}
