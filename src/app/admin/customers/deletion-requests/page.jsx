'use client';

import * as React from 'react';
import { AlertTriangle, Calendar, Eye, RefreshCw, RotateCcw, Search, ShieldAlert, UserX } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { Label } from '@/components/common/Label';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/hooks/use-toast';
import {
  approveAccountDeletionRequest,
  crmError,
  getAccountDeletionRequest,
  loadAccountDeletionRequests,
  rejectAccountDeletionRequest,
  retryAccountDeletionRequest,
  sessionIsSuperAdmin,
} from '@/modules/crm/crm-api';

const STATUS_STYLES = {
  PENDING: 'border-amber-200 bg-amber-50 text-amber-700',
  APPROVED: 'border-sky-200 bg-sky-50 text-sky-700',
  PROCESSING: 'border-sky-200 bg-sky-50 text-sky-700',
  REJECTED: 'border-rose-200 bg-rose-50 text-rose-700',
  CANCELLED: 'border-slate-200 bg-slate-50 text-slate-600',
  COMPLETED: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  FAILED: 'border-rose-300 bg-rose-100 text-rose-800',
};

const STATUS_FILTERS = ['PENDING', 'APPROVED', 'REJECTED', 'PROCESSING', 'COMPLETED', 'FAILED'];

function fmt(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function StatusPill({ status }) {
  return (
    <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-bold ${STATUS_STYLES[status] || STATUS_STYLES.CANCELLED}`}>
      {status}
    </span>
  );
}

function Section({ title, children }) {
  return (
    <div className="rounded-xl border border-slate-200 p-3.5">
      <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">{title}</h3>
      {children}
    </div>
  );
}

function MiniList({ items, render, empty = 'None' }) {
  if (!items?.length) return <p className="text-xs text-slate-400">{empty}</p>;
  return <ul className="space-y-1 text-xs text-slate-700">{items.map((it, i) => <li key={it.id ?? i}>{render(it)}</li>)}</ul>;
}

export default function AccountDeletionRequestsPage() {
  const isSuperAdmin = sessionIsSuperAdmin();

  const [rows, setRows] = React.useState([]);
  const [summary, setSummary] = React.useState({});
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [total, setTotal] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');

  const [status, setStatus] = React.useState('');
  const [searchInput, setSearchInput] = React.useState('');
  const [search, setSearch] = React.useState('');
  const [from, setFrom] = React.useState('');
  const [to, setTo] = React.useState('');

  const [detail, setDetail] = React.useState(null);
  const [detailLoading, setDetailLoading] = React.useState(false);

  const [approveTarget, setApproveTarget] = React.useState(null);
  const [approveText, setApproveText] = React.useState('');
  const [rejectTarget, setRejectTarget] = React.useState(null);
  const [rejectReason, setRejectReason] = React.useState('');
  const [busy, setBusy] = React.useState(false);

  const fetchList = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await loadAccountDeletionRequests({
        page,
        limit: 15,
        status: status || undefined,
        search: search || undefined,
        from: from ? new Date(`${from}T00:00:00`).toISOString() : undefined,
        to: to ? new Date(`${to}T23:59:59`).toISOString() : undefined,
      });
      setRows(Array.isArray(res?.data) ? res.data : []);
      setSummary(res?.summary || {});
      setTotal(Number(res?.meta?.total ?? 0));
      setTotalPages(Math.max(1, Number(res?.meta?.totalPages ?? 1)));
    } catch (err) {
      setError(crmError(err));
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [page, status, search, from, to]);

  React.useEffect(() => { fetchList(); }, [fetchList]);

  // Approved requests run in the background: poll while any are in flight.
  React.useEffect(() => {
    if (!rows.some((r) => r.status === 'APPROVED' || r.status === 'PROCESSING')) return undefined;
    const t = setInterval(fetchList, 8000);
    return () => clearInterval(t);
  }, [rows, fetchList]);

  React.useEffect(() => {
    const t = setTimeout(() => { setPage(1); setSearch(searchInput.trim()); }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const openDetail = async (row) => {
    setDetail({ ...row });
    setDetailLoading(true);
    try {
      setDetail(await getAccountDeletionRequest(row.id));
    } catch (err) {
      toast.error(crmError(err));
    } finally {
      setDetailLoading(false);
    }
  };

  const openApprove = async (row) => {
    setApproveText('');
    setApproveTarget(row);
    try {
      setApproveTarget(await getAccountDeletionRequest(row.id));
    } catch (err) {
      toast.error(crmError(err));
    }
  };

  const doApprove = async () => {
    if (!approveTarget || busy) return;
    setBusy(true);
    try {
      await approveAccountDeletionRequest(approveTarget.id);
      toast.success('Approved. The deletion job has started.');
      setApproveTarget(null);
      setDetail(null);
      fetchList();
    } catch (err) {
      toast.error(crmError(err));
    } finally {
      setBusy(false);
    }
  };

  const doReject = async () => {
    if (!rejectTarget || busy || !rejectReason.trim()) return;
    setBusy(true);
    try {
      await rejectAccountDeletionRequest(rejectTarget.id, rejectReason.trim());
      toast.success('Request rejected. The customer has been notified.');
      setRejectTarget(null);
      setDetail(null);
      fetchList();
    } catch (err) {
      toast.error(crmError(err));
    } finally {
      setBusy(false);
    }
  };

  const doRetry = async (row) => {
    setBusy(true);
    try {
      await retryAccountDeletionRequest(row.id);
      toast.success('Re-queued. Completed stages will not be repeated.');
      fetchList();
    } catch (err) {
      toast.error(crmError(err));
    } finally {
      setBusy(false);
    }
  };

  const cards = [
    ['Pending', summary.pending],
    ['Approved', summary.approved],
    ['Rejected', summary.rejected],
    ['Processing', summary.processing],
    ['Completed', summary.completed],
    ['Failed', summary.failed],
  ];
  const policy = approveTarget?.retentionPolicy;
  const impact = approveTarget?.impact || {};

  return (
    <div className="space-y-5 p-1">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-2xl bg-emerald-50 text-[#16A34A]"><UserX className="size-6" /></div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Account Deletion Requests</h1>
            <p className="text-sm text-slate-500">Customer Management → customer-initiated permanent deletion, approved by a Super Admin.</p>
          </div>
        </div>
        <Button type="button" onClick={fetchList} disabled={loading} className="h-10 rounded-xl bg-[#16A34A] px-4 text-sm font-semibold text-white hover:bg-[#15803D]">
          <RefreshCw className={`mr-2 size-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {cards.map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold text-slate-500">{label}</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{value ?? 0}</p>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
          <div className="md:col-span-4">
            <Label className="mb-1.5 block text-xs font-semibold text-slate-600">Search customer</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Name, email, phone or customer ID" className="h-10 rounded-xl border-slate-200 pl-9" />
            </div>
          </div>
          <div className="md:col-span-2">
            <Label className="mb-1.5 block text-xs font-semibold text-slate-600">Status</Label>
            <select value={status} onChange={(e) => { setPage(1); setStatus(e.target.value); }} className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm">
              <option value="">All</option>
              {STATUS_FILTERS.map((s) => <option key={s} value={s}>{s[0] + s.slice(1).toLowerCase()}</option>)}
            </select>
          </div>
          {[['From', from, setFrom], ['To', to, setTo]].map(([label, val, set]) => (
            <div key={label} className="md:col-span-2">
              <Label className="mb-1.5 block text-xs font-semibold text-slate-600">{label}</Label>
              <div className="relative">
                <Calendar className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                <Input type="date" value={val} onChange={(e) => { setPage(1); set(e.target.value); }} className="h-10 rounded-xl border-slate-200 pl-9" />
              </div>
            </div>
          ))}
          <div className="md:col-span-2">
            <Button type="button" variant="outline" onClick={() => { setStatus(''); setSearchInput(''); setFrom(''); setTo(''); setPage(1); }} className="h-10 w-full rounded-xl border-slate-200 text-xs font-semibold text-slate-600">Clear</Button>
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {error ? (
          <div className="flex flex-col items-center p-10 text-center">
            <AlertTriangle className="size-10 text-rose-500" />
            <p className="mt-3 text-sm font-semibold text-slate-800">{error}</p>
            <Button type="button" onClick={fetchList} className="mt-4 rounded-xl bg-[#16A34A] px-4 text-sm font-semibold text-white">Retry</Button>
          </div>
        ) : loading && rows.length === 0 ? (
          <div className="flex items-center justify-center p-14 text-sm text-slate-500"><RefreshCw className="mr-2 size-4 animate-spin text-[#16A34A]" />Loading requests...</div>
        ) : rows.length === 0 ? (
          <div className="p-14 text-center text-sm text-slate-500">No account deletion requests match your filters.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1200px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-emerald-50/60 text-xs font-bold uppercase tracking-wider text-slate-600">
                  {['Customer', 'Customer ID', 'Email', 'Mobile', 'Requested', 'Last Updated', 'Reason', 'Subs', 'Pending Work', 'Status', 'Actions'].map((h) => (
                    <th key={h} className={`px-4 py-3.5 ${h === 'Actions' ? 'text-right' : ''}`}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-emerald-50/30">
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-slate-900">{r.customerName}</div>
                      {r.companyName ? <div className="text-xs text-slate-500">{r.companyName}</div> : null}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs">{r.customerId ? `QB-CUST-${String(r.customerId).padStart(4, '0')}` : '—'}</td>
                    <td className="px-4 py-3.5 text-slate-700">{r.registeredEmail || '—'}</td>
                    <td className="px-4 py-3.5 text-slate-700">{r.mobileNumber || '—'}</td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">{fmt(r.requestedAt)}</td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">{fmt(r.updatedAt)}</td>
                    <td className="max-w-[220px] px-4 py-3.5"><p className="line-clamp-2 text-xs text-slate-600" title={r.reason || ''}>{r.reason || '—'}</p></td>
                    <td className="px-4 py-3.5 text-center">{r.subscriptionCount}</td>
                    <td className="px-4 py-3.5 text-center">{r.pendingWorkCount}</td>
                    <td className="px-4 py-3.5">
                      <StatusPill status={r.status} />
                      {r.status === 'FAILED' && r.failureReason ? <p className="mt-1 max-w-[200px] text-[11px] text-rose-700">{r.failureReason}</p> : null}
                      {r.currentStage && (r.status === 'PROCESSING') ? <p className="mt-1 text-[11px] text-slate-500">Stage: {r.currentStage}</p> : null}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button type="button" variant="outline" onClick={() => openDetail(r)} className="h-8 rounded-lg border-slate-200 px-2.5 text-xs font-semibold"><Eye className="mr-1 size-3.5" />View</Button>
                        {isSuperAdmin && r.status === 'PENDING' ? (
                          <>
                            <Button type="button" variant="outline" onClick={() => openApprove(r)} className="h-8 rounded-lg border-rose-200 bg-rose-50 px-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-100">Approve &amp; Permanently Delete</Button>
                            <Button type="button" variant="outline" onClick={() => { setRejectReason(''); setRejectTarget(r); }} className="h-8 rounded-lg border-slate-200 px-2.5 text-xs font-semibold">Reject</Button>
                          </>
                        ) : null}
                        {isSuperAdmin && r.status === 'FAILED' ? (
                          <Button type="button" variant="outline" disabled={busy} onClick={() => doRetry(r)} className="h-8 rounded-lg border-emerald-200 bg-emerald-50 px-2.5 text-xs font-semibold text-[#15803D]"><RotateCcw className="mr-1 size-3.5" />Retry</Button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {total > 0 ? (
          <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50/50 px-4 py-3">
            <p className="text-xs text-slate-600">Page <b>{page}</b> of <b>{totalPages}</b> ({total} requests)</p>
            <div className="flex gap-2">
              <Button type="button" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="h-8 rounded-lg text-xs">Previous</Button>
              <Button type="button" variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="h-8 rounded-lg text-xs">Next</Button>
            </div>
          </div>
        ) : null}
      </div>

      {/* Details */}
      <Dialog open={Boolean(detail)} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent className="max-h-[88vh] max-w-3xl overflow-y-auto rounded-2xl bg-white p-6">
          <DialogTitle className="text-base font-bold text-slate-900">Deletion request #{detail?.id} <StatusPill status={detail?.status} /></DialogTitle>
          <DialogDescription className="text-sm text-slate-500">{detail?.customerName} · requested {fmt(detail?.requestedAt)}</DialogDescription>
          {detailLoading ? <p className="py-6 text-center text-sm text-slate-500">Loading…</p> : (
            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
              <Section title="Request">
                <p className="text-xs text-slate-700">Reason: {detail?.reason || '—'}</p>
                {detail?.rejectionReason ? <p className="text-xs text-rose-700">Rejected: {detail.rejectionReason}</p> : null}
                {detail?.reviewedByName ? <p className="text-xs text-slate-700">Reviewed by {detail.reviewedByName} · {fmt(detail.reviewedAt)}</p> : null}
                {detail?.failureReason ? <p className="text-xs text-rose-700">Failure: {detail.failureReason}</p> : null}
                <p className="text-xs text-slate-500">Attempts: {detail?.attemptCount ?? 0}</p>
              </Section>
              <Section title="Data deletion impact">
                <MiniList items={Object.entries(detail?.impact || {})} render={([k, v]) => `${k}: ${v}`} />
              </Section>
              <Section title="Deletion progress">
                <MiniList items={detail?.stageLog} render={(s) => `${s.stage}: ${s.ok ? 'done' : `failed – ${s.error}`} (${fmt(s.at)})`} empty="Not started" />
              </Section>
              {detail?.related ? (
                <>
                  <Section title="Customer profile">
                    <p className="text-xs text-slate-700">{detail.related.profile.name} · {detail.related.profile.email || '—'} · {detail.related.profile.phone || '—'}</p>
                  </Section>
                  <Section title="Subscriptions"><MiniList items={detail.related.subscriptions} render={(s) => `${s.plan || 'Plan'} · ${s.status} · ends ${fmt(s.endDate)}`} /></Section>
                  <Section title="Payments & invoices">
                    <p className="text-xs text-slate-700">{detail.related.paymentSummary.count} payments · ₹{detail.related.paymentSummary.totalPaid}</p>
                    <p className="text-xs text-slate-700">{detail.related.invoiceSummary.count} invoices · ₹{detail.related.invoiceSummary.totalInvoiced}</p>
                  </Section>
                  <Section title="Upcoming schedules"><MiniList items={detail.related.upcomingSchedules} render={(s) => `${s.title || 'Schedule'} · ${s.status} · ${fmt(s.startDate)}`} /></Section>
                  <Section title="Open works"><MiniList items={detail.related.openWorks} render={(w) => `${w.title} · ${w.status} · ${fmt(w.scheduledDate)}${w.assignedToId ? ` · emp #${w.assignedToId}` : ''}`} /></Section>
                  <Section title="Open tasks"><MiniList items={detail.related.openTasks} render={(t) => `${t.title} · ${t.status}`} /></Section>
                  <Section title="Visits & follow-ups"><MiniList items={detail.related.visits} render={(v) => `${fmt(v.date)} · ${v.status} · emp #${v.employeeId}`} /></Section>
                  <Section title="Employee assignments"><p className="text-xs text-slate-700">{detail.related.employeeAssignments.length} employee(s) with open work · {detail.related.notificationCount} notifications</p></Section>
                </>
              ) : null}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Approve */}
      <Dialog open={Boolean(approveTarget)} onOpenChange={(o) => !o && !busy && setApproveTarget(null)}>
        <DialogContent className="max-h-[88vh] max-w-lg overflow-y-auto rounded-2xl border border-rose-200 bg-white p-6">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600"><ShieldAlert className="size-5" /></div>
            <div>
              <DialogTitle className="text-base font-bold text-rose-700">Approve permanent deletion?</DialogTitle>
              <DialogDescription className="mt-1 text-sm text-slate-600">
                This <b className="text-rose-700">cannot be undone</b>. Customer <b>{approveTarget?.customerName}</b> and all of its workspace users lose access immediately.
              </DialogDescription>
            </div>
          </div>
          <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
            Affects: {impact.activeSubscriptions ?? 0} active subscription(s), {impact.openWorks ?? 0} open work(s), {impact.openTasks ?? 0} open task(s), {impact.upcomingSchedules ?? 0} upcoming schedule(s), {impact.pendingVisits ?? 0} pending visit(s), {impact.employeeAccounts ?? 0} employee login(s).
          </div>
          {policy ? (
            <div className="mt-3 space-y-2 text-xs">
              {[['Permanently deleted', policy.permanentlyDeleted, 'text-rose-800'], ['Cancelled', policy.cancelled, 'text-amber-800'], ['Anonymized', policy.anonymized, 'text-sky-800'], ['Retained (legal / accounting)', policy.retained, 'text-emerald-800']].map(([t, list, c]) => (
                <div key={t}><p className={`font-bold ${c}`}>{t}</p><ul className="list-disc pl-4 text-slate-600">{list.map((x) => <li key={x}>{x}</li>)}</ul></div>
              ))}
            </div>
          ) : null}
          <div className="mt-4">
            <Label className="mb-1 block text-xs font-semibold text-slate-700">Type <span className="font-mono font-bold text-rose-700">DELETE</span> to confirm</Label>
            <Input value={approveText} onChange={(e) => setApproveText(e.target.value)} placeholder="DELETE" className="h-10 rounded-xl border-rose-200 font-mono" />
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <Button type="button" variant="outline" disabled={busy} onClick={() => setApproveTarget(null)} className="rounded-xl border-slate-200">Cancel</Button>
            <Button type="button" disabled={busy || approveText.trim().toUpperCase() !== 'DELETE'} onClick={doApprove} className="rounded-xl bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50">{busy ? 'Approving…' : 'Approve & delete'}</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Reject */}
      <Dialog open={Boolean(rejectTarget)} onOpenChange={(o) => !o && !busy && setRejectTarget(null)}>
        <DialogContent className="max-w-md rounded-2xl bg-white p-6">
          <DialogTitle className="text-base font-bold text-slate-900">Reject deletion request</DialogTitle>
          <DialogDescription className="text-sm text-slate-500">The customer is notified with this reason. Their account stays active.</DialogDescription>
          <div className="mt-3">
            <Label className="mb-1 block text-xs font-semibold text-slate-700">Rejection reason <span className="text-rose-600">*</span></Label>
            <Input value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} className="h-10 rounded-xl border-slate-200" />
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <Button type="button" variant="outline" disabled={busy} onClick={() => setRejectTarget(null)} className="rounded-xl border-slate-200">Cancel</Button>
            <Button type="button" disabled={busy || rejectReason.trim().length < 3} onClick={doReject} className="rounded-xl bg-slate-900 text-white disabled:opacity-50">{busy ? 'Rejecting…' : 'Reject request'}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
