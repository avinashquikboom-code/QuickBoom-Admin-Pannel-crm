'use client';

import * as React from 'react';
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  Film,
  Image as ImageIcon,
  Layers,
  List as ListIcon,
  Loader2,
  Megaphone,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  User,
  X,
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
  createCalendarItem,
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
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const TYPE_META = {
  REEL: {
    label: 'Reel',
    pill: 'border-violet-200 bg-violet-50 text-violet-800',
    dot: 'bg-violet-500',
    icon: Film,
  },
  CREATIVE_POST: {
    label: 'Creative Post',
    pill: 'border-sky-200 bg-sky-50 text-sky-800',
    dot: 'bg-sky-500',
    icon: ImageIcon,
  },
  STORY: {
    label: 'Story',
    pill: 'border-amber-200 bg-amber-50 text-amber-800',
    dot: 'bg-amber-500',
    icon: Sparkles,
  },
  INFLUENCER_PROMOTION: {
    label: 'Influencer',
    pill: 'border-pink-200 bg-pink-50 text-pink-800',
    dot: 'bg-pink-500',
    icon: User,
  },
  AD_CAMPAIGN: {
    label: 'Ad Campaign',
    pill: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    dot: 'bg-emerald-500',
    icon: Megaphone,
  },
  ANALYTICS_REPORT: {
    label: 'Report',
    pill: 'border-indigo-200 bg-indigo-50 text-indigo-800',
    dot: 'bg-indigo-500',
    icon: Layers,
  },
  OTHER: {
    label: 'Other',
    pill: 'border-slate-200 bg-slate-50 text-slate-700',
    dot: 'bg-slate-400',
    icon: Layers,
  },
};

const istFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function toIstDateKey(value) {
  if (!value) return '';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    return value.trim();
  }
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value).slice(0, 10);
  return istFormatter.format(d);
}

function formatReadableIstDate(dateKey) {
  if (!dateKey) return '—';
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 6, 0, 0));
  return dt.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function parseDateKey(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  return { year: y, month: m, day: d };
}

function makeDateKey(y, m, d) {
  const dt = new Date(Date.UTC(y, m - 1, d, 6, 0, 0));
  return istFormatter.format(dt);
}

function buildMonthGrid(year, month) {
  const firstDay = new Date(Date.UTC(year, month - 1, 1, 6, 0, 0));
  // Mon=0 .. Sun=6
  const startOffset = (firstDay.getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(year, month, 0, 6, 0, 0)).getUTCDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;
  const cells = [];
  for (let i = 0; i < totalCells; i++) {
    const dayNum = i - startOffset + 1;
    const dt = new Date(Date.UTC(year, month - 1, dayNum, 6, 0, 0));
    const key = istFormatter.format(dt);
    cells.push({
      key,
      day: dt.getUTCDate(),
      inMonth: dayNum >= 1 && dayNum <= daysInMonth,
    });
  }
  return cells;
}

function buildWeekDays(anchorKey) {
  const { year, month, day } = parseDateKey(anchorKey);
  const dt = new Date(Date.UTC(year, month - 1, day, 6, 0, 0));
  const mondayOffset = (dt.getUTCDay() + 6) % 7;
  const days = [];
  for (let i = 0; i < 7; i++) {
    const cur = new Date(dt.getTime() + (i - mondayOffset) * 86400000);
    days.push({
      key: istFormatter.format(cur),
      day: cur.getUTCDate(),
      weekday: WEEKDAYS[i],
      inMonth: cur.getUTCMonth() + 1 === month,
    });
  }
  return days;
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
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${
        styles[s] || 'border-slate-200 bg-slate-50 text-slate-600'
      }`}
    >
      {s.replace(/_/g, ' ') || 'UNKNOWN'}
    </span>
  );
}

function statusDotClass(status) {
  const s = String(status || '').toUpperCase();
  if (s === 'COMPLETED' || s === 'APPROVED') return 'bg-emerald-500';
  if (s === 'ASSIGNED' || s === 'IN_PROGRESS') return 'bg-sky-500';
  if (s === 'UNDER_REVIEW') return 'bg-amber-500';
  if (s === 'CANCELLED') return 'bg-rose-500';
  return 'bg-slate-400';
}

export default function ContentCalendarPage() {
  const todayKey = React.useMemo(() => istFormatter.format(new Date()), []);
  const todayParts = React.useMemo(() => parseDateKey(todayKey), [todayKey]);

  const [tab, setTab] = React.useState('calendar'); // 'calendar' | 'requests'
  const [viewMode, setViewMode] = React.useState('month'); // 'month' | 'week' | 'day' | 'list'
  const [customers, setCustomers] = React.useState([]);
  const [customerSearch, setCustomerSearch] = React.useState('');
  const [selectedCustomerId, setSelectedCustomerId] = React.useState('');
  const [employees, setEmployees] = React.useState([]);

  const [month, setMonth] = React.useState(todayParts.month);
  const [year, setYear] = React.useState(todayParts.year);
  const [selectedDateKey, setSelectedDateKey] = React.useState(null);
  const [anchorDateKey, setAnchorDateKey] = React.useState(todayKey);
  const [statusFilter, setStatusFilter] = React.useState('');
  const [requestStatusFilter, setRequestStatusFilter] = React.useState('');

  const [calendarItems, setCalendarItems] = React.useState([]);
  const [changeRequests, setChangeRequests] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [refreshTick, setRefreshTick] = React.useState(0);

  // Edit / Create Calendar Item Drawer
  const [editingItem, setEditingItem] = React.useState(null);
  const [creatingMode, setCreatingMode] = React.useState(false);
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
            month: String(month),
            year: String(year),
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
        // Deduplicate by record ID
        const deduped = [];
        const seen = new Set();
        for (const item of items) {
          if (item?.id && !seen.has(item.id)) {
            seen.add(item.id);
            deduped.push(item);
          }
        }
        setCalendarItems(deduped);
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

  // Group items by IST date key
  const itemsByDate = React.useMemo(() => {
    const map = {};
    for (const item of calendarItems) {
      const key = toIstDateKey(item.scheduledDate || item.date);
      if (!key) continue;
      if (!map[key]) map[key] = [];
      map[key].push(item);
    }
    return map;
  }, [calendarItems]);

  const openRequestsByWorkId = React.useMemo(() => {
    const map = {};
    for (const req of changeRequests) {
      if (['PENDING', 'UNDER_REVIEW'].includes(String(req.status || '').toUpperCase())) {
        if (!map[req.workId]) map[req.workId] = [];
        map[req.workId].push(req);
      }
    }
    return map;
  }, [changeRequests]);

  const monthGrid = React.useMemo(() => buildMonthGrid(year, month), [year, month]);
  const weekDays = React.useMemo(() => buildWeekDays(anchorDateKey), [anchorDateKey]);

  const selectDate = (dateKey) => {
    setSelectedDateKey(dateKey);
    setAnchorDateKey(dateKey);
    const parsed = parseDateKey(dateKey);
    if (parsed.month !== month || parsed.year !== year) {
      setMonth(parsed.month);
      setYear(parsed.year);
    }
  };

  const navigatePrev = () => {
    if (viewMode === 'week') {
      const { year: y, month: m, day: d } = parseDateKey(anchorDateKey);
      const prevKey = makeDateKey(y, m, d - 7);
      const p = parseDateKey(prevKey);
      setAnchorDateKey(prevKey);
      setMonth(p.month);
      setYear(p.year);
      if (selectedDateKey) setSelectedDateKey(prevKey);
      return;
    }
    if (viewMode === 'day') {
      const { year: y, month: m, day: d } = parseDateKey(selectedDateKey || anchorDateKey);
      const prevKey = makeDateKey(y, m, d - 1);
      selectDate(prevKey);
      return;
    }
    if (month === 1) {
      setMonth(12);
      setYear((y) => y - 1);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const navigateNext = () => {
    if (viewMode === 'week') {
      const { year: y, month: m, day: d } = parseDateKey(anchorDateKey);
      const nextKey = makeDateKey(y, m, d + 7);
      const p = parseDateKey(nextKey);
      setAnchorDateKey(nextKey);
      setMonth(p.month);
      setYear(p.year);
      if (selectedDateKey) setSelectedDateKey(nextKey);
      return;
    }
    if (viewMode === 'day') {
      const { year: y, month: m, day: d } = parseDateKey(selectedDateKey || anchorDateKey);
      const nextKey = makeDateKey(y, m, d + 1);
      selectDate(nextKey);
      return;
    }
    if (month === 12) {
      setMonth(1);
      setYear((y) => y + 1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    setMonth(todayParts.month);
    setYear(todayParts.year);
    setAnchorDateKey(todayKey);
    setSelectedDateKey(todayKey);
  };

  const openEditDrawer = (item) => {
    setCreatingMode(false);
    setEditingItem(item);
    setEditForm({
      title: item.title || '',
      workType: item.workType || 'REEL',
      scheduledDate: toIstDateKey(item.scheduledDate || item.date),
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

  const openCreateDrawer = (dateKey) => {
    setCreatingMode(true);
    setEditingItem({ id: 'new' });
    setEditForm({
      title: '',
      workType: 'REEL',
      scheduledDate: dateKey || selectedDateKey || todayKey,
      scheduledTime: '11:00 AM',
      topic: '',
      caption: '',
      description: '',
      assignedToId: '',
      status: 'SCHEDULED',
      customerRemarks: '',
      internalNotes: '',
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingItem || savingEdit) return;
    setSavingEdit(true);
    try {
      if (creatingMode) {
        if (!selectedCustomerId) {
          toast.error('Select a customer first.');
          setSavingEdit(false);
          return;
        }
        await createCalendarItem(selectedCustomerId, {
          title: editForm.title.trim(),
          workType: editForm.workType,
          scheduledDate: editForm.scheduledDate,
          scheduledTime: editForm.scheduledTime || '11:00 AM',
          assignedToId: editForm.assignedToId ? Number(editForm.assignedToId) : undefined,
          description: editForm.description || undefined,
          notes: editForm.customerRemarks || undefined,
        });
        toast.success('Schedule created & synchronized');
      } else {
        const isFrozen = FROZEN_STATUSES.has(String(editingItem.status || '').toUpperCase());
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
        toast.success('Schedule updated & synchronized to Customer & Employee Apps');
      }
      if (editForm.scheduledDate) {
        const p = parseDateKey(editForm.scheduledDate);
        if (p.month === month && p.year === year) {
          setSelectedDateKey(editForm.scheduledDate);
        }
      }
      setEditingItem(null);
      setCreatingMode(false);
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
          reviewForm.status === 'REJECTED' ? reviewForm.rejectionReason.trim() : undefined,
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
  const activeDayKey = selectedDateKey || (viewMode === 'day' ? anchorDateKey : null);
  const selectedDayItems = activeDayKey ? itemsByDate[activeDayKey] || [] : [];

  const renderDateDetailsPanel = (isMobileSheet = false) => {
    if (!activeDayKey) return null;
    return (
      <div
        className={
          isMobileSheet
            ? 'space-y-4'
            : 'rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:sticky lg:top-4 space-y-4'
        }
      >
        <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#16A34A]">
              Selected Date
            </p>
            <h3 className="text-base font-extrabold text-[#172B24]">
              {formatReadableIstDate(activeDayKey)}
            </h3>
            <p className="text-xs text-slate-500">
              {selectedDayItems.length} deliverable{selectedDayItems.length === 1 ? '' : 's'} scheduled
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {selectedCustomerId && (
              <Button
                type="button"
                size="sm"
                onClick={() => openCreateDrawer(activeDayKey)}
                className="h-8 gap-1 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold"
              >
                <Plus className="size-3.5" />
                Add
              </Button>
            )}
            {!isMobileSheet && (
              <button
                type="button"
                onClick={() => setSelectedDateKey(null)}
                aria-label="Close date panel"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="size-4" />
              </button>
            )}
          </div>
        </div>

        {selectedDayItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 py-10 text-center text-xs text-slate-500">
            <CalendarIcon className="mx-auto mb-2 size-6 text-slate-300" />
            No deliverables scheduled on this date.
          </div>
        ) : (
          <div className="space-y-3 max-h-[65vh] overflow-y-auto pr-1">
            {selectedDayItems.map((item) => {
              const typeInfo = TYPE_META[item.workType] || TYPE_META.OTHER;
              const TypeIcon = typeInfo.icon;
              const assigneeName = item.assignedTo
                ? `${item.assignedTo.firstName || ''} ${item.assignedTo.lastName || ''}`.trim()
                : '';
              const isRescheduled =
                item.originalScheduledDate &&
                toIstDateKey(item.originalScheduledDate) !==
                  toIstDateKey(item.scheduledDate || item.date);
              const itemRequests = openRequestsByWorkId[item.id] || [];

              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 space-y-2.5 transition hover:border-emerald-200"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold ${typeInfo.pill}`}
                      >
                        <TypeIcon className="size-3" />
                        {typeInfo.label}
                      </span>
                      <h4 className="mt-1.5 text-xs font-bold text-slate-900 break-words">
                        {item.title}
                      </h4>
                    </div>
                    <StatusPill status={item.status} />
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600">
                    {item.scheduledTime && (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="size-3 text-slate-400" />
                        {item.scheduledTime}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1">
                      <User className="size-3 text-slate-400" />
                      {assigneeName || 'Unassigned'}
                    </span>
                  </div>

                  {isRescheduled && (
                    <div className="rounded-lg bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-800">
                      Rescheduled (Orig: {toIstDateKey(item.originalScheduledDate)})
                    </div>
                  )}

                  {item.topic && (
                    <p className="text-[11px] text-slate-700">
                      <span className="font-semibold">Topic:</span> {item.topic}
                    </p>
                  )}

                  {item.customerRemarks && (
                    <p className="text-[11px] text-slate-600">
                      <span className="font-semibold">Remarks:</span> {item.customerRemarks}
                    </p>
                  )}

                  {itemRequests.length > 0 && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50/80 p-2 space-y-1.5">
                      <div className="text-[10px] font-bold uppercase text-amber-800">
                        Customer Change Request ({itemRequests[0].requestType})
                      </div>
                      {itemRequests[0].reason && (
                        <p className="text-[11px] text-amber-900">{itemRequests[0].reason}</p>
                      )}
                      <div className="flex gap-1.5 pt-1">
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => openReviewDrawer(itemRequests[0], 'APPROVED')}
                          className="h-6 rounded-md bg-[#16A34A] px-2 text-[10px] font-semibold text-white"
                        >
                          Approve
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => openReviewDrawer(itemRequests[0], 'REJECTED')}
                          className="h-6 rounded-md border-rose-200 bg-white px-2 text-[10px] font-semibold text-rose-700"
                        >
                          Reject
                        </Button>
                      </div>
                    </div>
                  )}

                  <div className="flex justify-end pt-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => openEditDrawer(item)}
                      className="h-7 gap-1 rounded-lg border-slate-200 bg-white px-2.5 text-[11px] font-semibold hover:border-emerald-300"
                    >
                      <Edit3 className="size-3" />
                      Edit Schedule
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5 pb-20">
      <PageTitleCard
        moduleName="Customer Management"
        breadcrumb="Content Calendar"
        title="Customer Content Calendar"
        description="Interactive monthly, weekly & daily deliverable schedule with real-time Customer & Employee synchronization."
        icon={CalendarIcon}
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

      {/* Customer & Mode Selector Bar */}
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
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs text-slate-600">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-slate-800">{selectedCustomer.name}</span>
              {selectedCustomer.planName && (
                <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-medium text-[#173D30]">
                  Plan: {selectedCustomer.planName}
                </span>
              )}
            </div>
            <span className="text-[11px] text-slate-400">Timezone: Asia/Kolkata (IST)</span>
          </div>
        )}
      </div>

      {/* Tab 1: Interactive Visual Calendar */}
      {tab === 'calendar' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
          <div
            className={
              selectedDateKey && viewMode !== 'day'
                ? 'lg:col-span-8 space-y-4'
                : viewMode === 'day'
                  ? 'lg:col-span-12 space-y-4'
                  : 'lg:col-span-12 space-y-4'
            }
          >
            {/* Calendar Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={navigatePrev}
                  aria-label="Previous"
                  className="h-8 w-8 rounded-lg p-0"
                >
                  <ChevronLeft className="size-4" />
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={goToday}
                  className="h-8 rounded-lg px-3 text-xs font-semibold"
                >
                  Today
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={navigateNext}
                  aria-label="Next"
                  className="h-8 w-8 rounded-lg p-0"
                >
                  <ChevronRight className="size-4" />
                </Button>

                <select
                  aria-label="Select month"
                  value={month}
                  onChange={(e) => setMonth(Number(e.target.value))}
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-800"
                >
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                    <option key={m} value={m}>
                      {new Date(2026, m - 1, 1).toLocaleString('en-US', { month: 'long' })}
                    </option>
                  ))}
                </select>
                <Input
                  aria-label="Select year"
                  type="number"
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value) || todayParts.year)}
                  className="h-8 w-20 rounded-lg text-xs font-semibold"
                />
                <select
                  aria-label="Filter by status"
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

              <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
                {[
                  { key: 'month', label: 'Month' },
                  { key: 'week', label: 'Week' },
                  { key: 'day', label: 'Day' },
                  { key: 'list', label: 'List' },
                ].map((v) => (
                  <button
                    key={v.key}
                    type="button"
                    onClick={() => {
                      setViewMode(v.key);
                      if (v.key === 'day' && !selectedDateKey) {
                        setSelectedDateKey(anchorDateKey || todayKey);
                      }
                    }}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                      viewMode === v.key
                        ? 'bg-[#173D30] text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
            </div>

            {loading ? (
              <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white py-16 text-xs text-slate-500">
                <Loader2 className="size-4 animate-spin" />
                Loading customer content calendar…
              </div>
            ) : viewMode === 'month' ? (
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
                <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50/80 text-center text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {WEEKDAYS.map((wd) => (
                    <div key={wd} className="py-2.5">
                      {wd}
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-7 divide-x divide-y divide-slate-100">
                  {monthGrid.map((cell) => {
                    const dayItems = itemsByDate[cell.key] || [];
                    const isToday = cell.key === todayKey;
                    const isSelected = cell.key === selectedDateKey;
                    const visible = dayItems.slice(0, 3);
                    const overflow = dayItems.length - visible.length;

                    return (
                      <div
                        key={cell.key}
                        role="button"
                        tabIndex={0}
                        onClick={() => selectDate(cell.key)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            selectDate(cell.key);
                          }
                        }}
                        className={`min-h-[92px] sm:min-h-[112px] cursor-pointer p-1.5 sm:p-2 text-left transition ${
                          !cell.inMonth ? 'bg-slate-50/50 text-slate-400' : 'bg-white'
                        } ${isSelected ? 'ring-2 ring-inset ring-[#16A34A] bg-emerald-50/30' : 'hover:bg-slate-50/80'}`}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className={`inline-flex size-6 items-center justify-center rounded-full text-xs font-bold ${
                              isToday
                                ? 'bg-[#16A34A] text-white'
                                : isSelected
                                  ? 'bg-[#173D30] text-white'
                                  : 'text-slate-700'
                            }`}
                          >
                            {cell.day}
                          </span>
                          {dayItems.length > 0 && (
                            <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                              {dayItems.length}
                            </span>
                          )}
                        </div>

                        <div className="mt-1.5 space-y-1">
                          {visible.map((ev) => {
                            const meta = TYPE_META[ev.workType] || TYPE_META.OTHER;
                            return (
                              <div
                                key={ev.id}
                                className={`flex items-center gap-1 truncate rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${meta.pill}`}
                                title={`${ev.title} (${ev.status})`}
                              >
                                <span
                                  className={`size-1.5 shrink-0 rounded-full ${statusDotClass(ev.status)}`}
                                />
                                <span className="truncate">{ev.title}</span>
                              </div>
                            );
                          })}
                          {overflow > 0 && (
                            <div className="px-1 text-[10px] font-bold text-[#16A34A]">
                              +{overflow} more
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : viewMode === 'week' ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-7">
                {weekDays.map((wd) => {
                  const dayItems = itemsByDate[wd.key] || [];
                  const isToday = wd.key === todayKey;
                  const isSelected = wd.key === selectedDateKey;
                  return (
                    <div
                      key={wd.key}
                      onClick={() => selectDate(wd.key)}
                      className={`cursor-pointer rounded-2xl border bg-white p-3 shadow-2xs transition ${
                        isSelected
                          ? 'border-[#16A34A] ring-1 ring-[#16A34A]'
                          : 'border-slate-200 hover:border-emerald-200'
                      }`}
                    >
                      <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                        <div>
                          <span className="block text-[10px] font-bold uppercase text-slate-400">
                            {wd.weekday}
                          </span>
                          <span
                            className={`text-sm font-extrabold ${
                              isToday ? 'text-[#16A34A]' : 'text-slate-900'
                            }`}
                          >
                            {wd.day}
                          </span>
                        </div>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                          {dayItems.length}
                        </span>
                      </div>
                      <div className="mt-2 space-y-1.5">
                        {dayItems.length === 0 ? (
                          <p className="py-4 text-center text-[11px] text-slate-400">—</p>
                        ) : (
                          dayItems.map((ev) => {
                            const meta = TYPE_META[ev.workType] || TYPE_META.OTHER;
                            return (
                              <div
                                key={ev.id}
                                className={`rounded-lg border p-1.5 text-[11px] ${meta.pill}`}
                              >
                                <div className="flex items-center gap-1 font-bold truncate">
                                  <span
                                    className={`size-1.5 shrink-0 rounded-full ${statusDotClass(ev.status)}`}
                                  />
                                  <span className="truncate">{ev.title}</span>
                                </div>
                                {ev.scheduledTime && (
                                  <div className="text-[10px] opacity-80">{ev.scheduledTime}</div>
                                )}
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : viewMode === 'day' ? (
              renderDateDetailsPanel(false)
            ) : (
              /* Optional List View */
              <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-2xs">
                {calendarItems.length === 0 ? (
                  <div className="py-12 text-center text-xs text-slate-500">
                    No deliverables found for this month.
                  </div>
                ) : (
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase text-slate-500">
                        <th className="py-3 px-4">Deliverable</th>
                        <th className="py-3 px-3">Type</th>
                        <th className="py-3 px-3">Date</th>
                        <th className="py-3 px-3">Assignee</th>
                        <th className="py-3 px-3">Status</th>
                        <th className="py-3 px-4 text-right">Edit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {calendarItems.map((item) => {
                        const assigneeName = item.assignedTo
                          ? `${item.assignedTo.firstName || ''} ${item.assignedTo.lastName || ''}`.trim()
                          : '';
                        return (
                          <tr key={item.id} className="hover:bg-slate-50/60">
                            <td className="py-2.5 px-4 font-semibold text-slate-900">
                              {item.title}
                            </td>
                            <td className="py-2.5 px-3">
                              {(TYPE_META[item.workType] || TYPE_META.OTHER).label}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              {toIstDateKey(item.scheduledDate || item.date)}
                            </td>
                            <td className="py-2.5 px-3">{assigneeName || 'Unassigned'}</td>
                            <td className="py-2.5 px-3">
                              <StatusPill status={item.status} />
                            </td>
                            <td className="py-2.5 px-4 text-right">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => openEditDrawer(item)}
                                className="h-7 rounded-lg px-2.5 text-[11px]"
                              >
                                Edit
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            )}
          </div>

          {/* Desktop Right-Side Selected Date Panel */}
          {selectedDateKey && viewMode !== 'day' && (
            <div className="hidden lg:block lg:col-span-4">
              {renderDateDetailsPanel(false)}
            </div>
          )}
        </div>
      )}

      {/* Mobile & Tablet Date Details Sheet */}
      {tab === 'calendar' && selectedDateKey && viewMode !== 'day' && (
        <div className="lg:hidden">
          <FormDrawer
            open={Boolean(selectedDateKey)}
            onOpenChange={(next) => {
              if (!next) setSelectedDateKey(null);
            }}
            title={formatReadableIstDate(selectedDateKey)}
            description={`${selectedDayItems.length} scheduled deliverable(s)`}
            showFooter={false}
          >
            {renderDateDetailsPanel(true)}
          </FormDrawer>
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
                          <span>Requested Date: {toIstDateKey(req.requestedDate)}</span>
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

      {/* Edit / Create Calendar Item Drawer */}
      <FormDrawer
        open={Boolean(editingItem)}
        onOpenChange={(next) => {
          if (!next && !savingEdit) {
            setEditingItem(null);
            setCreatingMode(false);
          }
        }}
        title={
          creatingMode
            ? 'Add Calendar Schedule'
            : editingItem
              ? `Edit: ${editingItem.title}`
              : 'Edit Calendar Item'
        }
        description={
          !creatingMode &&
          editingItem &&
          FROZEN_STATUSES.has(String(editingItem.status || '').toUpperCase())
            ? 'This deliverable is completed/closed. Its schedule and content are preserved; only remarks and internal notes can be edited.'
            : 'Changes synchronize automatically to the Customer App and assigned Employee App.'
        }
        onSubmit={handleSaveEdit}
        loading={savingEdit}
        submitLabel={creatingMode ? 'Create Schedule' : 'Save Changes'}
      >
        {editingItem && (
          <div className="grid gap-3 sm:grid-cols-2">
            {(creatingMode ||
              !FROZEN_STATUSES.has(String(editingItem.status || '').toUpperCase())) && (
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
                {!creatingMode && (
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
                )}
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
                      <option key={emp.recordId} value={String(emp.recordId)}>
                        {emp.name}
                        {emp.department ? ` (${emp.department})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
                {!creatingMode && (
                  <>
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
                  <Label className="mb-1 block text-xs">Description / Content Instructions</Label>
                  <textarea
                    rows={2}
                    value={editForm.description || ''}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, description: e.target.value }))
                    }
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
            {!creatingMode && (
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
            )}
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
