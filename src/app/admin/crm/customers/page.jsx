'use client';

import * as React from 'react';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Input } from '@/components/common/Input';
import { Label } from '@/components/common/Label';
import { Button } from '@/components/common/Button';
import { toast } from '@/hooks/use-toast';
import { CrmScreen } from '@/modules/crm/CrmScreen';
import { CustomerPasswordDrawer } from '@/modules/crm/components/CustomerPasswordDrawer';
import { DataAuditPreviewModal } from '@/modules/crm/components/DataAuditPreviewModal';
import CustomerCalendarScheduleCard from '@/components/crm/CustomerCalendarScheduleCard';
import CustomerPlanDatesManager from '@/components/crm/CustomerPlanDatesManager';
import { CustomerGstProfilesCard } from '@/modules/customer/components/CustomerGstProfilesCard';
import { deletePosOrder, downloadSalesInvoicePdf, listPosOrders } from '@/modules/pos/pos-api';
import { faKey } from '@fortawesome/free-solid-svg-icons';
import {
  assignCustomerTeam,
  backfillWonLeads,
  bulkDeleteCustomers,
  getCustomerDeletionImpact,
  sessionCanDeleteCustomers,
  crmError,
  customerRelations,
  getCustomerAssignedTeam,
  loadCustomers,
  loadEmployees,
  personName,
  removeCustomer,
  saveCustomer,
  sessionCan,
  sessionIsSuperAdmin,
  subscribeCustomerRefresh,
} from '@/modules/crm/crm-api';
import { loadTeams } from '@/modules/hrm/hrm-api';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { PermanentDeleteDialog } from '@/components/common/PermanentDeleteDialog';
import { AdminBulkSelectionToolbar, AdminBulkDeleteButton } from '@/components/admin/bulk-selection';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import {
  ArrowUpDown,
  Building2,
  CalendarDays,
  CheckCircle2,
  CircleAlert,
  Clock,
  Download,
  ExternalLink,
  FileSpreadsheet,
  KeyRound,
  Mail,
  MapPin,
  Phone,
  Plus,
  Receipt,
  RotateCw,
  Search,
  Trash2,
  Upload,
  User,
  UsersRound,
  X,
  XCircle,
  Briefcase,
  Check,
  CreditCard,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { resolveMediaUrl } from '../../../../../lib/utils';
import api from '../../../../../lib/api';

const CUSTOMER_STATUSES = ['ACTIVE', 'INACTIVE', 'UPCOMING'];
const CUSTOMER_TYPES = ['ENTERPRISE', 'SMB', 'RETAIL', 'INDIVIDUAL', 'PARTNER'];

const blank = {
  name: '',
  companyName: '',
  email: '',
  phone: '',
  customerType: 'ENTERPRISE',
  industry: '',
  status: 'ACTIVE',
  isActive: true,
  assignedEmployeeId: '',
  assignedTeamId: '',
  city: '',
  state: '',
  country: 'India',
  address: '',
  notes: '',
};

export default function CustomersRoute() {
  const [allowed, setAllowed] = React.useState(false);
  const [employees, setEmployees] = React.useState([]);
  const [teams, setTeams] = React.useState([]);
  const [assignModalCustomer, setAssignModalCustomer] = React.useState(null);
  const [pendingDelete, setPendingDelete] = React.useState(null);
  const [auditPreviewCustomer, setAuditPreviewCustomer] = React.useState(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = React.useState(false);
  const [deletionReason, setDeletionReason] = React.useState('');
  const [canDeleteCustomers, setCanDeleteCustomers] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const [syncingWon, setSyncingWon] = React.useState(false);
  const [refreshToken, setRefreshToken] = React.useState(0);
  const [selectedCustomers, setSelectedCustomers] = React.useState([]);
  const [linkedLeadCount, setLinkedLeadCount] = React.useState(null);

  // Backend-computed count of CRM leads linked via Customer.leadId; null while loading.
  React.useEffect(() => {
    const targets = pendingDelete ? [pendingDelete] : bulkDeleteOpen ? selectedCustomers : [];
    if (!targets.length) {
      setLinkedLeadCount(null);
      return undefined;
    }
    let cancelled = false;
    setLinkedLeadCount(null);
    Promise.all(targets.map((c) => getCustomerDeletionImpact(c.id)))
      .then((rows) => {
        if (!cancelled) setLinkedLeadCount(rows.reduce((sum, r) => sum + Number(r?.linkedLeadCount || 0), 0));
      })
      .catch(() => {
        if (!cancelled) setLinkedLeadCount(-1);
      });
    return () => {
      cancelled = true;
    };
  }, [pendingDelete, bulkDeleteOpen, selectedCustomers]);
  const linkedLeadNote =
    linkedLeadCount === null
      ? 'Checking linked CRM leads…'
      : linkedLeadCount < 0
        ? 'Linked CRM leads could not be counted; any lead linked to this customer will still be deleted.'
        : `${linkedLeadCount} linked CRM lead${linkedLeadCount === 1 ? '' : 's'} will be deleted.`;
  const linkedLeadWarning = `Deleting this customer will also delete the CRM lead(s) explicitly linked to this customer. Historical invoices and payment records will be preserved. This cannot be undone. ${linkedLeadNote}`;
  const [passwordDrawerOpen, setPasswordDrawerOpen] = React.useState(false);
  const [passwordDrawerMode, setPasswordDrawerMode] = React.useState('set');
  const [passwordDrawerCustomer, setPasswordDrawerCustomer] = React.useState(null);

  // Import Dialog states
  const [importOpen, setImportOpen] = React.useState(false);
  const [importRows, setImportRows] = React.useState([]);
  const [importFileName, setImportFileName] = React.useState('');
  const [importError, setImportError] = React.useState('');
  const [importResult, setImportResult] = React.useState(null);
  const [importBusy, setImportBusy] = React.useState(false);
  const [importProgress, setImportProgress] = React.useState(0);

  const fileInputRef = React.useRef(null);
  const clearSelectionRef = React.useRef(null);

  React.useEffect(() => {
    setAllowed(sessionCan('CUSTOMER') || sessionCan('CRM'));
    setCanDeleteCustomers(sessionCanDeleteCustomers());
    loadEmployees()
      .then(setEmployees)
      .catch(() => setEmployees([]));
    loadTeams({ limit: 100 })
      .then((res) => {
        const list = res.rows || res.data || (Array.isArray(res) ? res : []);
        setTeams(list);
      })
      .catch(() => setTeams([]));
  }, []);

  React.useEffect(() => {
    return subscribeCustomerRefresh(() => setRefreshToken((value) => value + 1));
  }, []);

  const load = React.useCallback(
    (query) =>
      loadCustomers({
        page: query.page,
        limit: 20,
        wonOnly: true,
        search: query.search || undefined,
        status: query.status || undefined,
        assignedEmployee: query.assignedEmployee || undefined,
        assignedTeamId: query.assignedTeamId || undefined,
      }),
    []
  );

  const handleSyncWonLeads = async () => {
    if (syncingWon) return;
    setSyncingWon(true);
    try {
      const res = await backfillWonLeads();
      const created = Number(res?.createdCount || 0);
      const linked = Number(res?.linkedCount || 0);
      const total = Number(res?.totalWonLeads || 0);
      toast.success(
        `Synced ${total} WON lead(s): ${created} created, ${linked} linked.`,
      );
      setRefreshToken((v) => v + 1);
    } catch (err) {
      toast.error(crmError(err));
    } finally {
      setSyncingWon(false);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete || deleting) return;
    setDeleting(true);
    try {
      await removeCustomer(pendingDelete.id, deletionReason.trim());
      toast.success(`Customer "${pendingDelete.name}" deleted successfully`);
      setPendingDelete(null);
      setRefreshToken((value) => value + 1);
    } catch (err) {
      toast.error(crmError(err));
    } finally {
      setDeleting(false);
    }
  };

  const confirmBulkDelete = async () => {
    if (!selectedCustomers.length || deleting) return;
    setDeleting(true);
    try {
      const ids = selectedCustomers.map((c) => c.id);
      const res = await bulkDeleteCustomers(ids, deletionReason.trim());
      const count = res?.archivedCount ?? ids.length;
      toast.success(`${count} customer${count === 1 ? '' : 's'} deleted successfully`);
      clearSelectionRef.current?.();
      setSelectedCustomers([]);
      setBulkDeleteOpen(false);
      setRefreshToken((value) => value + 1);
    } catch (err) {
      toast.error(crmError(err));
    } finally {
      setDeleting(false);
    }
  };

  const handleToggleActive = async (row) => {
    const nextActive = !Boolean(row.isActive);
    try {
      await api.patch(`/customers/${row.id}`, { isActive: nextActive });
      toast.success(`Customer marked as ${nextActive ? 'Active' : 'Inactive'}`);
      setRefreshToken((value) => value + 1);
    } catch (err) {
      toast.error(crmError(err));
    }
  };

  const handleFile = async (file) => {
    setImportError('');
    setImportResult(null);
    setImportRows([]);
    setImportFileName('');
    if (!file) return;
    if (!/\.csv$/i.test(file.name) && file.type !== 'text/csv') {
      setImportError('Please choose a CSV file to import customers.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setImportError('The CSV file must be 2 MB or smaller.');
      return;
    }
    try {
      const parsed = parseCustomerCsv(await file.text());
      if (!parsed.length) throw new Error('The CSV has a header row but no customer records.');
      if (parsed.length > 1000) throw new Error('Import up to 1,000 customer records per CSV file.');
      setImportRows(parsed);
      setImportFileName(file.name);
    } catch (error) {
      setImportError(error?.message || 'Could not read this CSV file.');
    }
  };

  const runImport = async () => {
    const validRows = importRows.filter((item) => !item.error);
    if (!validRows.length || importBusy) return;
    setImportBusy(true);
    setImportProgress(0);
    let created = 0;
    let duplicates = 0;
    let failed = importRows.filter((item) => item.error).length;
    const seen = new Set();
    const failures = importRows
      .filter((item) => item.error)
      .slice(0, 3)
      .map((item) => `Row ${item.rowNumber}: ${item.error}`);

    for (let index = 0; index < validRows.length; index += 1) {
      const item = validRows[index];
      const customer = item.customer;
      const phoneKey = (customer.phone || '').replace(/\D/g, '');
      const emailKey = customer.email?.trim().toLowerCase();
      const localKey = phoneKey || emailKey || customer.name?.trim().toLowerCase();

      try {
        if (localKey && seen.has(localKey)) {
          duplicates += 1;
        } else {
          if (localKey) seen.add(localKey);
          await saveCustomer(customer);
          created += 1;
        }
      } catch (error) {
        failed += 1;
        if (failures.length < 6) failures.push(`Row ${item.rowNumber}: ${crmError(error)}`);
      }
      setImportProgress(Math.round(((index + 1) / validRows.length) * 100));
    }

    const result = { created, duplicates, failed, failures };
    setImportResult(result);
    setImportBusy(false);
    if (created) setRefreshToken((value) => value + 1);
    if (created) toast.success(`${created} customer${created === 1 ? '' : 's'} imported successfully`);
  };

  const closeImport = () => {
    if (importBusy) return;
    setImportOpen(false);
    setImportRows([]);
    setImportFileName('');
    setImportError('');
    setImportResult(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const openImport = () => {
    setImportOpen(true);
    setImportError('');
    setImportResult(null);
  };

  return (
    <>
      <CrmScreen
        appearance="customers"
        collapsibleFilters
        title="Customers"
        description="Tenant customers, assignment, and related deals, visits, and activities."
        actionLabel="Add Customer"
        canCreate={allowed}
        extraHeaderActions={
          allowed ? (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={syncingWon}
                className="h-10 rounded-xl border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 hover:border-emerald-200 hover:bg-emerald-50"
                onClick={handleSyncWonLeads}
              >
                <CheckCircle2 className="mr-2 size-4 text-[#16A34A]" />
                {syncingWon ? 'Syncing WON...' : 'Sync WON Leads'}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-10 rounded-xl border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 hover:border-emerald-200 hover:bg-emerald-50"
                onClick={openImport}
              >
                <Upload className="mr-2 size-4" />
                Import Customers
              </Button>
            </div>
          ) : null
        }
        load={load}
        blank={blank}
        loadingSkeleton
        refreshToken={refreshToken}
        enableSelection={allowed}
        onSelectionChange={setSelectedCustomers}
        emptyState={({ onAdd }) => (
          <CustomerEmptyState onAdd={onAdd} onImport={openImport} allowed={allowed} />
        )}
        stats={(result) => {
          const metrics = result.metrics || {};
          const counts = result.counts || {};
          const total = counts.all ?? result.pagination?.total ?? metrics.totalCustomers ?? 0;
          const active = counts.active ?? metrics.activeCustomers ?? 0;
          const inactive = counts.inactive ?? metrics.inactiveCustomers ?? Math.max(0, total - active);

          return [
            { label: 'Total Customers', value: total, icon: UsersRound, iconTone: 'bg-slate-100 text-slate-700 ring-1 ring-slate-200/60' },
            { label: 'Active Customers', value: active, icon: CheckCircle2, iconTone: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/60' },
            { label: 'Inactive Customers', value: inactive, icon: CircleAlert, iconTone: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200/60' },
          ];
        }}
        filters={[
          {
            key: 'status',
            label: 'All Customers',
            options: [
              { value: '', label: 'All Customers' },
              { value: 'ACTIVE', label: 'Active' },
              { value: 'INACTIVE', label: 'Inactive' },
            ],
          },
          {
            key: 'assignedEmployee',
            label: 'All employees',
            options: [
              { value: '', label: 'All employees' },
              ...employees.map((emp) => ({ value: emp.name, label: emp.name })),
            ],
          },
          {
            key: 'assignedTeamId',
            label: 'All teams',
            options: [
              { value: '', label: 'All teams' },
              ...teams.map((t) => ({ value: String(t.id), label: t.name })),
            ],
          },
        ]}
        columns={({ open }) => [
          {
            header: 'Customer',
            accessorKey: 'name',
            className: 'w-[260px] min-w-[220px]',
            meta: { className: 'w-[260px] min-w-[220px]' },
            cell: (row) => <CustomerName row={row} onOpen={() => open(row)} />,
          },
          {
            header: 'Phone',
            accessorKey: 'phone',
            className: 'min-w-[160px]',
            cell: (row) =>
              row.phone ? (
                <a
                  href={`tel:${row.phone}`}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition hover:text-[#173D30]"
                >
                  <Phone className="size-3.5 shrink-0 text-slate-400" />
                  <span>{row.phone}</span>
                </a>
              ) : (
                <span className="text-slate-400">—</span>
              ),
          },
          {
            header: 'Email',
            accessorKey: 'email',
            className: 'min-w-[200px]',
            cell: (row) =>
              row.email ? (
                <a
                  href={`mailto:${row.email}`}
                  className="inline-flex max-w-[190px] items-center gap-1.5 text-sm text-slate-600 transition hover:text-[#173D30]"
                >
                  <Mail className="size-3.5 shrink-0 text-slate-400" />
                  <span className="truncate">{row.email}</span>
                </a>
              ) : (
                <span className="text-slate-400">—</span>
              ),
          },
          {
            header: 'Type',
            accessorKey: 'customerType',
            className: 'min-w-[120px]',
            cell: (row) =>
              row.customerType ? (
                <span className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider text-slate-700">
                  {row.customerType}
                </span>
              ) : (
                <span className="text-slate-400">—</span>
              ),
          },
          {
            header: 'Assigned Employee',
            className: 'min-w-[160px]',
            cell: (row) => {
              const assignedName = personName(row.assignedEmployee) || row.assignedEmployee;
              if (!assignedName || assignedName === 'Unassigned') {
                return <span className="text-slate-400 text-xs">Unassigned</span>;
              }
              return (
                <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700">
                  <span className="flex size-6 items-center justify-center rounded-full bg-emerald-100/70 text-[10px] font-bold text-[#107569]">
                    {assignedName[0]?.toUpperCase() || 'U'}
                  </span>
                  <span className="truncate max-w-[120px]">{assignedName}</span>
                </span>
              );
            },
          },
          {
            header: 'Assigned Team',
            className: 'min-w-[170px]',
            cell: (row) => {
              const teamName = row.team?.name || row.assignedTeam?.name;
              const teamCode = row.team?.code || row.assignedTeam?.code;
              const teamLeader =
                row.team?.leader?.name ||
                (typeof row.team?.leader === 'string' ? row.team.leader : null) ||
                row.assignedTeam?.leader?.name ||
                (typeof row.assignedTeam?.leader === 'string' ? row.assignedTeam.leader : null);

              if (!teamName) {
                return (
                  <button
                    type="button"
                    onClick={() => setAssignModalCustomer(row)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-slate-50/70 px-2.5 py-1 text-xs font-medium text-slate-500 hover:border-emerald-300 hover:bg-emerald-50/50 hover:text-[#107569] transition-colors cursor-pointer"
                    title="Click to assign team pod"
                  >
                    <UsersRound className="size-3 text-slate-400" />
                    <span>Unassigned</span>
                  </button>
                );
              }

              return (
                <button
                  type="button"
                  onClick={() => setAssignModalCustomer(row)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200/90 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-[#107569] hover:bg-emerald-100 hover:border-emerald-300 transition-colors shadow-2xs group cursor-pointer"
                  title={`Team Lead: ${teamLeader || 'Unassigned'} • Click to change`}
                >
                  <UsersRound className="size-3 text-[#107569] group-hover:scale-110 transition-transform" />
                  <span className="truncate max-w-[130px]">{teamName}</span>
                  {teamCode && (
                    <span className="text-[10px] text-emerald-800 font-mono font-medium">
                      [{teamCode}]
                    </span>
                  )}
                </button>
              );
            },
          },
          {
            header: 'Plan',
            className: 'min-w-[180px]',
            cell: (row) => {
              const planName = row.planName || row.plan || row.currentSubscription?.plan?.name || row.currentSubscription?.planName;
              const subStatus = String(row.subscriptionStatus || row.currentSubscription?.status || '').toUpperCase();
              const paymentStatus = String(row.paymentStatus || row.currentSubscription?.paymentStatus || '').toUpperCase();
              if (!planName || planName === 'Not Purchased' || subStatus === 'NOT_PURCHASED') {
                return (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-500">
                    <span className="size-1.5 rounded-full bg-slate-400" />
                    Not Purchased
                  </span>
                );
              }
              const isExpired = subStatus === 'EXPIRED';
              const isCancelled = subStatus === 'CANCELLED' || subStatus === 'CANCELED';
              const isActive = subStatus === 'ACTIVE';
              const isPartiallyPaid = paymentStatus === 'PARTIALLY_PAID';
              const isPaid = paymentStatus === 'PAID';
              const isPendingPayment = !isExpired && !isCancelled && (subStatus === 'PENDING' || paymentStatus === 'PENDING');

              let badgeStyle = 'bg-slate-50 text-slate-700 border-slate-200';
              let dotStyle = 'bg-slate-400';
              if (isActive && isPartiallyPaid) {
                badgeStyle = 'bg-sky-50 text-sky-800 border-sky-200';
                dotStyle = 'bg-sky-500';
              } else if (isActive) {
                badgeStyle = 'bg-emerald-50 text-emerald-800 border-emerald-200';
                dotStyle = 'bg-emerald-500';
              } else if (isExpired || isPendingPayment) {
                badgeStyle = 'bg-amber-50 text-amber-800 border-amber-200';
                dotStyle = 'bg-amber-500';
              } else if (isCancelled) {
                badgeStyle = 'bg-rose-50 text-rose-800 border-rose-200';
                dotStyle = 'bg-rose-500';
              }

              const statusTag = isExpired
                ? 'Expired'
                : isCancelled
                ? 'Cancelled'
                : isPartiallyPaid
                ? 'PARTIALLY PAID'
                : isPaid
                ? 'PAID'
                : isPendingPayment
                ? 'PAYMENT PENDING'
                : null;

              return (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold max-w-[170px] truncate',
                      badgeStyle
                    )}
                    title={statusTag ? `${planName} • ${statusTag}` : planName}
                  >
                    <span className={cn('size-1.5 rounded-full shrink-0', dotStyle)} />
                    <span className="truncate">{planName}</span>
                  </span>
                  {row.billingCycle ? (
                    <span className="text-[10px] font-medium text-slate-500">{titleCase(row.billingCycle)}</span>
                  ) : null}
                  {statusTag && (
                    <span
                      className={cn(
                        'inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-semibold tracking-wide',
                        isPartiallyPaid
                          ? 'bg-sky-100 text-sky-800'
                          : isPaid
                          ? 'bg-emerald-100 text-emerald-800'
                          : isCancelled
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-amber-100 text-amber-800'
                      )}
                    >
                      {statusTag}
                    </span>
                  )}
                </div>
              );
            },
          },
          {
            header: 'Status',
            className: 'min-w-[110px]',
            cell: (row) => (
              <StatusBadge status={String(row.customerStatus || 'inactive').toLowerCase()} />
            ),
          },
          {
            header: 'Created',
            accessorKey: 'createdAt',
            className: 'min-w-[110px]',
            cell: (row) => (
              <span className="text-xs text-slate-500">
                {row.createdAt ? new Date(row.createdAt).toLocaleDateString() : '—'}
              </span>
            ),
          },
        ]}
        renderForm={(form, setForm) => (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Customer Name *">
              <Input
                required
                placeholder="e.g. Acme Enterprise"
                value={form.name || ''}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
              />
            </Field>
            <Field label="Company Name">
              <Input
                placeholder="e.g. Acme Corp"
                value={form.companyName || ''}
                onChange={(event) => setForm({ ...form, companyName: event.target.value })}
              />
            </Field>
            <Field label="Phone Number *">
              <Input
                required
                placeholder="e.g. +91 98765 43210"
                value={form.phone || ''}
                onChange={(event) => setForm({ ...form, phone: event.target.value })}
              />
            </Field>
            <Field label="Email Address">
              <Input
                type="email"
                placeholder="e.g. contact@acme.com"
                value={form.email || ''}
                onChange={(event) => setForm({ ...form, email: event.target.value })}
              />
            </Field>
            <Field label="Customer Type">
              <select
                className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100"
                value={form.customerType || 'ENTERPRISE'}
                onChange={(event) => setForm({ ...form, customerType: event.target.value })}
              >
                {CUSTOMER_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Industry">
              <Input
                placeholder="e.g. Information Technology"
                value={form.industry || ''}
                onChange={(event) => setForm({ ...form, industry: event.target.value })}
              />
            </Field>
            <Field label="Category Status">
              <select
                className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100"
                value={form.status || 'ACTIVE'}
                onChange={(event) => setForm({ ...form, status: event.target.value })}
              >
                {CUSTOMER_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {titleCase(status)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Assigned Employee">
              <select
                className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100"
                value={form.assignedEmployeeId || ''}
                onChange={(event) => setForm({ ...form, assignedEmployeeId: event.target.value })}
              >
                <option value="">Unassigned</option>
                {employees.map((employee) => (
                  <option key={employee.recordId} value={employee.recordId}>
                    {employee.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Assigned Team">
              <select
                className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100"
                value={form.assignedTeamId || ''}
                onChange={(event) =>
                  setForm({
                    ...form,
                    assignedTeamId: event.target.value ? Number(event.target.value) : '',
                  })
                }
              >
                <option value="">Unassigned (No Team)</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} {t.code ? `[${t.code}]` : ''} {t.head && t.head !== 'Unassigned' ? `• Lead: ${t.head}` : ''}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="City">
              <Input
                placeholder="e.g. Mumbai"
                value={form.city || ''}
                onChange={(event) => setForm({ ...form, city: event.target.value })}
              />
            </Field>
            <Field label="State / Province">
              <Input
                placeholder="e.g. Maharashtra"
                value={form.state || ''}
                onChange={(event) => setForm({ ...form, state: event.target.value })}
              />
            </Field>
            <Field label="Street Address">
              <Input
                placeholder="e.g. 101, Business Park, BKC"
                value={form.address || ''}
                onChange={(event) => setForm({ ...form, address: event.target.value })}
              />
            </Field>
            <Field label="Account Status">
              <select
                className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100"
                value={form.isActive !== false ? 'true' : 'false'}
                onChange={(event) => setForm({ ...form, isActive: event.target.value === 'true' })}
              >
                <option value="true">Active Account</option>
                <option value="false">Inactive Account</option>
              </select>
            </Field>
            <div className="sm:col-span-2">
              <Field label="Notes">
                <Input
                  placeholder="Optional details, requirements, or custom notes"
                  value={form.notes || ''}
                  onChange={(event) => setForm({ ...form, notes: event.target.value })}
                />
              </Field>
            </div>
          </div>
        )}
        toForm={(row) => ({
          assignedTeamId: row.assignedTeamId || row.teamId || row.team?.id || '',
        })}
        onSave={async (form, id) => {
          await saveCustomer(form, id);
          toast.success(id ? 'Customer updated successfully' : 'Customer created successfully');
        }}
        rowActions={() =>
          allowed
            ? [
                {
                  label: 'Set Password',
                  icon: faKey,
                  hidden: (row) => Boolean(row?.hasAuthAccount),
                  onSelect: (row) => {
                    setPasswordDrawerCustomer(row);
                    setPasswordDrawerMode('set');
                    setPasswordDrawerOpen(true);
                  },
                },
                {
                  label: 'Reset Password',
                  icon: faKey,
                  hidden: (row) => !row?.hasAuthAccount,
                  onSelect: (row) => {
                    setPasswordDrawerCustomer(row);
                    setPasswordDrawerMode('reset');
                    setPasswordDrawerOpen(true);
                  },
                },
                {
                  label: 'Assign Team',
                  onSelect: (row) => setAssignModalCustomer(row),
                },
                {
                  label: 'Toggle Active',
                  onSelect: (row) => handleToggleActive(row),
                },
                  ...(canDeleteCustomers ? [{
                  label: 'Delete',
                  onSelect: (row) => setAuditPreviewCustomer(row),
                  }] : []),
              ]
            : []
        }
        detail={(row) => (
          <>
            <CustomerDetail
              row={row}
              onEdit={() => {}}
              onAssignTeam={(customer) => setAssignModalCustomer(customer)}
              onResetPassword={
                allowed
                  ? (customer) => {
                      setPasswordDrawerCustomer(customer);
                      setPasswordDrawerMode(customer?.hasAuthAccount ? 'reset' : 'set');
                      setPasswordDrawerOpen(true);
                    }
                  : undefined
              }
            />
            <CustomerPlanDatesManager customerId={row?.id} />
            <CustomerCalendarScheduleCard customerId={row?.id} />
          </>
        )}
        toolbar={({ selected, clearSelection }) => {
          clearSelectionRef.current = clearSelection;
          if (!selected?.length || !allowed || !canDeleteCustomers) return null;
          return (
            <AdminBulkSelectionToolbar count={selected.length} noun="customers" onClear={clearSelection}>
              <AdminBulkDeleteButton
                count={selected.length}
                onClick={() => setBulkDeleteOpen(true)}
                loading={deleting}
              />
            </AdminBulkSelectionToolbar>
          );
        }}
      />

      <CustomerPasswordDrawer
        open={passwordDrawerOpen}
        onOpenChange={(nextOpen) => {
          setPasswordDrawerOpen(nextOpen);
          if (!nextOpen) setPasswordDrawerCustomer(null);
        }}
        customer={passwordDrawerCustomer}
        mode={passwordDrawerMode}
        onSuccess={() => setRefreshToken((value) => value + 1)}
      />

      <DataAuditPreviewModal
        open={Boolean(auditPreviewCustomer)}
        onOpenChange={(open) => {
          if (!open) setAuditPreviewCustomer(null);
        }}
        targetType="CUSTOMER"
        targetId={auditPreviewCustomer?.id}
        targetName={auditPreviewCustomer?.companyName || auditPreviewCustomer?.name}
        onProceedToDelete={() => {
          if (auditPreviewCustomer) setPendingDelete(auditPreviewCustomer);
        }}
      />

      <PermanentDeleteDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => {
          if (!open) {
            setPendingDelete(null);
            setDeletionReason('');
          } else {
            setDeletionReason('');
          }
        }}
        title="Delete Customer Permanently?"
        description="This action will remove the customer from active customer lists, subscriptions, calendars, employee tasks, follow-ups, and other operational modules. Related financial and audit records may be retained according to applicable retention requirements."
        recordName={pendingDelete?.name}
        noun="customer"
        warningNote={`Completed tasks and financial history are retained. Pending operational work is cancelled. ${linkedLeadWarning}`}
        confirmLabel="Delete Customer"
        note={{
          label: 'Deletion reason',
          value: deletionReason,
          onChange: setDeletionReason,
          placeholder: 'Enter the reason for deleting this customer',
          required: true,
        }}
        loading={deleting}
        onConfirm={confirmDelete}
      />

      <DataAuditPreviewModal
        open={Boolean(auditPreviewCustomer)}
        onOpenChange={(open) => {
          if (!open) setAuditPreviewCustomer(null);
        }}
        targetType="CUSTOMER"
        targetId={auditPreviewCustomer?.id}
        targetName={auditPreviewCustomer?.companyName || auditPreviewCustomer?.name}
        onProceedToDelete={() => {
          if (auditPreviewCustomer) setPendingDelete(auditPreviewCustomer);
        }}
      />

      <PermanentDeleteDialog
        open={bulkDeleteOpen}
        onOpenChange={(open) => {
          setBulkDeleteOpen(open);
          if (!open) setDeletionReason('');
          else setDeletionReason('');
        }}
        count={selectedCustomers.length}
        noun="customer"
        title="Delete Selected Customers Permanently?"
        description="Selected customers will be removed from active customer lists, subscriptions, calendars, employee tasks, follow-ups, and other operational modules. Financial and audit history will be retained according to applicable retention requirements."
        warningNote={`Completed tasks and financial history are retained. Pending operational work is cancelled. ${linkedLeadWarning.replace('this customer', 'each selected customer')}`}
        confirmLabel="Delete Customers"
        note={{
          label: 'Deletion reason',
          value: deletionReason,
          onChange: setDeletionReason,
          placeholder: 'Enter the reason for deleting these customers',
          required: true,
        }}
        loading={deleting}
        onConfirm={confirmBulkDelete}
      />

      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        onChange={(event) => handleFile(event.target.files?.[0])}
      />

      {importOpen && (
        <ImportCustomersDialog
          fileName={importFileName}
          rows={importRows}
          error={importError}
          result={importResult}
          busy={importBusy}
          progress={importProgress}
          onClose={closeImport}
          onChoose={() => fileInputRef.current?.click()}
          onImport={runImport}
        />
      )}

      <CustomerTeamAssignModal
        customer={assignModalCustomer}
        teams={teams}
        open={Boolean(assignModalCustomer)}
        onOpenChange={(open) => {
          if (!open) setAssignModalCustomer(null);
        }}
        onAssigned={() => {
          setAssignModalCustomer(null);
          setRefreshToken((v) => v + 1);
        }}
      />
    </>
  );
}

function resolveCustomerAvatarUrl(row) {
  const raw =
    row?.logo ||
    row?.imageUrl ||
    row?.profileImage ||
    row?.avatar ||
    row?.originLead?.imageUrl ||
    row?.originLead?.images?.[0]?.url ||
    '';
  const trimmed = String(raw || '').trim();
  if (!trimmed || /unsplash|pexels|placeholder|dummy|_sample/i.test(trimmed)) return '';
  if (/^https?:\/\/\S+$/i.test(trimmed)) return trimmed;
  // Relative paths are served by the API host, not by the admin panel.
  return trimmed.startsWith('/') ? resolveMediaUrl(trimmed) : '';
}

function cleanDisplayLocation(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (['n/a', 'na', 'none', 'null', 'undefined', '-', '—'].includes(trimmed.toLowerCase())) {
    return '';
  }
  return trimmed;
}

function isLeadPlaceholder(value) {
  if (typeof value !== 'string') return true;
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (/^lead\s*#\d+$/i.test(trimmed)) return true;
  if (/^customer\s*#\d+$/i.test(trimmed)) return true;
  return ['n/a', 'na', 'null', 'undefined', 'unnamed customer'].includes(trimmed.toLowerCase());
}

function resolvePrimaryCustomerName(row) {
  const candidates = [row?.companyName, row?.name, row?.customerName];
  for (const cand of candidates) {
    if (!isLeadPlaceholder(cand)) return String(cand).trim();
  }
  return row?.name || row?.companyName || 'Unnamed Customer';
}

function resolveCustomerLocation(row) {
  return (
    cleanDisplayLocation(row?.city) ||
    cleanDisplayLocation(row?.state) ||
    cleanDisplayLocation(row?.address) ||
    ''
  );
}

function CustomerAvatar({ row, size = 'md', className = '' }) {
  const [failed, setFailed] = React.useState(false);
  const src = resolveCustomerAvatarUrl(row);
  React.useEffect(() => {
    setFailed(false);
  }, [src]);

  const name = resolvePrimaryCustomerName(row);
  const initials = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  const sizeClass = size === 'lg' ? 'size-12 text-sm' : 'size-9 text-xs';

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
        className={`${sizeClass} shrink-0 rounded-full border border-emerald-200/60 bg-white object-cover shadow-2xs ${className}`}
      />
    );
  }

  return (
    <span
      className={`flex ${sizeClass} shrink-0 items-center justify-center rounded-full bg-emerald-100/70 font-bold text-[#107569] ring-1 ring-emerald-200/60 transition group-hover:bg-emerald-200/70 ${className}`}
    >
      {initials || 'CU'}
    </span>
  );
}

function CustomerName({ row, onOpen }) {
  const primaryName = resolvePrimaryCustomerName(row);
  const location = resolveCustomerLocation(row);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') onOpen();
      }}
      className="flex min-w-0 max-w-[260px] cursor-pointer items-center gap-3 text-left group"
    >
      <CustomerAvatar row={row} size="md" />
      <div className="flex flex-col min-w-0 flex-1">
        <span
          title={primaryName}
          className="truncate text-sm font-semibold text-slate-900 group-hover:text-[#107569] group-hover:underline transition-colors"
        >
          {primaryName}
        </span>
        {location ? (
          <span
            title={location}
            className="truncate text-xs text-slate-400 font-medium"
          >
            {location}
          </span>
        ) : null}

        {/* Mobile-only Assigned Team Pod display */}
        <span className="block sm:hidden text-[11px] text-[#107569] font-medium truncate mt-0.5">
          {row.team?.name || row.assignedTeam?.name ? (
            <span className="inline-flex items-center gap-1">
              <span className="size-1.5 rounded-full bg-emerald-500" />
              {row.team?.name || row.assignedTeam?.name}
            </span>
          ) : (
            <span className="text-slate-400">Pod: Unassigned</span>
          )}
        </span>
      </div>
    </div>
  );
}

function formatInr(val) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(val || 0));
}

function CustomerDetail({ row, onAssignTeam, onResetPassword }) {
  const [activeTab, setActiveTab] = React.useState('overview');
  const [related, setRelated] = React.useState({ deals: [], visits: [], activities: [] });
  const [purchaseHistory, setPurchaseHistory] = React.useState([]);
  const [loadingRelated, setLoadingRelated] = React.useState(true);
  const [ordersError, setOrdersError] = React.useState('');
  const [ordersSearch, setOrdersSearch] = React.useState('');
  const [ordersStatus, setOrdersStatus] = React.useState('ALL');
  const [ordersSort, setOrdersSort] = React.useState('date_desc');
  const [ordersPage, setOrdersPage] = React.useState(1);
  const [deleteTarget, setDeleteTarget] = React.useState(null);
  const [deletingOrder, setDeletingOrder] = React.useState(false);
  const [error, setError] = React.useState('');

  const canDeletePurchase = sessionCanDeleteCustomers() || sessionIsSuperAdmin();

  const fetchPurchaseHistory = React.useCallback(async () => {
    setOrdersError('');
    try {
      const ordersRes = await listPosOrders({ customerId: row.id, source: 'ALL', limit: 100 });
      setPurchaseHistory(Array.isArray(ordersRes?.items) ? ordersRes.items : []);
    } catch (err) {
      setOrdersError(crmError(err) || 'Failed to load purchase history.');
    }
  }, [row.id]);

  React.useEffect(() => {
    let active = true;
    setLoadingRelated(true);
    setOrdersError('');
    setOrdersPage(1);
    Promise.all([
      customerRelations(row.id),
      listPosOrders({ customerId: row.id, source: 'ALL', limit: 100 }).catch((err) => {
        if (active) setOrdersError(crmError(err) || 'Failed to load purchase history.');
        return { items: [] };
      }),
    ])
      .then(([data, ordersRes]) => {
        if (!active) return;
        setRelated(data);
        setPurchaseHistory(Array.isArray(ordersRes?.items) ? ordersRes.items : []);
      })
      .catch((err) => {
        if (active) setError(crmError(err));
      })
      .finally(() => {
        if (active) setLoadingRelated(false);
      });
    return () => {
      active = false;
    };
  }, [row.id]);

  const filteredPurchases = React.useMemo(() => {
    const q = ordersSearch.trim().toLowerCase();
    const list = purchaseHistory.filter((inv) => {
      const status = String(inv.status || 'PENDING').toUpperCase();
      if (ordersStatus !== 'ALL' && status !== ordersStatus) return false;
      if (!q) return true;
      const itemNames =
        inv.items?.map((i) => i.itemName || i.product?.name).filter(Boolean).join(' ') ||
        inv.planName ||
        '';
      return (
        String(inv.invoiceNo || '').toLowerCase().includes(q) ||
        itemNames.toLowerCase().includes(q)
      );
    });
    const sorted = [...list];
    sorted.sort((a, b) => {
      if (ordersSort === 'date_asc') {
        return new Date(a.issueDate || a.createdAt || 0) - new Date(b.issueDate || b.createdAt || 0);
      }
      if (ordersSort === 'amount_desc') {
        return Number(b.totalAmount || 0) - Number(a.totalAmount || 0);
      }
      if (ordersSort === 'amount_asc') {
        return Number(a.totalAmount || 0) - Number(b.totalAmount || 0);
      }
      return new Date(b.issueDate || b.createdAt || 0) - new Date(a.issueDate || a.createdAt || 0);
    });
    return sorted;
  }, [purchaseHistory, ordersSearch, ordersStatus, ordersSort]);

  const pageSize = 8;
  const totalOrderPages = Math.max(1, Math.ceil(filteredPurchases.length / pageSize));
  const safeOrderPage = Math.min(ordersPage, totalOrderPages);
  const paginatedPurchases = filteredPurchases.slice(
    (safeOrderPage - 1) * pageSize,
    safeOrderPage * pageSize,
  );

  const purchaseTotals = React.useMemo(() => {
    return purchaseHistory.reduce(
      (acc, inv) => {
        acc.total += Number(inv.totalAmount || 0);
        acc.paid += Number(inv.paidAmount || 0);
        acc.due += Number(inv.balanceAmount || 0);
        return acc;
      },
      { total: 0, paid: 0, due: 0 },
    );
  }, [purchaseHistory]);

  const handleConfirmDeletePurchase = async () => {
    if (!deleteTarget) return;
    setDeletingOrder(true);
    try {
      await deletePosOrder(deleteTarget.id);
      toast.success(`Purchase ${deleteTarget.invoiceNo} deleted across all modules.`);
      setDeleteTarget(null);
      await fetchPurchaseHistory();
    } catch (err) {
      toast.error(crmError(err) || 'Failed to delete purchase.');
    } finally {
      setDeletingOrder(false);
    }
  };

  const assignedName = personName(row.assignedEmployee) || row.assignedEmployee || 'Unassigned';
  const assignedTeamName = row.team?.name || row.assignedTeam?.name;

  return (
    <div className="space-y-4">
      {/* Customer Header Card */}
      <div className="flex flex-col gap-3 rounded-2xl border border-emerald-100 bg-[#F5FAF7] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <CustomerAvatar row={row} size="lg" className="shadow-sm" />
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-bold text-[#172033] break-words">
              {resolvePrimaryCustomerName(row)}
            </h3>
            <p className="text-xs text-slate-500 break-words mt-0.5">
              {resolveCustomerLocation(row) ? `${resolveCustomerLocation(row)} · ` : ''}
              {row.customerType || 'Customer'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={String(row.customerStatus || row.status || 'inactive').toLowerCase()} />
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              row.isActive !== false ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
            }`}
          >
            {row.isActive !== false ? 'Active Account' : 'Inactive Account'}
          </span>
        </div>
      </div>

      {/* Quick Action Buttons */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => onAssignTeam && onAssignTeam(row)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-[#173D30] shadow-2xs transition hover:bg-emerald-100 cursor-pointer"
        >
          <UsersRound className="size-3.5 text-[#173D30]" />
          {assignedTeamName ? `Team: ${assignedTeamName}` : 'Assign Team'}
        </button>
        {onResetPassword && (
          <button
            type="button"
            onClick={() => onResetPassword(row)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 shadow-2xs transition hover:bg-amber-100 cursor-pointer"
          >
            <KeyRound className="size-3.5 text-amber-700" />
            {row?.hasAuthAccount ? 'Reset Password' : 'Set Password'}
          </button>
        )}
        {row.phone && (
          <a
            href={`tel:${row.phone}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-emerald-200 hover:bg-emerald-50 hover:text-[#173D30]"
          >
            <Phone className="size-3.5 text-slate-400" />
            Call {row.phone}
          </a>
        )}
        {row.email && (
          <a
            href={`mailto:${row.email}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-emerald-200 hover:bg-emerald-50 hover:text-[#173D30]"
          >
            <Mail className="size-3.5 text-slate-400" />
            Email {row.email}
          </a>
        )}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap border-b border-slate-200">
        {[
          { id: 'overview', label: 'Overview' },
          { id: 'orders', label: `Purchase History (${purchaseHistory.length})` },
          { id: 'gst', label: 'GST & Billing' },
          { id: 'deals', label: `Deals (${related.deals?.length || 0})` },
          { id: 'visits', label: `Visits (${related.visits?.length || 0})` },
          { id: 'activities', label: `Activities (${related.activities?.length || 0})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`border-b-2 px-3 py-2 text-xs font-semibold transition ${
              activeTab === tab.id
                ? 'border-[#173D30] text-[#173D30]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Panels */}
      {activeTab === 'overview' && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Detail icon={Phone} label="Phone Number" value={row.phone} />
            <Detail icon={Mail} label="Email Address" value={row.email} />
            <Detail icon={Building2} label="Company Name" value={row.companyName} />
            <Detail icon={Briefcase} label="Customer Type" value={row.customerType} />
            <Detail icon={User} label="Assigned Employee" value={assignedName} />
            <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                  <UsersRound className="size-3.5 text-slate-400" />
                  Assigned Team
                </p>
                <div className="mt-1 truncate text-sm font-semibold text-slate-800">
                  {assignedTeamName ? (
                    <span className="inline-flex items-center gap-1.5 text-emerald-800 font-semibold">
                      <span className="size-1.5 rounded-full bg-emerald-500" />
                      {assignedTeamName}
                    </span>
                  ) : (
                    <span className="text-slate-400 font-normal">Unassigned</span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onAssignTeam && onAssignTeam(row)}
                className="shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:border-emerald-300 hover:bg-emerald-50 transition cursor-pointer"
              >
                {assignedTeamName ? 'Change' : 'Assign'}
              </button>
            </div>
            <Detail icon={MapPin} label="Location" value={[row.address, row.city, row.state, row.country].filter(Boolean).join(', ')} />
            <Detail
              icon={CreditCard}
              label="Subscription Plan"
              value={
                row.planName || row.plan || row.currentSubscription?.plan?.name
                  ? `${row.planName || row.plan || row.currentSubscription?.plan?.name}${
                      row.subscriptionStatus && row.subscriptionStatus !== 'ACTIVE'
                        ? ` (${titleCase(row.subscriptionStatus)})`
                        : ''
                    }`
                  : 'Not Purchased'
              }
            />
            {(row.planName || row.plan || row.currentSubscription?.plan?.name) && row.billingCycle ? (
              <Detail
                icon={CalendarDays}
                label="Billing Cycle & Validity"
                value={`${titleCase(row.billingCycle)} · ${formatDate(row.startDate || row.subscriptionStartDate)} – ${formatDate(row.endDate || row.subscriptionEndDate)}`}
              />
            ) : null}
            {row.leadId ? <Detail icon={Briefcase} label="Original Lead" value={`Lead #${row.leadId}`} /> : null}
            <Detail icon={CalendarDays} label="Created At" value={formatDate(row.createdAt)} />
            <Detail icon={Clock} label="Category Status" value={titleCase(row.status || 'ACTIVE')} />
          </div>

          {row.notes && (
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Notes</p>
              <p className="mt-1 text-sm text-slate-700 leading-relaxed">{row.notes}</p>
            </div>
          )}
        </div>
      )}

      {activeTab === 'deals' && (
        <div className="space-y-2">
          {error && <p className="text-xs text-rose-600">{error}</p>}
          {loadingRelated ? (
            <p className="py-6 text-center text-xs text-slate-500">Loading deals…</p>
          ) : related.deals?.length > 0 ? (
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
              {related.deals.map((deal) => (
                <div key={deal.id} className="flex items-center justify-between p-3 text-sm">
                  <div>
                    <p className="font-semibold text-slate-800">{deal.title || 'Untitled Deal'}</p>
                    <p className="text-xs text-slate-500">Stage: {deal.stage?.name || deal.stage || 'In Progress'}</p>
                  </div>
                  <span className="font-bold text-[#173D30]">
                    {deal.amount ? `₹${Number(deal.amount).toLocaleString()}` : '—'}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-6 text-center text-xs text-slate-500">
              No deals associated with this customer.
            </div>
          )}
        </div>
      )}

      {activeTab === 'visits' && (
        <div className="space-y-2">
          {error && <p className="text-xs text-rose-600">{error}</p>}
          {loadingRelated ? (
            <p className="py-6 text-center text-xs text-slate-500">Loading visits…</p>
          ) : related.visits?.length > 0 ? (
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
              {related.visits.map((visit) => (
                <div key={visit.id} className="flex items-center justify-between p-3 text-sm">
                  <div>
                    <p className="font-semibold text-slate-800">{visit.purpose || 'Client Visit'}</p>
                    <p className="text-xs text-slate-500">
                      {visit.location || visit.address || 'Location recorded'} · {formatDate(visit.date)}
                    </p>
                  </div>
                  <StatusBadge status={String(visit.status || 'scheduled').toLowerCase()} />
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-6 text-center text-xs text-slate-500">
              No scheduled or completed visits for this customer.
            </div>
          )}
        </div>
      )}

      {activeTab === 'activities' && (
        <div className="space-y-2">
          {error && <p className="text-xs text-rose-600">{error}</p>}
          {loadingRelated ? (
            <p className="py-6 text-center text-xs text-slate-500">Loading activities…</p>
          ) : related.activities?.length > 0 ? (
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
              {related.activities.map((act) => (
                <div key={act.id} className="p-3 text-sm">
                  <p className="font-medium text-slate-800">{act.description || act.title || 'Customer Activity'}</p>
                  <p className="mt-0.5 text-xs text-slate-400">{formatDate(act.createdAt)}</p>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-6 text-center text-xs text-slate-500">
              No logged activities for this customer.
            </div>
          )}
        </div>
      )}

      {activeTab === 'gst' && (
        <CustomerGstProfilesCard customerId={row?.id} customer={row} />
      )}

      {activeTab === 'orders' && (
        <div className="space-y-4">
          {/* Summary Strip */}
          {!loadingRelated && !ordersError && purchaseHistory.length > 0 && (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5">
                <p className="text-[11px] font-medium text-slate-500">Purchases</p>
                <p className="mt-0.5 text-base font-bold text-[#172033] tabular-nums">
                  {purchaseHistory.length}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5">
                <p className="text-[11px] font-medium text-slate-500">Total Billed</p>
                <p className="mt-0.5 text-base font-bold text-[#172033] tabular-nums">
                  {formatInr(purchaseTotals.total)}
                </p>
              </div>
              <div className="rounded-xl border border-emerald-100 bg-emerald-50/40 px-3.5 py-2.5">
                <p className="text-[11px] font-medium text-emerald-700">Total Paid</p>
                <p className="mt-0.5 text-base font-bold text-emerald-700 tabular-nums">
                  {formatInr(purchaseTotals.paid)}
                </p>
              </div>
              <div className="rounded-xl border border-amber-100 bg-amber-50/40 px-3.5 py-2.5">
                <p className="text-[11px] font-medium text-amber-700">Balance Due</p>
                <p className="mt-0.5 text-base font-bold text-amber-700 tabular-nums">
                  {formatInr(purchaseTotals.due)}
                </p>
              </div>
            </div>
          )}

          {/* Search, Filter & Sort Toolbar */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 min-w-0">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={ordersSearch}
                onChange={(e) => {
                  setOrdersSearch(e.target.value);
                  setOrdersPage(1);
                }}
                placeholder="Search invoice # or plan/product…"
                className="h-9 w-full rounded-xl border border-slate-200 bg-white pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#1E6B52] focus:outline-none focus:ring-2 focus:ring-[#1E6B52]/15"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={ordersStatus}
                onChange={(e) => {
                  setOrdersStatus(e.target.value);
                  setOrdersPage(1);
                }}
                className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-[#1E6B52] focus:outline-none"
              >
                <option value="ALL">All Statuses</option>
                <option value="PAID">Paid</option>
                <option value="PARTIALLY_PAID">Partially Paid</option>
                <option value="PENDING">Pending</option>
                <option value="OVERDUE">Overdue</option>
              </select>
              <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 h-9">
                <ArrowUpDown className="size-3.5 text-slate-400" />
                <select
                  value={ordersSort}
                  onChange={(e) => setOrdersSort(e.target.value)}
                  className="bg-transparent text-xs font-medium text-slate-700 focus:outline-none"
                >
                  <option value="date_desc">Newest First</option>
                  <option value="date_asc">Oldest First</option>
                  <option value="amount_desc">Highest Amount</option>
                  <option value="amount_asc">Lowest Amount</option>
                </select>
              </div>
              <button
                type="button"
                onClick={fetchPurchaseHistory}
                title="Refresh purchase history"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-emerald-50/50"
              >
                <RotateCw className="size-3.5" />
                Refresh
              </button>
            </div>
          </div>

          {loadingRelated ? (
            <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-6">
              <div className="h-4 w-40 animate-pulse rounded bg-slate-100" />
              <div className="h-10 w-full animate-pulse rounded-xl bg-slate-100" />
              <div className="h-10 w-full animate-pulse rounded-xl bg-slate-100" />
            </div>
          ) : ordersError ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-rose-200 bg-rose-50/60 p-6 text-center">
              <CircleAlert className="size-6 text-rose-600" />
              <p className="mt-2 text-xs font-semibold text-rose-800">{ordersError}</p>
              <button
                type="button"
                onClick={fetchPurchaseHistory}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#1E6B52] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#175540]"
              >
                <RotateCw className="size-3.5" />
                Retry
              </button>
            </div>
          ) : paginatedPurchases.length > 0 ? (
            <>
              {/* Desktop & Tablet Horizontal Table */}
              <div className="hidden md:block overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
                <table className="w-full min-w-[1040px] text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="min-w-[155px] px-4 py-3 whitespace-nowrap">Invoice Number</th>
                      <th className="min-w-[125px] px-4 py-3 whitespace-nowrap">Purchase Date</th>
                      <th className="min-w-[190px] px-4 py-3 whitespace-nowrap">Products / Plans</th>
                      <th className="min-w-[120px] px-4 py-3 text-right whitespace-nowrap">Total Amount</th>
                      <th className="min-w-[120px] px-4 py-3 text-right whitespace-nowrap">Paid Amount</th>
                      <th className="min-w-[120px] px-4 py-3 text-right whitespace-nowrap">Due Amount</th>
                      <th className="min-w-[130px] px-4 py-3 whitespace-nowrap">Payment Status</th>
                      <th className="min-w-[115px] px-4 py-3 text-center whitespace-nowrap">Invoice PDF</th>
                      <th className="min-w-[105px] px-4 py-3 text-right whitespace-nowrap">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {paginatedPurchases.map((inv) => {
                      const itemNames =
                        inv.items?.map((i) => i.itemName || i.product?.name).filter(Boolean).join(', ') ||
                        inv.planName ||
                        'POS Order';
                      const due = Number(inv.balanceAmount || 0);
                      const detailHref =
                        String(inv.source || '').toUpperCase() === 'POS'
                          ? `/admin/pos/orders?search=${encodeURIComponent(inv.invoiceNo || '')}`
                          : `/admin/customer/invoices?search=${encodeURIComponent(inv.invoiceNo || '')}`;
                      return (
                        <tr key={inv.id} className="transition-colors hover:bg-emerald-50/30">
                          <td className="px-4 py-3 whitespace-nowrap">
                            <a
                              href={detailHref}
                              className="inline-flex items-center gap-1 font-bold text-[#173D30] hover:text-[#1E6B52] hover:underline"
                              title="Open invoice details"
                            >
                              {inv.invoiceNo}
                              <ExternalLink className="size-3 opacity-60" />
                            </a>
                          </td>
                          <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                            {formatDate(inv.issueDate || inv.createdAt)}
                          </td>
                          <td className="px-4 py-3 text-slate-700 max-w-[230px]">
                            <span className="line-clamp-2 font-medium" title={itemNames}>
                              {itemNames}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right font-semibold text-slate-900 whitespace-nowrap tabular-nums">
                            {formatInr(inv.totalAmount)}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold text-emerald-700 whitespace-nowrap tabular-nums">
                            {formatInr(inv.paidAmount)}
                          </td>
                          <td
                            className={`px-4 py-3 text-right font-semibold whitespace-nowrap tabular-nums ${
                              due > 0.01 ? 'text-orange-600' : 'text-slate-500'
                            }`}
                          >
                            {formatInr(due)}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <StatusBadge status={String(inv.status || 'PENDING').toLowerCase()} />
                          </td>
                          <td className="px-4 py-3 text-center whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() =>
                                downloadSalesInvoicePdf(inv.id, `${inv.invoiceNo}.pdf`).catch((err) =>
                                  toast.error(err.message),
                                )
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-emerald-200 hover:bg-emerald-50"
                            >
                              <Download className="size-3.5" />
                              PDF
                            </button>
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            {canDeletePurchase ? (
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(inv)}
                                title="Permanently delete purchase"
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                              >
                                <Trash2 className="size-3.5" />
                                Delete
                              </button>
                            ) : (
                              <span className="text-[11px] text-slate-400">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards */}
              <div className="grid gap-3 md:hidden">
                {paginatedPurchases.map((inv) => {
                  const itemNames =
                    inv.items?.map((i) => i.itemName || i.product?.name).filter(Boolean).join(', ') ||
                    inv.planName ||
                    'POS Order';
                  const due = Number(inv.balanceAmount || 0);
                  const detailHref =
                    String(inv.source || '').toUpperCase() === 'POS'
                      ? `/admin/pos/orders?search=${encodeURIComponent(inv.invoiceNo || '')}`
                      : `/admin/customer/invoices?search=${encodeURIComponent(inv.invoiceNo || '')}`;
                  return (
                    <div
                      key={inv.id}
                      className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <a
                            href={detailHref}
                            className="inline-flex items-center gap-1 text-xs font-bold text-[#173D30] hover:underline truncate"
                          >
                            {inv.invoiceNo}
                            <ExternalLink className="size-3 opacity-60 shrink-0" />
                          </a>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {formatDate(inv.issueDate || inv.createdAt)}
                          </p>
                        </div>
                        <StatusBadge status={String(inv.status || 'PENDING').toLowerCase()} />
                      </div>
                      <p className="text-xs font-medium text-slate-700 line-clamp-2">{itemNames}</p>
                      <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5">
                        <div>
                          <p className="text-[10px] font-medium text-slate-500">Total</p>
                          <p className="text-xs font-bold text-slate-900 tabular-nums">
                            {formatInr(inv.totalAmount)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-medium text-emerald-700">Paid</p>
                          <p className="text-xs font-bold text-emerald-700 tabular-nums">
                            {formatInr(inv.paidAmount)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-medium text-orange-600">Due</p>
                          <p
                            className={`text-xs font-bold tabular-nums ${
                              due > 0.01 ? 'text-orange-600' : 'text-slate-500'
                            }`}
                          >
                            {formatInr(due)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            downloadSalesInvoicePdf(inv.id, `${inv.invoiceNo}.pdf`).catch((err) =>
                              toast.error(err.message),
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-emerald-50"
                        >
                          <Download className="size-3.5" />
                          Download PDF
                        </button>
                        {canDeletePurchase && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(inv)}
                            className="inline-flex items-center gap-1 rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="size-3.5" />
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Pagination */}
              {totalOrderPages > 1 && (
                <div className="flex items-center justify-between pt-1 text-xs text-slate-500">
                  <span>
                    Showing {(safeOrderPage - 1) * pageSize + 1}–
                    {Math.min(safeOrderPage * pageSize, filteredPurchases.length)} of{' '}
                    {filteredPurchases.length}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={safeOrderPage <= 1}
                      onClick={() => setOrdersPage((p) => Math.max(1, p - 1))}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 disabled:opacity-40"
                    >
                      Previous
                    </button>
                    <span className="px-2 font-semibold text-slate-700">
                      Page {safeOrderPage} / {totalOrderPages}
                    </span>
                    <button
                      type="button"
                      disabled={safeOrderPage >= totalOrderPages}
                      onClick={() => setOrdersPage((p) => Math.min(totalOrderPages, p + 1))}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 p-8 text-center">
              <Receipt className="mx-auto size-8 text-slate-300" />
              <p className="mt-2 text-xs font-semibold text-slate-600">
                {purchaseHistory.length > 0
                  ? 'No purchases match your current search or filter.'
                  : 'No POS or sales invoices recorded for this customer yet.'}
              </p>
            </div>
          )}

          {/* Permanent Delete Purchase Confirmation Dialog */}
          <Dialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && !deletingOrder && setDeleteTarget(null)}>
            <DialogContent className="max-w-md rounded-2xl">
              <DialogTitle className="text-base font-bold text-slate-900">
                Permanently Delete {deleteTarget?.invoiceNo}?
              </DialogTitle>
              <DialogDescription className="text-xs leading-relaxed text-slate-600">
                You are about to permanently delete invoice{' '}
                <strong>{deleteTarget?.invoiceNo}</strong> for{' '}
                <strong>{row.companyName || row.name}</strong> ({formatInr(deleteTarget?.totalAmount)}).
                This will permanently remove the purchase across Customer Purchase History, POS Orders,
                Invoices &amp; Billing, Customer App (Orders, Subscription Plans, Payment History),
                linked subscription/installments, and unstarted calendar schedules. Immutable audit
                evidence will be retained in the Audit Log. This action cannot be undone.
              </DialogDescription>
              <div className="mt-4 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={deletingOrder}
                  onClick={() => setDeleteTarget(null)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  disabled={deletingOrder}
                  onClick={handleConfirmDeletePurchase}
                  className="bg-rose-600 text-white hover:bg-rose-700"
                >
                  {deletingOrder ? 'Deleting Permanently…' : 'Permanently Delete'}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      )}
    </div>
  );
}

function Detail({ icon: Icon, label, value }) {
  return (
    <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-3">
      <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
        <Icon className="size-3.5 text-slate-400" />
        {label}
      </p>
      <div className="mt-1 truncate text-sm font-semibold text-slate-800">{value || '—'}</div>
    </div>
  );
}

function CustomerEmptyState({ onAdd, onImport, allowed }) {
  return (
    <div className="rounded-2xl border border-dashed border-[#DCE8E0] bg-white px-5 py-12 text-center shadow-sm sm:py-16">
      <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-[#EAF7EF] text-[#173D30]">
        <UsersRound className="size-8" aria-hidden="true" />
      </div>
      <h2 className="mt-5 text-lg font-bold text-[#172033]">No customers found</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
        There are no customers matching your search or filters.
      </p>
      {allowed && (
        <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
          <Button
            onClick={onAdd}
            className="h-10 rounded-xl bg-[#173D30] px-4 font-semibold text-white hover:bg-[#205541]"
          >
            <Plus className="mr-2 size-4" />
            Add Customer
          </Button>
          <Button
            variant="outline"
            onClick={onImport}
            className="h-10 rounded-xl border-slate-200 px-4 font-semibold"
          >
            <Upload className="mr-2 size-4" />
            Import Customers
          </Button>
        </div>
      )}
    </div>
  );
}

function ImportCustomersDialog({
  fileName,
  rows,
  error,
  result,
  busy,
  progress,
  onClose,
  onChoose,
  onImport,
}) {
  const validCount = rows.filter((item) => !item.error).length;
  const invalidCount = rows.length - validCount;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/45 p-3 backdrop-blur-[2px]"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="customer-import-title"
        className="flex max-h-[min(88vh,760px)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
          <div>
            <h2 id="customer-import-title" className="text-lg font-bold text-[#172033]">
              Import Customers
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Upload a CSV file of customer records. Phone number is required for each customer.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close import"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-5 sm:p-6">
          <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-dashed border-emerald-200 bg-[#F5FAF7] p-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl bg-white text-emerald-700 shadow-sm">
                <FileSpreadsheet className="size-5" />
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-800">Choose a CSV file</p>
                <p className="text-xs text-slate-500">Up to 1,000 records, 2 MB max</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={`data:text/csv;charset=utf-8,${encodeURIComponent(
                  'name,companyName,email,phone,customerType,industry,status,city,address,notes\nAcme Solutions,Acme Group,contact@acme.com,+919876543210,ENTERPRISE,Technology,ACTIVE,Mumbai,101 BKC,Enterprise account'
                )}`}
                download="customer-import-template.csv"
                className="rounded-lg px-3 py-2 text-xs font-semibold text-[#173D30] hover:bg-white"
              >
                Download template
              </a>
              <Button type="button" variant="outline" onClick={onChoose} disabled={busy} className="h-9 rounded-lg">
                <Upload className="mr-2 size-4" />
                Choose CSV
              </Button>
            </div>
          </div>

          {fileName && <p className="truncate text-xs font-medium text-slate-600">Selected: {fileName}</p>}
          {error && (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"
            >
              <CircleAlert className="mt-0.5 size-4 shrink-0" />
              {error}
            </p>
          )}

          {rows.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2 text-xs">
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800">
                  {validCount} ready
                </span>
                {invalidCount > 0 && (
                  <span className="rounded-full bg-rose-50 px-2.5 py-1 font-semibold text-rose-700">
                    {invalidCount} need attention
                  </span>
                )}
                <span className="rounded-full bg-slate-100 px-2.5 py-1 font-semibold text-slate-600">
                  {rows.length} rows
                </span>
              </div>
              <div className="max-h-64 overflow-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-slate-50 text-slate-500">
                    <tr>
                      <th className="px-3 py-2.5">Row</th>
                      <th className="px-3 py-2.5">Customer</th>
                      <th className="px-3 py-2.5">Phone</th>
                      <th className="px-3 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.slice(0, 100).map((item) => (
                      <tr key={item.rowNumber}>
                        <td className="px-3 py-2.5 text-slate-500">{item.rowNumber}</td>
                        <td className="px-3 py-2.5">
                          <span className="block max-w-[180px] truncate font-medium text-slate-700">
                            {item.customer.name}
                          </span>
                          <span className="block max-w-[180px] truncate text-slate-500">
                            {item.customer.companyName || item.customer.email || 'No company'}
                          </span>
                        </td>
                        <td className="max-w-[140px] truncate px-3 py-2.5 text-slate-600">
                          {item.customer.phone || '—'}
                        </td>
                        <td className="px-3 py-2.5">
                          {item.error ? (
                            <span className="text-rose-700">{item.error}</span>
                          ) : (
                            <span className="text-emerald-700">Ready</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {rows.length > 100 && (
                  <p className="border-t bg-slate-50 p-2 text-center text-xs text-slate-500">
                    Showing first 100 preview rows; all {rows.length} rows are included in the import.
                  </p>
                )}
              </div>
            </div>
          )}

          {busy && (
            <div className="space-y-2" role="status">
              <div className="flex justify-between text-xs text-slate-600">
                <span>Importing customers…</span>
                <span>{progress}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-[#20C466] transition-[width] duration-200"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {result && (
            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="grid grid-cols-3 gap-2 text-center">
                {[
                  { label: 'Created', value: result.created, color: 'text-emerald-700' },
                  { label: 'Duplicates', value: result.duplicates, color: 'text-amber-700' },
                  { label: 'Failed', value: result.failed, color: 'text-rose-700' },
                ].map((item) => (
                  <div key={item.label}>
                    <p className="text-xl font-bold text-slate-800">{item.value}</p>
                    <p className={`text-xs font-medium ${item.color}`}>{item.label}</p>
                  </div>
                ))}
              </div>
              {result.failures?.length > 0 && (
                <ul className="max-h-24 list-disc space-y-1 overflow-auto pl-4 text-xs text-slate-600">
                  {result.failures.map((message) => (
                    <li key={message}>{message}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-col-reverse justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
          <p className="text-xs text-slate-500">
            Required columns: name, phone. Company, email, and type are optional.
          </p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={busy} className="rounded-lg">
              {result ? 'Done' : 'Cancel'}
            </Button>
            {!result && (
              <Button
                type="button"
                onClick={onImport}
                disabled={busy || validCount === 0}
                className="rounded-lg bg-[#173D30] font-semibold text-white hover:bg-[#205541]"
              >
                {busy ? 'Importing…' : `Import ${validCount || ''} Customers`}
              </Button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

function parseCustomerCsv(text) {
  const records = parseCsv(text);
  if (!records.length) return [];
  const normalize = (value) => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const headers = records.shift().map(normalize);
  const indexOf = (...names) => headers.findIndex((header) => names.includes(header));
  const nameIndex = indexOf('name', 'customername', 'fullname', 'client');
  if (nameIndex < 0) throw new Error('Add a customer name column (e.g. name or customerName) to the CSV.');

  const fieldIndexes = {
    companyName: indexOf('companyname', 'company', 'organization', 'businessname'),
    email: indexOf('email', 'emailaddress'),
    phone: indexOf('phone', 'phonenumber', 'mobile', 'telephone'),
    customerType: indexOf('customertype', 'type', 'segment'),
    industry: indexOf('industry', 'sector'),
    status: indexOf('status', 'category'),
    city: indexOf('city'),
    state: indexOf('state'),
    country: indexOf('country'),
    address: indexOf('address', 'street'),
    notes: indexOf('notes', 'description', 'remarks'),
  };

  return records
    .filter((row) => row.some((cell) => String(cell || '').trim()))
    .map((row, offset) => {
      const name = String(row[nameIndex] || '').trim();
      const get = (key) => (fieldIndexes[key] >= 0 ? String(row[fieldIndexes[key]] || '').trim() : '');
      let error = '';
      if (!name) error = 'Customer name is required.';
      const phone = get('phone');
      if (!error && !phone) {
        error = 'Phone number is required.';
      }
      const email = get('email');
      if (!error && email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        error = 'Email address is invalid.';
      }

      const status = get('status').toUpperCase() || 'ACTIVE';

      return {
        rowNumber: offset + 2,
        error,
        customer: {
          name,
          companyName: get('companyName') || undefined,
          email: email || undefined,
          phone,
          customerType: get('customerType').toUpperCase() || 'ENTERPRISE',
          industry: get('industry') || undefined,
          status,
          city: get('city') || undefined,
          state: get('state') || undefined,
          country: get('country') || 'India',
          address: get('address') || undefined,
          notes: get('notes') || undefined,
        },
      };
    });
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let value = '';
  let quoted = false;
  const input = String(text || '').replace(/^\uFEFF/, '');
  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    if (char === '"') {
      if (quoted && input[index + 1] === '"') {
        value += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === ',' && !quoted) {
      row.push(value);
      value = '';
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && input[index + 1] === '\n') index += 1;
      row.push(value);
      rows.push(row);
      row = [];
      value = '';
    } else {
      value += char;
    }
  }
  if (quoted) throw new Error('The CSV contains an unclosed quoted value.');
  if (value.length || row.length) {
    row.push(value);
    rows.push(row);
  }
  return rows;
}

function titleCase(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

function Field({ label, children }) {
  return <Label className="grid gap-1.5 text-xs font-semibold text-slate-700">{label}{children}</Label>;
}

function CustomerTeamAssignModal({ customer, teams = [], open, onOpenChange, onAssigned }) {
  const [selectedTeamId, setSelectedTeamId] = React.useState('');
  const [assignmentDate, setAssignmentDate] = React.useState(new Date().toISOString().slice(0, 10));
  const [reassignPendingTasks, setReassignPendingTasks] = React.useState(true);
  const [loading, setLoading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [history, setHistory] = React.useState([]);

  React.useEffect(() => {
    if (!open || !customer) {
      setSelectedTeamId('');
      setHistory([]);
      return;
    }

    const currentTeamId = customer.assignedTeamId || customer.team?.id || customer.assignedTeam?.id || '';
    setSelectedTeamId(currentTeamId ? String(currentTeamId) : '');
    setAssignmentDate(new Date().toISOString().slice(0, 10));
    setReassignPendingTasks(true);

    let active = true;
    setLoading(true);
    getCustomerAssignedTeam(customer.id)
      .then((data) => {
        if (!active) return;
        if (data?.history && Array.isArray(data.history)) {
          setHistory(data.history);
        }
        if (data?.team?.id) {
          setSelectedTeamId(String(data.team.id));
        }
      })
      .catch((err) => {
        console.warn('Could not load assigned team details', err);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [customer, open]);

  if (!customer) return null;

  const currentAssignedName = customer.team?.name || customer.assignedTeam?.name || null;
  const selectedTeam = teams.find((t) => String(t.id) === String(selectedTeamId));

  const handleSave = async () => {
    setSaving(true);
    try {
      const targetTeamId = selectedTeamId ? Number(selectedTeamId) : null;
      await assignCustomerTeam(customer.id, targetTeamId, reassignPendingTasks);
      toast.success(
        targetTeamId
          ? `Assigned customer to ${selectedTeam?.name || 'team'}`
          : 'Customer team unassigned successfully'
      );
      onAssigned?.();
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || 'Failed to update team assignment');
    } finally {
      setSaving(false);
    }
  };

  const handleUnassign = async () => {
    setSaving(true);
    try {
      await assignCustomerTeam(customer.id, null, false);
      toast.success('Customer unassigned from team');
      onAssigned?.();
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || 'Failed to unassign team');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg sm:max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <DialogTitle className="flex items-center gap-2 text-lg font-bold text-[#172033]">
          <span className="flex size-8 items-center justify-center rounded-xl bg-emerald-50 text-[#173D30]">
            <UsersRound className="size-4" />
          </span>
          Customer Team Assignment
        </DialogTitle>
        <DialogDescription className="text-xs text-slate-500">
          Assign this customer to a team pod to distribute calendar activities, visits, and team tasks.
        </DialogDescription>

        <div className="mt-4 space-y-4">
          {/* Customer Summary Card */}
          <div className="flex items-center justify-between rounded-xl border border-emerald-100 bg-[#F5FAF7] p-3.5">
            <div className="flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white text-xs font-bold text-[#173D30] shadow-2xs">
                {(customer.name || 'CU')
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((p) => p[0])
                  .join('')
                  .toUpperCase()}
              </span>
              <div>
                <p className="text-sm font-bold text-[#172033]">{customer.name}</p>
                <p className="text-xs text-slate-500">
                  {customer.companyName ? `${customer.companyName} · ` : ''}
                  {customer.phone || customer.email || 'No contact specified'}
                </p>
              </div>
            </div>
            <div className="text-right">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Current Team
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  currentAssignedName
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-slate-200 text-slate-700'
                }`}
              >
                {currentAssignedName || 'Unassigned'}
              </span>
            </div>
          </div>

          {/* Select Team Form */}
          <div className="space-y-3">
            <Field label="Select Team Pod *">
              <select
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100"
                value={selectedTeamId}
                onChange={(e) => setSelectedTeamId(e.target.value)}
              >
                <option value="">-- No Team (Unassigned) --</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} {t.code ? `[${t.code}]` : ''} {t.head && t.head !== 'Unassigned' ? `· Lead: ${t.head}` : ''}
                  </option>
                ))}
              </select>
            </Field>

            {/* Selected Team Details Card */}
            {selectedTeam && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-800 text-sm">{selectedTeam.name}</span>
                    {selectedTeam.code && (
                      <span className="rounded-md bg-emerald-100/70 px-1.5 py-0.5 text-[11px] font-mono font-semibold text-emerald-800">
                        {selectedTeam.code}
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-slate-500 font-medium">
                    Capacity: {selectedTeam.memberCount || selectedTeam.members?.length || 0} / {selectedTeam.capacity || 10} members
                  </span>
                </div>

                {/* Team Lead */}
                <div className="rounded-lg border border-slate-200 bg-white p-2.5 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-xs font-bold text-emerald-800">
                      {(selectedTeam.head || 'L')[0]?.toUpperCase()}
                    </span>
                    <div>
                      <p className="text-xs font-semibold text-slate-800">
                        {selectedTeam.head || selectedTeam.leader?.name || 'Unassigned Team Lead'}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {selectedTeam.leader?.email || selectedTeam.leader?.phone || 'Team Lead'}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold tracking-wide text-emerald-700 uppercase">
                    Team Lead
                  </span>
                </div>

                {/* Team Members List */}
                {Array.isArray(selectedTeam.members) && selectedTeam.members.length > 0 && (
                  <div>
                    <p className="text-[11px] font-semibold text-slate-600 mb-1.5">
                      Pod Members ({selectedTeam.members.length}):
                    </p>
                    <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-1 bg-white rounded-lg border border-slate-200">
                      {selectedTeam.members.map((m, idx) => {
                        const mName =
                          m.employee?.name ||
                          (m.employee ? `${m.employee.firstName || ''} ${m.employee.lastName || ''}`.trim() : null) ||
                          m.name ||
                          `Member ${idx + 1}`;
                        const mRole = m.role || m.employee?.designation || 'Member';
                        return (
                          <span
                            key={m.id || idx}
                            className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-[11px] text-slate-700"
                            title={`${mName} (${mRole})`}
                          >
                            <span className="size-1.5 rounded-full bg-emerald-500" />
                            <span className="font-medium max-w-[110px] truncate">{mName}</span>
                            <span className="text-[10px] text-slate-400">({mRole})</span>
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Assignment Date */}
            <Field label="Assignment Date">
              <Input
                type="date"
                value={assignmentDate}
                onChange={(e) => setAssignmentDate(e.target.value)}
              />
            </Field>

            {/* Reassign Pending Tasks Checkbox */}
            <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-white p-3 cursor-pointer hover:bg-slate-50 transition">
              <input
                type="checkbox"
                checked={reassignPendingTasks}
                onChange={(e) => setReassignPendingTasks(e.target.checked)}
                className="mt-0.5 size-4 rounded text-[#173D30] focus:ring-emerald-400 accent-[#173D30]"
              />
              <div className="text-xs">
                <span className="font-semibold text-slate-800">
                  Reassign pending customer calendar tasks to new team
                </span>
                <p className="mt-0.5 text-slate-500 text-[11px] leading-relaxed">
                  Pending client visits, followup calls, and tasks will be updated and assigned to the new team lead or team members automatically.
                </p>
              </div>
            </label>

            {/* Assignment History */}
            {history.length > 0 && (
              <div className="space-y-1.5 pt-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Recent Team Assignment History
                </p>
                <div className="max-h-24 overflow-y-auto divide-y divide-slate-100 rounded-lg border border-slate-200 bg-slate-50/50 text-xs">
                  {history.slice(0, 5).map((log, idx) => (
                    <div key={log.id || idx} className="p-2 flex items-center justify-between">
                      <span className="text-slate-700 truncate max-w-[280px]">
                        {log.details || log.action || 'Team Assignment Changed'}
                      </span>
                      <span className="text-[10px] text-slate-400 shrink-0">
                        {formatDate(log.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Modal Actions */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
          <div>
            {currentAssignedName && (
              <Button
                type="button"
                variant="outline"
                disabled={saving || loading}
                onClick={handleUnassign}
                className="h-9 rounded-xl border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold"
              >
                <Trash2 className="mr-1.5 size-3.5" />
                Unassign Team
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => onOpenChange?.(false)}
              className="h-9 rounded-xl border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={saving || loading}
              onClick={handleSave}
              className="h-9 rounded-xl bg-[#173D30] text-xs font-semibold text-white hover:bg-[#205541]"
            >
              {saving ? (
                <>
                  <RotateCw className="mr-1.5 size-3.5 animate-spin" />
                  Saving…
                </>
              ) : (
                <>
                  <Check className="mr-1.5 size-3.5" />
                  Save Assignment
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
