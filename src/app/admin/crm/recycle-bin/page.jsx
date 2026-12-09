'use client';

import * as React from 'react';
import {
  AlertTriangle,
  Building2,
  Calendar,
  Eye,
  Mail,
  Phone,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  Trash2,
  User,
  UsersRound,
  X,
} from 'lucide-react';
import { AdminSelectCheckbox } from '@/components/admin/bulk-selection';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { Label } from '@/components/common/Label';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/hooks/use-toast';
import {
  bulkPermanentDeleteCustomers,
  crmError,
  getDeletedCustomerDetails,
  loadDeletedCustomers,
  permanentDeleteCustomer,
  restoreCustomer,
  sessionIsSuperAdmin,
  subscribeCustomerRefresh,
} from '@/modules/crm/crm-api';

function formatDateTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function CustomerRecycleBinPage() {
  const isSuperAdmin = sessionIsSuperAdmin();

  const [rows, setRows] = React.useState([]);
  const [total, setTotal] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const [limit] = React.useState(15);
  const [totalPages, setTotalPages] = React.useState(1);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');

  const [searchInput, setSearchInput] = React.useState('');
  const [search, setSearch] = React.useState('');
  const [fromDate, setFromDate] = React.useState('');
  const [toDate, setToDate] = React.useState('');

  // View Details Modal
  const [detailsOpen, setDetailsOpen] = React.useState(false);
  const [detailsLoading, setDetailsLoading] = React.useState(false);
  const [selectedDetails, setSelectedDetails] = React.useState(null);

  // Restore Dialog
  const [restoreTarget, setRestoreTarget] = React.useState(null);
  const [restoring, setRestoring] = React.useState(false);

  // Permanent Delete Dialog (Single or Bulk)
  const [permDeleteTarget, setPermDeleteTarget] = React.useState(null);
  const [permDeleteBulkIds, setPermDeleteBulkIds] = React.useState([]);
  const [permDeleteReason, setPermDeleteReason] = React.useState('');
  const [permDeleting, setPermDeleting] = React.useState(false);

  // Selection state (persisted across page/filter changes; Select All applies to current page only)
  const [selectedIds, setSelectedIds] = React.useState([]);
  const [bulkResult, setBulkResult] = React.useState(null);

  const fetchRecycleBin = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await loadDeletedCustomers({
        page,
        limit,
        search: search || undefined,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      });
      const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      setRows(list);
      setTotal(Number(res?.total ?? list.length));
      setTotalPages(Math.max(1, Number(res?.totalPages ?? 1)));
    } catch (err) {
      setError(crmError(err));
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [page, limit, search, fromDate, toDate]);

  React.useEffect(() => {
    fetchRecycleBin();
  }, [fetchRecycleBin]);

  React.useEffect(() => {
    return subscribeCustomerRefresh(() => {
      fetchRecycleBin();
    });
  }, [fetchRecycleBin]);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setSearch(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const handleOpenDetails = async (row) => {
    setDetailsOpen(true);
    setDetailsLoading(true);
    setSelectedDetails(row);
    try {
      const full = await getDeletedCustomerDetails(row.id);
      if (full) setSelectedDetails({ ...row, ...full });
    } catch (err) {
      toast.error(crmError(err));
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleConfirmRestore = async () => {
    if (!restoreTarget || restoring) return;
    setRestoring(true);
    try {
      await restoreCustomer(restoreTarget.id);
      toast.success(`Customer "${restoreTarget.name}" restored successfully`);
      setSelectedIds((prev) => prev.filter((id) => id !== restoreTarget.id));
      setRestoreTarget(null);
      fetchRecycleBin();
    } catch (err) {
      toast.error(crmError(err));
    } finally {
      setRestoring(false);
    }
  };

  const pageRowIds = React.useMemo(() => rows.map((r) => r.id), [rows]);
  const allPageSelected = pageRowIds.length > 0 && pageRowIds.every((id) => selectedIds.includes(id));
  const somePageSelected = pageRowIds.some((id) => selectedIds.includes(id));

  const toggleSelectAllPage = (checked) => {
    if (checked) {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageRowIds])));
    } else {
      setSelectedIds((prev) => prev.filter((id) => !pageRowIds.includes(id)));
    }
  };

  const toggleSelectRow = (rowId, checked) => {
    if (checked) {
      setSelectedIds((prev) => (prev.includes(rowId) ? prev : [...prev, rowId]));
    } else {
      setSelectedIds((prev) => prev.filter((id) => id !== rowId));
    }
  };

  const clearSelection = () => {
    setSelectedIds([]);
  };

  const openSinglePermDelete = (row) => {
    setPermDeleteTarget(row);
    setPermDeleteBulkIds([]);
    setPermDeleteReason('');
  };

  const openBulkPermDelete = () => {
    if (selectedIds.length === 0) return;
    setPermDeleteTarget(null);
    setPermDeleteBulkIds([...selectedIds]);
    setPermDeleteReason('');
  };

  const closePermDeleteDialog = () => {
    if (permDeleting) return;
    setPermDeleteTarget(null);
    setPermDeleteBulkIds([]);
    setPermDeleteReason('');
  };

  const isBulkPermDelete = permDeleteBulkIds.length > 0;
  const permDeleteOpen = Boolean(permDeleteTarget) || isBulkPermDelete;
  const permDeleteCount = isBulkPermDelete ? permDeleteBulkIds.length : permDeleteTarget ? 1 : 0;

  const handleConfirmPermanentDelete = async () => {
    if (!permDeleteOpen || permDeleting) return;
    const reason =
      permDeleteReason.trim() ||
      (isBulkPermDelete
        ? 'Bulk permanent deletion from Customer Recycle Bin'
        : 'Permanent deletion from Customer Recycle Bin');

    setPermDeleting(true);
    try {
      if (isBulkPermDelete) {
        const res = await bulkPermanentDeleteCustomers(permDeleteBulkIds, reason);
        const deletedIds = Array.isArray(res?.deletedIds) ? res.deletedIds : [];
        const deletedCount = Number(res?.deletedCount ?? deletedIds.length);
        const failedCount = Number(res?.failedCount ?? 0);
        const failures = Array.isArray(res?.results) ? res.results.filter((r) => !r.success) : [];

        if (deletedCount > 0) {
          toast.success(
            failedCount > 0
              ? `${deletedCount} customer(s) permanently deleted, ${failedCount} failed.`
              : `${deletedCount} ${deletedCount === 1 ? 'customer' : 'customers'} permanently deleted.`,
          );
        } else {
          toast.error('Failed to permanently delete selected customers.');
        }

        setBulkResult({
          deletedCount,
          failedCount,
          failures,
        });

        // Clear completed selections (keep only failed IDs if any, or clear all deleted)
        setSelectedIds((prev) => prev.filter((id) => !deletedIds.includes(id)));
        setPermDeleteBulkIds([]);
        setPermDeleteReason('');
        fetchRecycleBin();
      } else if (permDeleteTarget) {
        const res = await permanentDeleteCustomer(permDeleteTarget.id, reason);
        toast.success(
          res?.preservedFinancialRecords
            ? `Customer "${permDeleteTarget.name}" permanently deleted (financial & audit records retained).`
            : `Customer "${permDeleteTarget.name}" permanently deleted.`,
        );
        setSelectedIds((prev) => prev.filter((id) => id !== permDeleteTarget.id));
        setPermDeleteTarget(null);
        setPermDeleteReason('');
        fetchRecycleBin();
      }
    } catch (err) {
      toast.error(crmError(err));
    } finally {
      setPermDeleting(false);
    }
  };

  const clearFilters = () => {
    setSearchInput('');
    setSearch('');
    setFromDate('');
    setToDate('');
    setPage(1);
  };

  return (
    <div className="space-y-6 p-4 md:p-6">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#16A34A]">
            <Trash2 className="size-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl font-bold text-slate-900">Customer Recycle Bin</h1>
              <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-[#15803D]">
                {total} Deleted {total === 1 ? 'Customer' : 'Customers'}
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              View, restore, or permanently delete soft-deleted CRM customers. Deleted customers cannot log in or appear in active modules.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            onClick={fetchRecycleBin}
            disabled={loading}
            className="h-10 rounded-xl bg-[#16A34A] px-4 text-sm font-semibold text-white hover:bg-[#15803D]"
          >
            <RefreshCw className={`mr-2 size-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
          <div className="md:col-span-5">
            <Label className="mb-1.5 block text-xs font-semibold text-slate-600">
              Search Deleted Customers
            </Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by name, phone, email, or customer ID..."
                className="h-10 rounded-xl border-slate-200 pl-9"
              />
            </div>
          </div>

          <div className="md:col-span-3">
            <Label className="mb-1.5 block text-xs font-semibold text-slate-600">
              Deleted From
            </Label>
            <div className="relative">
              <Calendar className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setPage(1);
                  setFromDate(e.target.value);
                }}
                className="h-10 rounded-xl border-slate-200 pl-9"
              />
            </div>
          </div>

          <div className="md:col-span-3">
            <Label className="mb-1.5 block text-xs font-semibold text-slate-600">
              Deleted To
            </Label>
            <div className="relative">
              <Calendar className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                type="date"
                value={toDate}
                onChange={(e) => {
                  setPage(1);
                  setToDate(e.target.value);
                }}
                className="h-10 rounded-xl border-slate-200 pl-9"
              />
            </div>
          </div>

          <div className="md:col-span-1">
            <Button
              type="button"
              variant="outline"
              onClick={clearFilters}
              className="h-10 w-full rounded-xl border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Clear
            </Button>
          </div>
        </div>
      </div>

      {/* Bulk Deletion Result Summary */}
      {bulkResult ? (
        <div
          className={`rounded-2xl border p-4 shadow-sm ${
            bulkResult.failedCount > 0
              ? 'border-amber-200 bg-amber-50/70'
              : 'border-emerald-200 bg-emerald-50/70'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1 text-sm">
              <div className="font-semibold text-slate-900">
                Bulk Permanent Deletion Summary
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="font-semibold text-emerald-700">
                  Successfully deleted: {bulkResult.deletedCount}
                </span>
                <span className="font-semibold text-rose-700">
                  Failed to delete: {bulkResult.failedCount}
                </span>
              </div>
              {bulkResult.failures?.length > 0 ? (
                <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-rose-800">
                  {bulkResult.failures.map((item, idx) => (
                    <li key={`${item.id}-${idx}`}>
                      <span className="font-mono font-semibold">#{item.id}</span>:{' '}
                      {item.reason || 'Failed to delete'}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => setBulkResult(null)}
              className="rounded-lg p-1 text-slate-400 hover:bg-white/60 hover:text-slate-600"
              aria-label="Dismiss summary"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>
      ) : null}

      {/* Bulk Selection Toolbar */}
      {isSuperAdmin && selectedIds.length > 0 ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center rounded-full bg-[#16A34A] px-2.5 py-0.5 text-xs font-semibold text-white">
              {selectedIds.length} {selectedIds.length === 1 ? 'customer' : 'customers'} selected
            </span>
            <button
              type="button"
              onClick={clearSelection}
              className="text-xs font-semibold text-[#15803D] underline hover:text-[#166534]"
            >
              Clear Selection
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              disabled={selectedIds.length === 0 || permDeleting}
              onClick={openBulkPermDelete}
              className="h-9 rounded-xl bg-rose-600 px-3.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
            >
              <Trash2 className="mr-1.5 size-3.5" />
              {selectedIds.length === 1
                ? 'Delete Permanently'
                : `Delete Selected (${selectedIds.length})`}
            </Button>
          </div>
        </div>
      ) : null}

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {error ? (
          <div className="flex flex-col items-center justify-center p-10 text-center">
            <AlertTriangle className="size-10 text-rose-500" />
            <p className="mt-3 text-sm font-semibold text-slate-800">{error}</p>
            <Button
              type="button"
              onClick={fetchRecycleBin}
              className="mt-4 rounded-xl bg-[#16A34A] px-4 text-sm font-semibold text-white hover:bg-[#15803D]"
            >
              Retry
            </Button>
          </div>
        ) : loading ? (
          <div className="flex items-center justify-center p-14 text-sm text-slate-500">
            <RefreshCw className="mr-2 size-4 animate-spin text-[#16A34A]" />
            Loading deleted customers...
          </div>
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-14 text-center">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-emerald-50 text-[#16A34A]">
              <Trash2 className="size-7" />
            </div>
            <h2 className="mt-4 text-base font-bold text-slate-900">Recycle Bin is empty</h2>
            <p className="mt-1 max-w-md text-sm text-slate-500">
              No soft-deleted customers match your current filters.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1150px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-emerald-50/60 text-xs font-bold uppercase tracking-wider text-slate-600">
                  {isSuperAdmin ? (
                    <th className="w-11 px-4 py-3.5">
                      <AdminSelectCheckbox
                        checked={allPageSelected}
                        indeterminate={somePageSelected && !allPageSelected}
                        onChange={toggleSelectAllPage}
                        label="Select all customers on this page"
                      />
                    </th>
                  ) : null}
                  <th className="px-4 py-3.5">Customer / Business</th>
                  <th className="px-4 py-3.5">Mobile</th>
                  <th className="px-4 py-3.5">Email</th>
                  <th className="px-4 py-3.5">Customer ID</th>
                  <th className="px-4 py-3.5">Assigned Employee</th>
                  <th className="px-4 py-3.5">Assigned Team</th>
                  <th className="px-4 py-3.5">Plan / Subscription</th>
                  <th className="px-4 py-3.5">Deleted Date</th>
                  <th className="px-4 py-3.5">Deleted By</th>
                  <th className="px-4 py-3.5">Deletion Reason</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row) => (
                  <tr
                    key={row.id}
                    className={`transition-colors hover:bg-emerald-50/30 ${
                      selectedIds.includes(row.id) ? 'bg-emerald-50/40' : ''
                    }`}
                  >
                    {isSuperAdmin ? (
                      <td className="px-4 py-3.5">
                        <AdminSelectCheckbox
                          checked={selectedIds.includes(row.id)}
                          onChange={(checked) => toggleSelectRow(row.id, checked)}
                          label={`Select ${row.name || `customer #${row.id}`}`}
                        />
                      </td>
                    ) : null}
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-slate-900">{row.name || '—'}</div>
                      {row.companyName ? (
                        <div className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                          <Building2 className="size-3.5" />
                          <span>{row.companyName}</span>
                        </div>
                      ) : null}
                    </td>
                    <td className="px-4 py-3.5 text-slate-700">
                      {row.phone ? (
                        <span className="inline-flex items-center gap-1.5">
                          <Phone className="size-3.5 text-slate-400" />
                          {row.phone}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-slate-700">
                      {row.email ? (
                        <span className="inline-flex items-center gap-1.5">
                          <Mail className="size-3.5 text-slate-400" />
                          {row.email}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="inline-flex rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                        {row.customerCode || `QB-CUST-${String(row.id).padStart(4, '0')}`}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-slate-700">
                      {row.assignedEmployeeName ? (
                        <span className="inline-flex items-center gap-1.5">
                          <User className="size-3.5 text-slate-400" />
                          {row.assignedEmployeeName}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-slate-700">
                      {row.assignedTeamName ? (
                        <span className="inline-flex items-center gap-1.5">
                          <UsersRound className="size-3.5 text-slate-400" />
                          {row.assignedTeamName}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      {row.planName ? (
                        <div className="space-y-0.5">
                          <div className="font-medium text-slate-800">{row.planName}</div>
                          {row.subscriptionStatus ? (
                            <StatusBadge status={row.subscriptionStatus} />
                          ) : null}
                        </div>
                      ) : (
                        <span className="text-slate-400">No Plan</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">
                      {formatDateTime(row.deletedAt)}
                    </td>
                    <td className="px-4 py-3.5 text-slate-700">
                      {row.deletedByName || '—'}
                    </td>
                    <td className="max-w-[220px] px-4 py-3.5">
                      <p className="line-clamp-2 text-xs text-slate-600" title={row.deletionReason || ''}>
                        {row.deletionReason || '—'}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => handleOpenDetails(row)}
                          className="h-8 rounded-lg border-slate-200 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          title="View Details"
                        >
                          <Eye className="mr-1 size-3.5" />
                          View
                        </Button>
                        {isSuperAdmin ? (
                          <>
                            <Button
                              type="button"
                              variant="outline"
                              onClick={() => setRestoreTarget(row)}
                              className="h-8 rounded-lg border-emerald-200 bg-emerald-50 px-2.5 text-xs font-semibold text-[#15803D] hover:bg-emerald-100"
                              title="Restore Customer"
                            >
                              <RotateCcw className="mr-1 size-3.5" />
                              Restore
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              onClick={() => openSinglePermDelete(row)}
                              className="h-8 rounded-lg border-rose-200 bg-rose-50 px-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                              title="Permanently Delete"
                            >
                              <Trash2 className="mr-1 size-3.5" />
                              Delete Forever
                            </Button>
                          </>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {total > 0 ? (
          <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/50 px-4 py-3 sm:flex-row">
            <p className="text-xs text-slate-600">
              Showing page <span className="font-semibold">{page}</span> of{' '}
              <span className="font-semibold">{totalPages}</span> ({total} total deleted)
            </p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-8 rounded-lg border-slate-200 px-3 text-xs font-semibold"
              >
                Previous
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={page >= totalPages || loading}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="h-8 rounded-lg border-slate-200 px-3 text-xs font-semibold"
              >
                Next
              </Button>
            </div>
          </div>
        ) : null}
      </div>

      {/* View Details Dialog */}
      <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
        <DialogContent className="max-w-2xl rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <DialogTitle className="text-lg font-bold text-slate-900">
                Deleted Customer Details
              </DialogTitle>
              <DialogDescription className="mt-1 text-sm text-slate-500">
                Inspect archived customer record and deletion metadata before restoring or permanently deleting.
              </DialogDescription>
            </div>
            <button
              type="button"
              onClick={() => setDetailsOpen(false)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="size-4" />
            </button>
          </div>

          {detailsLoading && !selectedDetails ? (
            <div className="py-10 text-center text-sm text-slate-500">Loading details...</div>
          ) : selectedDetails ? (
            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
                <div>
                  <div className="text-xs font-semibold text-slate-500">Customer Name</div>
                  <div className="mt-0.5 font-semibold text-slate-900">{selectedDetails.name || '—'}</div>
                </div>
                <div>
                  <div className="text-xs font-semibold text-slate-500">Business Name</div>
                  <div className="mt-0.5 font-medium text-slate-800">{selectedDetails.companyName || '—'}</div>
                </div>
                <div>
                  <div className="text-xs font-semibold text-slate-500">Customer ID</div>
                  <div className="mt-0.5 font-mono text-xs font-semibold text-slate-800">
                    {selectedDetails.customerCode || `QB-CUST-${String(selectedDetails.id).padStart(4, '0')}`}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-semibold text-slate-500">Phone / Email</div>
                  <div className="mt-0.5 text-xs text-slate-700">
                    {selectedDetails.phone || '—'} • {selectedDetails.email || '—'}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 rounded-xl border border-amber-200 bg-amber-50/60 p-4 sm:grid-cols-2">
                <div>
                  <div className="text-xs font-semibold text-amber-800">Deleted At</div>
                  <div className="mt-0.5 text-xs font-medium text-slate-800">
                    {formatDateTime(selectedDetails.deletedAt)}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-semibold text-amber-800">Deleted By</div>
                  <div className="mt-0.5 text-xs font-medium text-slate-800">
                    {selectedDetails.deletedByName || '—'}
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <div className="text-xs font-semibold text-amber-800">Deletion Reason</div>
                  <div className="mt-0.5 text-xs text-slate-800">
                    {selectedDetails.deletionReason || 'No reason recorded'}
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDetailsOpen(false)}
                  className="rounded-xl border-slate-200"
                >
                  Close
                </Button>
                {isSuperAdmin ? (
                  <Button
                    type="button"
                    onClick={() => {
                      setDetailsOpen(false);
                      setRestoreTarget(selectedDetails);
                    }}
                    className="rounded-xl bg-[#16A34A] text-white hover:bg-[#15803D]"
                  >
                    <RotateCcw className="mr-2 size-4" />
                    Restore Customer
                  </Button>
                ) : null}
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Restore Confirmation Dialog */}
      <Dialog open={Boolean(restoreTarget)} onOpenChange={(open) => !open && !restoring && setRestoreTarget(null)}>
        <DialogContent className="max-w-md rounded-2xl border border-emerald-200 bg-white p-6">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#16A34A]">
              <RotateCcw className="size-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold text-slate-900">
                Restore Customer?
              </DialogTitle>
              <DialogDescription className="mt-1.5 text-sm text-slate-600">
                Restore <span className="font-semibold text-slate-900">{restoreTarget?.name}</span> (
                {restoreTarget?.customerCode || `#${restoreTarget?.id}`}) back to active Customers?
              </DialogDescription>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-emerald-100 bg-emerald-50/50 p-3 text-xs text-slate-600">
            <ul className="list-disc space-y-1 pl-4">
              <li>Original Customer ID, payments, invoices, and communication history are preserved.</li>
              <li>Old cancelled subscriptions and old calendar tasks will NOT be automatically reactivated.</li>
              <li>Verified customer login will be re-enabled according to account activation policy.</li>
            </ul>
          </div>

          <div className="mt-5 flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={restoring}
              onClick={() => setRestoreTarget(null)}
              className="rounded-xl border-slate-200"
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={restoring}
              onClick={handleConfirmRestore}
              className="rounded-xl bg-[#16A34A] text-white hover:bg-[#15803D]"
            >
              {restoring ? 'Restoring...' : 'Confirm Restore'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Permanent Delete Confirmation Dialog (Single & Bulk) */}
      <Dialog
        open={permDeleteOpen}
        onOpenChange={(open) => !open && closePermDeleteDialog()}
      >
        <DialogContent className="max-w-lg rounded-2xl border border-rose-200 bg-white p-6">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <ShieldAlert className="size-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <DialogTitle className="text-base font-bold text-rose-700">
                  {permDeleteCount > 1
                    ? `Permanently Delete ${permDeleteCount} Customers?`
                    : 'Permanently Delete Customer?'}
                </DialogTitle>
                <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700">
                  {permDeleteCount} {permDeleteCount === 1 ? 'customer' : 'customers'} selected
                </span>
              </div>
              <DialogDescription className="mt-1.5 text-sm text-slate-600">
                {permDeleteCount > 1
                  ? `Are you sure you want to permanently delete ${permDeleteCount} selected customers? This action cannot be undone.`
                  : 'Are you sure you want to permanently delete this customer? This action cannot be undone.'}
              </DialogDescription>
              {!isBulkPermDelete && permDeleteTarget ? (
                <p className="mt-1 text-xs font-medium text-slate-500">
                  Customer:{' '}
                  <span className="font-semibold text-slate-800">{permDeleteTarget.name}</span>{' '}
                  ({permDeleteTarget.customerCode || `#${permDeleteTarget.id}`})
                </p>
              ) : null}
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50/70 p-3.5 text-xs text-rose-900">
            <p className="font-semibold">Financial & Legal Retention Policy:</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-4">
              <li>Personal contact details, login credentials, and operational schedules will be permanently removed or anonymized.</li>
              <li>Required financial records (payments, invoices, installments, commissions) and audit logs are preserved for legal compliance.</li>
            </ul>
          </div>

          <div className="mt-4 space-y-3">
            <div>
              <Label className="mb-1 block text-xs font-semibold text-slate-700">
                Permanent Deletion Reason <span className="text-slate-400">(Optional)</span>
              </Label>
              <Input
                value={permDeleteReason}
                onChange={(e) => setPermDeleteReason(e.target.value)}
                placeholder="Enter reason (e.g., GDPR erasure request, duplicate test account)"
                className="h-10 rounded-xl border-slate-200"
              />
            </div>
          </div>

          <div className="mt-5 flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={permDeleting}
              onClick={closePermDeleteDialog}
              className="rounded-xl border-slate-200"
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={permDeleting}
              onClick={handleConfirmPermanentDelete}
              className="rounded-xl bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50"
            >
              {permDeleting ? 'Deleting...' : 'Permanently Delete'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
