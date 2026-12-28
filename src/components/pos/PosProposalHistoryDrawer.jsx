'use client';

import * as React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileText,
  Loader2,
  MessageCircle,
  Printer,
  RefreshCw,
  Search,
  Wallet,
  X,
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { crmError } from '@/modules/crm/crm-api';
import {
  downloadPosProposalPdf,
  downloadSalesInvoicePdf,
  fetchPosProposalPdfBlob,
  listPosProposals,
  sendPosProposal,
} from '@/modules/pos/pos-api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const formatInr = (val) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(val || 0));

const formatDate = (val) => {
  if (!val) return '—';
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-IN');
};

export function PosProposalHistoryDrawer({
  open,
  onClose,
  refreshKey = 0,
  initialExpandedId = null,
}) {
  const [rows, setRows] = React.useState([]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');
  const [search, setSearch] = React.useState('');
  const [status, setStatus] = React.useState('ALL');
  const [paymentStatus, setPaymentStatus] = React.useState('ALL');
  const [fromDate, setFromDate] = React.useState('');
  const [toDate, setToDate] = React.useState('');
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [total, setTotal] = React.useState(0);
  const [expandedId, setExpandedId] = React.useState(null);
  const [paymentModalRow, setPaymentModalRow] = React.useState(null);
  const [busyId, setBusyId] = React.useState(null);

  const loadProposals = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await listPosProposals({
        page,
        limit: 15,
        search: search.trim() || undefined,
        status: status !== 'ALL' ? status : undefined,
        paymentStatus: paymentStatus !== 'ALL' ? paymentStatus : undefined,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      });
      const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      setRows(list);
      setTotal(Number(res?.total ?? list.length));
      setTotalPages(Math.max(1, Number(res?.totalPages ?? 1)));
    } catch (err) {
      setRows([]);
      setError(crmError(err) || 'Failed to load proposal history.');
    } finally {
      setLoading(false);
    }
  }, [page, search, status, paymentStatus, fromDate, toDate]);

  React.useEffect(() => {
    if (open) {
      loadProposals();
      if (initialExpandedId) {
        setExpandedId(initialExpandedId);
      }
    }
  }, [open, refreshKey, initialExpandedId, loadProposals]);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handlePrint = async (row) => {
    setBusyId(`print-${row.id}`);
    try {
      const blob = await fetchPosProposalPdfBlob(row.id);
      const url = window.URL.createObjectURL(blob);
      const win = window.open(url, '_blank', 'noopener,noreferrer');
      if (win) {
        win.addEventListener('load', () => {
          try {
            win.focus();
            win.print();
          } catch (_) {}
        });
      } else {
        await downloadPosProposalPdf(row.id, `${row.proposalNumber}.pdf`);
      }
      setTimeout(() => window.URL.revokeObjectURL(url), 60000);
    } catch (err) {
      toast.error(crmError(err) || 'Unable to print proposal PDF.');
    } finally {
      setBusyId(null);
    }
  };

  const handleResendWhatsapp = async (row) => {
    setBusyId(`wa-${row.id}`);
    try {
      await sendPosProposal(row.id, { channels: ['WHATSAPP'] });
      toast.success(`Proposal ${row.proposalNumber} resent via WhatsApp.`);
      loadProposals();
    } catch (err) {
      toast.error(crmError(err) || 'Failed to resend proposal via WhatsApp.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-[1px]">
      <div className="fixed inset-0" onClick={onClose} />
      <aside className="relative z-10 flex h-full w-full flex-col bg-white shadow-2xl sm:max-w-3xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-[#163A2E] px-5 py-4 text-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileText className="size-5 shrink-0 text-emerald-300" />
            <div className="min-w-0">
              <h2 className="text-base font-bold leading-tight">Proposal History</h2>
              <p className="text-xs text-emerald-200">
                {total} total POS {total === 1 ? 'proposal' : 'proposals'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadProposals}
              className="rounded-lg bg-white/10 p-1.5 text-emerald-100 hover:bg-white/20"
              title="Refresh"
            >
              <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-white/10 p-1.5 text-emerald-100 hover:bg-white/20"
              aria-label="Close Proposal History"
            >
              <X className="size-5" />
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="border-b border-slate-200 bg-slate-50/80 p-3.5 space-y-2.5">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
            <div className="relative sm:col-span-5">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search proposal #, customer, mobile..."
                className="h-8 bg-white pl-8 text-xs"
              />
            </div>
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs sm:col-span-3"
            >
              <option value="ALL">All Proposal Status</option>
              <option value="DRAFT">Draft</option>
              <option value="SENT">Sent</option>
              <option value="ACCEPTED">Accepted</option>
              <option value="REJECTED">Rejected</option>
              <option value="EXPIRED">Expired</option>
            </select>
            <select
              value={paymentStatus}
              onChange={(e) => {
                setPaymentStatus(e.target.value);
                setPage(1);
              }}
              className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs sm:col-span-4"
            >
              <option value="ALL">All Payment Status</option>
              <option value="PAID">Paid</option>
              <option value="PARTIALLY_PAID">Partially Paid</option>
              <option value="UNPAID">Unpaid</option>
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-500">Date:</span>
            <Input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(1);
              }}
              className="h-7 w-36 bg-white text-xs"
            />
            <span className="text-slate-400">to</span>
            <Input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
              className="h-7 w-36 bg-white text-xs"
            />
            {(search || status !== 'ALL' || paymentStatus !== 'ALL' || fromDate || toDate) && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setStatus('ALL');
                  setPaymentStatus('ALL');
                  setFromDate('');
                  setToDate('');
                  setPage(1);
                }}
                className="text-xs font-semibold text-rose-600 hover:underline"
              >
                Reset filters
              </button>
            )}
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-500">
              <Loader2 className="size-4 animate-spin text-[#107569]" />
              Loading proposals...
            </div>
          ) : error ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
              {error}
            </div>
          ) : rows.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-10 text-center text-xs text-slate-500">
              No proposals found for the selected filters.
            </div>
          ) : (
            rows.map((row) => {
              const isExpanded = expandedId === row.id;
              return (
                <div
                  key={row.id}
                  className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#163A2E]">
                          {row.proposalNumber}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                          {row.status || 'SENT'}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            row.paymentStatus === 'PAID'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : row.paymentStatus === 'PARTIALLY_PAID'
                                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {row.paymentStatus || 'UNPAID'}
                        </span>
                      </div>
                      <div className="mt-1 text-xs font-semibold text-slate-900">
                        {row.customerName}{' '}
                        {row.customerPhone && (
                          <span className="font-normal text-slate-500">
                            · {row.customerPhone}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Date: {formatDate(row.posDate || row.createdAt)} · Telecaller:{' '}
                        <span className="font-semibold text-[#107569]">
                          {row.telecallerName || '—'}
                        </span>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-sm font-extrabold text-slate-900">
                        {formatInr(row.netTotal)}
                      </div>
                      <div className="text-[10.5px] text-slate-500">
                        GST: {formatInr(row.gstAmount || 0)}
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setExpandedId(isExpanded ? null : row.id)}
                      className="h-7 gap-1 px-2 text-[11px]"
                    >
                      <Eye className="size-3" />
                      {isExpanded ? 'Hide' : 'View Proposal'}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        downloadPosProposalPdf(row.id, `${row.proposalNumber}.pdf`).catch(
                          (err) => toast.error(crmError(err) || 'Download failed.'),
                        )
                      }
                      className="h-7 gap-1 px-2 text-[11px]"
                    >
                      <Download className="size-3" />
                      PDF
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busyId === `print-${row.id}`}
                      onClick={() => handlePrint(row)}
                      className="h-7 gap-1 px-2 text-[11px]"
                    >
                      <Printer className="size-3" />
                      Print
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busyId === `wa-${row.id}`}
                      onClick={() => handleResendWhatsapp(row)}
                      className="h-7 gap-1 px-2 text-[11px] text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                    >
                      <MessageCircle className="size-3" />
                      Resend WhatsApp
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setPaymentModalRow(row)}
                      className="h-7 gap-1 px-2 text-[11px]"
                    >
                      <Wallet className="size-3" />
                      Payment Details
                    </Button>
                  </div>

                  {isExpanded && (
                    <div className="rounded-lg bg-slate-50 p-2.5 text-[11px] space-y-1.5">
                      <div className="font-bold text-slate-700">Proposal Items</div>
                      {(row.items || []).map((it, idx) => (
                        <div key={it.id || idx} className="flex items-center justify-between gap-2">
                          <span className="truncate text-slate-700">
                            {it.planName} ({it.planType}) × {it.quantity}
                          </span>
                          <span className="font-semibold text-slate-900">
                            {formatInr(it.lineTotal)}
                          </span>
                        </div>
                      ))}
                      {row.notes && (
                        <div className="pt-1 text-slate-500">Notes: {row.notes}</div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3 text-xs">
          <span className="text-slate-500">
            Page {page} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="h-7 px-2 text-xs"
            >
              <ChevronLeft className="size-3.5" />
              Prev
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="h-7 px-2 text-xs"
            >
              Next
              <ChevronRight className="size-3.5" />
            </Button>
          </div>
        </div>

        {/* Payment Details Modal */}
        {paymentModalRow && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
            <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h3 className="text-sm font-bold text-slate-900">
                  Payment Details — {paymentModalRow.proposalNumber}
                </h3>
                <button
                  type="button"
                  onClick={() => setPaymentModalRow(null)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-100"
                >
                  <X className="size-4" />
                </button>
              </div>
              <div className="space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-500">Invoice Number</span>
                  <span className="font-semibold text-slate-900">
                    {paymentModalRow.invoiceNo || 'Not yet converted'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Payment Status</span>
                  <span className="font-bold text-[#107569]">
                    {paymentModalRow.paymentStatus || 'UNPAID'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Proposal Total</span>
                  <span className="font-semibold">{formatInr(paymentModalRow.netTotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Amount Paid</span>
                  <span className="font-semibold text-emerald-700">
                    {formatInr(paymentModalRow.paidAmount || 0)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Balance Due</span>
                  <span className="font-semibold text-amber-700">
                    {formatInr(paymentModalRow.balanceAmount ?? paymentModalRow.netTotal)}
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                {paymentModalRow.invoiceId && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() =>
                      downloadSalesInvoicePdf(
                        paymentModalRow.invoiceId,
                        `${paymentModalRow.invoiceNo}.pdf`,
                      ).catch((err) => toast.error(crmError(err) || 'Failed to download invoice.'))
                    }
                    className="h-8 bg-[#107569] text-xs text-white hover:bg-[#0D5F55]"
                  >
                    <Download className="mr-1.5 size-3.5" />
                    Download Invoice PDF
                  </Button>
                )}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setPaymentModalRow(null)}
                  className="h-8 text-xs"
                >
                  Close
                </Button>
              </div>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
