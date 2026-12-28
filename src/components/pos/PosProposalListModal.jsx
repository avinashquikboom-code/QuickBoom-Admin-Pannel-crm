'use client';

import * as React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Edit3,
  Eye,
  FileText,
  Loader2,
  MessageCircle,
  MoreVertical,
  Printer,
  Receipt,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { crmError } from '@/modules/crm/crm-api';
import {
  deletePosProposal,
  downloadPosProposalPdf,
  duplicatePosProposal,
  fetchPosProposalPdfBlob,
  listPosProposals,
  sendPosProposal,
} from '@/modules/pos/pos-api';

const formatInr = (val) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(val || 0));

const formatDate = (val) => {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const STATUS_BADGE = {
  DRAFT: 'bg-slate-100 text-slate-700 border-slate-200',
  SENT: 'bg-sky-50 text-sky-700 border-sky-200',
  PENDING: 'bg-amber-50 text-amber-800 border-amber-200',
  ACCEPTED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  CONVERTED: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
  EXPIRED: 'bg-slate-100 text-slate-500 border-slate-200',
};

const EDITABLE_STATUSES = new Set(['DRAFT', 'SENT', 'PENDING']);
// Mirrors the server rule in generateInvoiceFromProposal.
const INVOICEABLE_STATUSES = new Set(['DRAFT', 'SENT', 'PENDING', 'ACCEPTED']);

export function PosProposalListModal({
  open,
  onClose,
  refreshKey = 0,
  telecallers = [],
  defaultBranch = '',
  onEditProposal,
  onGenerateInvoice,
}) {
  const [rows, setRows] = React.useState([]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');
  const [search, setSearch] = React.useState('');
  const [fromDate, setFromDate] = React.useState('');
  const [toDate, setToDate] = React.useState('');
  const [branch, setBranch] = React.useState('ALL');
  const [status, setStatus] = React.useState('ALL');
  const [createdById, setCreatedById] = React.useState('ALL');
  const [telecallerId, setTelecallerId] = React.useState('ALL');
  const [page, setPage] = React.useState(1);
  const [limit, setLimit] = React.useState(20);
  const [total, setTotal] = React.useState(0);
  const [totalPages, setTotalPages] = React.useState(1);
  const [busyId, setBusyId] = React.useState(null);
  const [moreMenuId, setMoreMenuId] = React.useState(null);
  const [viewProposal, setViewProposal] = React.useState(null);

  const loadProposals = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await listPosProposals({
        page,
        limit,
        search: search.trim() || undefined,
        status: status !== 'ALL' ? status : undefined,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        branchName: branch !== 'ALL' ? branch : undefined,
        createdById: createdById !== 'ALL' ? Number(createdById) : undefined,
        assignedEmployeeId: telecallerId !== 'ALL' ? Number(telecallerId) : undefined,
      });
      const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      setRows(list);
      const tot = Number(res?.total ?? list.length);
      setTotal(tot);
      setTotalPages(Math.max(1, Number(res?.totalPages ?? Math.ceil(tot / limit))));
    } catch (err) {
      setRows([]);
      setError(crmError(err) || 'Failed to load proposals.');
    } finally {
      setLoading(false);
    }
  }, [page, limit, search, status, fromDate, toDate, branch, createdById, telecallerId]);

  React.useEffect(() => {
    if (open) {
      loadProposals();
    }
  }, [open, refreshKey, loadProposals]);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (viewProposal) {
          setViewProposal(null);
        } else {
          onClose?.();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, viewProposal, onClose]);

  const branchOptions = React.useMemo(() => {
    const set = new Set();
    if (defaultBranch) set.add(defaultBranch);
    for (const r of rows) {
      if (r.branchName) set.add(r.branchName);
    }
    return Array.from(set);
  }, [rows, defaultBranch]);

  const createdByOptions = React.useMemo(() => {
    const map = new Map();
    for (const r of rows) {
      if (r.createdBy?.id) {
        const label =
          r.createdByName ||
          [r.createdBy.firstName, r.createdBy.lastName].filter(Boolean).join(' ') ||
          r.createdBy.email ||
          `User #${r.createdBy.id}`;
        map.set(String(r.createdBy.id), label);
      }
    }
    return Array.from(map.entries());
  }, [rows]);

  const resetFilters = () => {
    setSearch('');
    setFromDate('');
    setToDate('');
    setBranch('ALL');
    setStatus('ALL');
    setCreatedById('ALL');
    setTelecallerId('ALL');
    setPage(1);
  };

  const handlePrint = async (row) => {
    setBusyId(row.id);
    try {
      const blob = await fetchPosProposalPdfBlob(row.id);
      const url = window.URL.createObjectURL(blob);
      const win = window.open(url, '_blank', 'noopener');
      if (win) {
        win.addEventListener('load', () => {
          try {
            win.print();
          } catch {}
        });
      } else {
        toast.info('Popup blocked. Downloading PDF instead.');
        await downloadPosProposalPdf(row.id, `${row.proposalNumber || 'Proposal'}.pdf`);
      }
      setTimeout(() => window.URL.revokeObjectURL(url), 15000);
    } catch (err) {
      toast.error(crmError(err) || 'Failed to print proposal PDF.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDownload = async (row) => {
    setBusyId(row.id);
    try {
      await downloadPosProposalPdf(row.id, `${row.proposalNumber || `Proposal-${row.id}`}.pdf`);
    } catch (err) {
      toast.error(crmError(err) || 'Failed to download proposal PDF.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSendWhatsapp = async (row) => {
    setMoreMenuId(null);
    if (!row.customerPhone) {
      toast.error('Customer mobile number is missing for WhatsApp delivery.');
      return;
    }
    setBusyId(row.id);
    try {
      await sendPosProposal(row.id, { channels: ['WHATSAPP'] });
      toast.success(`Proposal ${row.proposalNumber} sent via WhatsApp.`);
      loadProposals();
    } catch (err) {
      toast.error(crmError(err) || 'Failed to send proposal via WhatsApp.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDuplicate = async (row) => {
    setMoreMenuId(null);
    setBusyId(row.id);
    try {
      await duplicatePosProposal(row.id);
      toast.success(`Duplicated ${row.proposalNumber}`);
      loadProposals();
    } catch (err) {
      toast.error(crmError(err) || 'Failed to duplicate proposal.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (row) => {
    setMoreMenuId(null);
    if (!window.confirm(`Delete proposal ${row.proposalNumber}?`)) return;
    setBusyId(row.id);
    try {
      await deletePosProposal(row.id);
      toast.success(`Deleted ${row.proposalNumber}`);
      loadProposals();
    } catch (err) {
      toast.error(crmError(err) || 'Failed to delete proposal.');
    } finally {
      setBusyId(null);
    }
  };

  if (!open) return null;

  const startIdx = total === 0 ? 0 : (page - 1) * limit + 1;
  const endIdx = Math.min(total, page * limit);

  const pageNumbers = [];
  const maxBtns = 5;
  let pStart = Math.max(1, page - Math.floor(maxBtns / 2));
  let pEnd = Math.min(totalPages, pStart + maxBtns - 1);
  if (pEnd - pStart + 1 < maxBtns) {
    pStart = Math.max(1, pEnd - maxBtns + 1);
  }
  for (let p = pStart; p <= pEnd; p++) pageNumbers.push(p);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4">
      <div
        onClick={onClose}
        className="fixed inset-0 bg-slate-900/55 backdrop-blur-[1px]"
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Proposal List"
        className="relative z-10 flex h-[86vh] w-[95vw] max-w-[1440px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl md:h-[82vh] md:w-[92vw]"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-xl bg-emerald-50 text-[#16A34A]">
              <FileText className="size-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">Proposal List</h2>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-[#163A2E] border border-emerald-200">
                  {total}
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                All POS proposals across customers
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadProposals}
              disabled={loading}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Proposal List"
              className="inline-flex size-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="shrink-0 border-b border-slate-200 bg-slate-50/70 px-5 py-3">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-8">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search proposal no., customer, mobile, telecaller..."
                className="h-8 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-2.5 text-xs outline-none focus:border-emerald-400"
              />
            </div>

            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(1);
              }}
              aria-label="Date From"
              title="Date From"
              className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 outline-none focus:border-emerald-400"
            />

            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
              aria-label="Date To"
              title="Date To"
              className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 outline-none focus:border-emerald-400"
            />

            <select
              value={branch}
              onChange={(e) => {
                setBranch(e.target.value);
                setPage(1);
              }}
              aria-label="Branch"
              className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 outline-none focus:border-emerald-400"
            >
              <option value="ALL">All Branches</option>
              {branchOptions.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>

            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              aria-label="Status"
              className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 outline-none focus:border-emerald-400"
            >
              <option value="ALL">All Statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="SENT">Sent</option>
              <option value="PENDING">Pending</option>
              <option value="ACCEPTED">Accepted</option>
              <option value="CONVERTED">Converted</option>
              <option value="REJECTED">Rejected</option>
              <option value="EXPIRED">Expired</option>
            </select>

            <select
              value={createdById}
              onChange={(e) => {
                setCreatedById(e.target.value);
                setPage(1);
              }}
              aria-label="Created By"
              className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 outline-none focus:border-emerald-400"
            >
              <option value="ALL">Created By: All</option>
              {createdByOptions.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>

            <div className="flex gap-1.5">
              <select
                value={telecallerId}
                onChange={(e) => {
                  setTelecallerId(e.target.value);
                  setPage(1);
                }}
                aria-label="Telecaller / Salesman"
                className="h-8 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 outline-none focus:border-emerald-400"
              >
                <option value="ALL">Telecaller: All</option>
                {telecallers.map((t) => (
                  <option key={t.id} value={String(t.id)}>
                    {t.fullName}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={resetFilters}
                title="Reset Filters"
                className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                <RotateCcw className="size-3.5" />
                <span className="hidden xl:inline">Reset</span>
              </button>
            </div>
          </div>
        </div>

        {/* Table Container */}
        <div className="min-h-0 flex-1 overflow-auto">
          {error ? (
            <div className="m-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-rose-700">
              {error}
            </div>
          ) : loading && rows.length === 0 ? (
            <div className="flex h-full items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="size-4 animate-spin text-emerald-600" />
              <span>Loading proposals...</span>
            </div>
          ) : rows.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 p-8 text-center">
              <FileText className="size-8 text-slate-300" />
              <p className="text-sm font-semibold text-slate-700">No proposals found</p>
              <p className="text-xs text-slate-500">Try adjusting your search or filter criteria.</p>
            </div>
          ) : (
            <table className="w-full min-w-[1060px] text-left text-xs">
              <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-3 py-2.5 w-14">Sr. No.</th>
                  <th className="px-3 py-2.5">Proposal No.</th>
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Customer</th>
                  <th className="px-3 py-2.5">Mobile No.</th>
                  <th className="px-3 py-2.5 text-right">Amount</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Telecaller / Salesman</th>
                  <th className="px-3 py-2.5">Created By</th>
                  <th className="px-3 py-2.5 max-w-[160px]">Note</th>
                  <th className="px-3 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row, idx) => {
                  const srNo = (page - 1) * limit + idx + 1;
                  const statusUpper = String(row.status || 'DRAFT').toUpperCase();
                  const canEdit = EDITABLE_STATUSES.has(statusUpper);
                  const badgeCls =
                    STATUS_BADGE[statusUpper] ||
                    'bg-slate-100 text-slate-700 border-slate-200';
                  const isBusy = busyId === row.id;

                  return (
                    <tr key={row.id} className="hover:bg-emerald-50/30">
                      <td className="px-3 py-2.5 font-mono text-slate-500">{srNo}</td>
                      <td className="px-3 py-2.5 font-bold text-[#163A2E]">
                        {row.proposalNumber}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-slate-600">
                        {formatDate(row.posDate || row.createdAt)}
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-slate-900">
                        {row.customerName || row.linkedCustomer?.name || '—'}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-slate-600">
                        {row.customerPhone || row.linkedCustomer?.phone || '—'}
                      </td>
                      <td className="px-3 py-2.5 text-right font-bold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatInr(row.netTotal ?? row.totalAmount ?? 0)}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${badgeCls}`}
                        >
                          {statusUpper.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">
                        {row.telecallerName || '—'}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">
                        {row.createdByName || '—'}
                      </td>
                      <td
                        className="px-3 py-2.5 max-w-[160px] truncate text-slate-500"
                        title={row.notes || ''}
                      >
                        {row.notes || '—'}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <div className="relative inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setViewProposal(row)}
                            title="View proposal"
                            className="inline-flex size-7 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-emerald-50 hover:text-[#163A2E]"
                          >
                            <Eye className="size-3.5" />
                          </button>
                          {canEdit && onEditProposal && (
                            <button
                              type="button"
                              onClick={() => {
                                onEditProposal(row);
                                onClose?.();
                              }}
                              title="Edit proposal"
                              className="inline-flex size-7 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-emerald-50 hover:text-[#163A2E]"
                            >
                              <Edit3 className="size-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handlePrint(row)}
                            title="Print proposal"
                            className="inline-flex size-7 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-emerald-50 hover:text-[#163A2E] disabled:opacity-50"
                          >
                            <Printer className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDownload(row)}
                            title="Download PDF"
                            className="inline-flex size-7 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-emerald-50 hover:text-[#163A2E] disabled:opacity-50"
                          >
                            <Download className="size-3.5" />
                          </button>
                          {onGenerateInvoice && (
                            <button
                              type="button"
                              disabled={
                                busyId !== null ||
                                (!row.invoiceId && !INVOICEABLE_STATUSES.has(String(row.status).toUpperCase()))
                              }
                              onClick={async () => {
                                setBusyId(row.id);
                                try {
                                  if (await onGenerateInvoice(row)) onClose?.();
                                } finally {
                                  setBusyId(null);
                                }
                              }}
                              title={
                                row.invoiceId
                                  ? `Open invoice ${row.invoiceNo || ''}`
                                  : INVOICEABLE_STATUSES.has(String(row.status).toUpperCase())
                                    ? 'Generate Invoice'
                                    : `Not available for ${row.status} proposals`
                              }
                              className="inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-emerald-200 bg-emerald-50 px-2 text-[11px] font-semibold text-[#163A2E] hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {busyId === row.id ? (
                                <Loader2 className="size-3 animate-spin" />
                              ) : (
                                <Receipt className="size-3" />
                              )}
                              <span>
                                {busyId === row.id
                                  ? 'Processing...'
                                  : row.invoiceId
                                    ? 'View Invoice'
                                    : 'Generate Invoice'}
                              </span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setMoreMenuId((prev) => (prev === row.id ? null : row.id))
                            }
                            title="More actions"
                            className="inline-flex size-7 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-100"
                          >
                            <MoreVertical className="size-3.5" />
                          </button>

                          {moreMenuId === row.id && (
                            <div className="absolute right-0 top-8 z-30 w-44 rounded-xl border border-slate-200 bg-white py-1 text-left shadow-xl">
                              <button
                                type="button"
                                onClick={() => handleSendWhatsapp(row)}
                                className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-slate-700 hover:bg-emerald-50"
                              >
                                <MessageCircle className="size-3.5 text-emerald-600" />
                                <span>Share via WhatsApp</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDuplicate(row)}
                                className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                              >
                                <Copy className="size-3.5 text-slate-500" />
                                <span>Duplicate Proposal</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(row)}
                                className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-rose-600 hover:bg-rose-50"
                              >
                                <Trash2 className="size-3.5" />
                                <span>Delete Proposal</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination Footer */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-5 py-2.5 text-xs">
          <div className="flex items-center gap-2 text-slate-600">
            <span>Rows per page:</span>
            <select
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setPage(1);
              }}
              aria-label="Page size"
              className="h-7 rounded-md border border-slate-200 bg-white px-2 text-xs font-semibold"
            >
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
            <span className="ml-2 text-slate-500">
              Showing {startIdx}–{endIdx} of {total}
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-45"
            >
              <ChevronLeft className="size-3.5" />
              <span>Previous</span>
            </button>
            {pageNumbers.map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => setPage(num)}
                className={`inline-flex h-7 min-w-7 items-center justify-center rounded-md border px-2 font-bold ${
                  num === page
                    ? 'border-[#16A34A] bg-[#16A34A] text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                {num}
              </button>
            ))}
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-45"
            >
              <span>Next</span>
              <ChevronRight className="size-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Inline View Proposal Details Modal */}
      {viewProposal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div
            onClick={() => setViewProposal(null)}
            className="fixed inset-0 bg-slate-900/50"
          />
          <div className="relative z-10 w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {viewProposal.proposalNumber}
                </h3>
                <p className="text-xs text-slate-500">
                  {viewProposal.customerName} • {formatDate(viewProposal.posDate || viewProposal.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewProposal(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="mt-3 max-h-[55vh] space-y-3 overflow-y-auto text-xs">
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 sm:grid-cols-3">
                <div>
                  <span className="block text-[10px] text-slate-500">Mobile</span>
                  <span className="font-semibold text-slate-900">
                    {viewProposal.customerPhone || '—'}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-500">Telecaller</span>
                  <span className="font-semibold text-slate-900">
                    {viewProposal.telecallerName || '—'}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-500">Net Total</span>
                  <span className="font-bold text-[#163A2E]">
                    {formatInr(viewProposal.netTotal)}
                  </span>
                </div>
              </div>
              <div className="overflow-hidden rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[10px] font-bold uppercase text-slate-500">
                    <tr>
                      <th className="px-3 py-2">Item / Plan</th>
                      <th className="px-3 py-2">Cycle</th>
                      <th className="px-3 py-2 text-center">Qty</th>
                      <th className="px-3 py-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(viewProposal.items || []).map((it) => (
                      <tr key={it.id}>
                        <td className="px-3 py-2 font-medium text-slate-900">{it.planName}</td>
                        <td className="px-3 py-2 text-slate-600">{it.planType}</td>
                        <td className="px-3 py-2 text-center">{it.quantity}</td>
                        <td className="px-3 py-2 text-right font-semibold">
                          {formatInr(it.lineTotal)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => handleDownload(viewProposal)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#16A34A] px-3 text-xs font-semibold text-white hover:bg-[#15803D]"
              >
                <Download className="size-3.5" />
                <span>Download PDF</span>
              </button>
              <button
                type="button"
                onClick={() => setViewProposal(null)}
                className="inline-flex h-8 items-center rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
