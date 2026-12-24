'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from '@/hooks/use-toast';
import {
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  billingError,
  downloadGstInvoicePdf,
  loadGstInvoiceRequests,
  updateGstInvoiceRequestStatus,
} from '@/modules/customer/billing-api';

const REQUEST_STATUS_FILTERS = [
  'ALL',
  'REQUESTED',
  'UNDER_REVIEW',
  'APPROVED',
  'REJECTED',
  'INVOICE_ISSUED',
];

function statusBadge(status) {
  const s = String(status || 'REQUESTED').toUpperCase();
  const styles = {
    REQUESTED: 'bg-amber-50 text-amber-800 border-amber-200',
    UNDER_REVIEW: 'bg-blue-50 text-blue-800 border-blue-200',
    APPROVED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    REJECTED: 'bg-rose-50 text-rose-800 border-rose-200',
    INVOICE_ISSUED: 'bg-teal-50 text-teal-900 border-teal-200',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
        styles[s] || 'bg-slate-100 text-slate-700 border-slate-200'
      }`}
    >
      {s.replace(/_/g, ' ')}
    </span>
  );
}

export function GstRequestsSection({ onOpenGenerateDrawer }) {
  const [rows, setRows] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [statusFilter, setStatusFilter] = React.useState('ALL');
  const [search, setSearch] = React.useState('');
  const [busyId, setBusyId] = React.useState(null);

  const fetchRequests = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await loadGstInvoiceRequests({
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        search: search.trim() || undefined,
      });
      setRows(res.rows || []);
    } catch (err) {
      toast.error(billingError(err));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  React.useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  const handleStatusChange = async (req, nextStatus) => {
    let rejectionReason;
    if (nextStatus === 'REJECTED') {
      rejectionReason = window.prompt('Enter rejection reason for this GST invoice request:');
      if (!rejectionReason || !rejectionReason.trim()) return;
    }
    setBusyId(req.id);
    try {
      await updateGstInvoiceRequestStatus(req.id, {
        status: nextStatus,
        rejectionReason,
      });
      toast.success(`Request ${req.requestNo} updated to ${nextStatus}`);
      fetchRequests();
    } catch (err) {
      toast.error(billingError(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-[#E2E8E5] bg-white p-3">
        <div className="flex flex-wrap gap-1.5">
          {REQUEST_STATUS_FILTERS.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                statusFilter === st
                  ? 'bg-[#163A2E] text-white'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              {st === 'ALL' ? 'All Requests' : st.replace(/_/g, ' ')}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customer, request #, GSTIN…"
              className="h-9 pl-8 text-xs w-60"
            />
          </div>
          <Button type="button" variant="outline" size="sm" onClick={fetchRequests}>
            <RefreshCw className="size-3.5" />
          </Button>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-2xl border border-[#E2E8E5] bg-white shadow-xs">
        {loading ? (
          <div className="flex items-center justify-center py-14 text-slate-500">
            <Loader2 className="mr-2 size-5 animate-spin text-emerald-700" />
            <span className="text-xs font-medium">Loading GST invoice requests…</span>
          </div>
        ) : rows.length === 0 ? (
          <div className="py-14 text-center text-xs text-slate-500">
            No GST invoice requests found.
          </div>
        ) : (
          <table className="min-w-[980px] w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-4 py-3">Request #</th>
                <th className="px-4 py-3">Customer / Company</th>
                <th className="px-4 py-3">Proposal / Work Ref</th>
                <th className="px-4 py-3">Customer GSTIN</th>
                <th className="px-4 py-3">Requested Date</th>
                <th className="px-4 py-3">Request Status</th>
                <th className="px-4 py-3">Invoice Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((req) => (
                <tr key={req.id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-3 font-bold text-[#163A2E]">{req.requestNo}</td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">
                      {req.customer?.companyName || req.billingName || req.customer?.name}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      #{req.customerId} • {req.customer?.name}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    <div>{req.proposalRef || '—'}</div>
                    {req.workRef ? (
                      <div className="text-[11px] text-slate-500">{req.workRef}</div>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-700">
                    {req.customerGstin || req.customer?.gstin || 'Unregistered'}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {req.requestedAt
                      ? new Date(req.requestedAt).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })
                      : '—'}
                  </td>
                  <td className="px-4 py-3">{statusBadge(req.status)}</td>
                  <td className="px-4 py-3">
                    {req.invoice ? (
                      <div>
                        <span className="font-semibold text-emerald-800">{req.invoice.invoiceNo}</span>
                        <div className="text-[10px] text-slate-500">{req.invoice.status}</div>
                      </div>
                    ) : (
                      <span className="text-slate-400">Not Generated</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      {req.status === 'REQUESTED' && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busyId === req.id}
                          onClick={() => handleStatusChange(req, 'APPROVED')}
                          className="h-7 px-2 text-[11px] text-emerald-700 border-emerald-200"
                        >
                          <CheckCircle2 className="mr-1 size-3" />
                          Approve
                        </Button>
                      )}
                      {req.status !== 'REJECTED' && req.status !== 'INVOICE_ISSUED' && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busyId === req.id}
                          onClick={() => handleStatusChange(req, 'REJECTED')}
                          className="h-7 px-2 text-[11px] text-rose-700 border-rose-200"
                        >
                          <XCircle className="mr-1 size-3" />
                          Reject
                        </Button>
                      )}
                      {req.status !== 'REJECTED' && !req.invoice?.isImmutable && (
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => onOpenGenerateDrawer(req)}
                          className="h-7 px-2.5 text-[11px] bg-[#163A2E] text-white hover:bg-[#1f4f3f]"
                        >
                          <ShieldCheck className="mr-1 size-3" />
                          {req.invoice ? 'Issue GST' : 'Generate GST'}
                        </Button>
                      )}
                      {req.invoice?.isImmutable && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => downloadGstInvoicePdf(req.invoice.id, req.invoice.invoiceNo)}
                          className="h-7 px-2.5 text-[11px]"
                        >
                          <Download className="mr-1 size-3" />
                          PDF
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
