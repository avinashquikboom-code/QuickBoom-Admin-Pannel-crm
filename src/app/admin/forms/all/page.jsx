'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Archive,
  CheckCircle2,
  ClipboardList,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  FileEdit,
  Globe,
  Inbox,
  LayoutGrid,
  Link2,
  List,
  Loader2,
  QrCode,
  Search,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import FormsSectionHeader from '@/components/dynamic-forms/FormsSectionHeader';
import {
  downloadQrAsPng,
  generateQrPngDataUrl,
  getPublicFormUrl,
} from '@/modules/dynamic-forms/qr-share-utils';
import { toast } from '@/hooks/use-toast';
import {
  archiveDynamicForm,
  closeDynamicForm,
  deleteDynamicForm,
  duplicateDynamicForm,
  dynamicFormsError,
  listDynamicForms,
  publishDynamicForm,
} from '@/modules/dynamic-forms/dynamic-forms-api';

const STATUS_PILLS = [
  { value: '', label: 'All Forms' },
  { value: 'PUBLISHED', label: 'Published' },
  { value: 'DRAFT', label: 'Drafts' },
  { value: 'CLOSED', label: 'Closed' },
];

export default function AllFormsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [viewMode, setViewMode] = useState('grid');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });
  const [qrModal, setQrModal] = useState(null);

  const openQrModal = async (item) => {
    const url = getPublicFormUrl(item.slug);
    const dataUrl = await generateQrPngDataUrl(url, { size: 800, includeLogo: true });
    setQrModal({ item, url, dataUrl });
  };

  const handleCopyPublicLink = (slug) => {
    const url = getPublicFormUrl(slug);
    navigator.clipboard.writeText(url);
    toast({ title: 'Public form link copied' });
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listDynamicForms({
        search: search.trim() || undefined,
        status: status || undefined,
        page,
        limit: 20,
      });
      setItems(res?.items || []);
      setPagination(res?.pagination || { total: 0, totalPages: 1 });
    } catch (err) {
      toast({
        title: 'Failed to load forms',
        description: dynamicFormsError(err),
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }, [search, status, page]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAction = async (fn, successMsg) => {
    try {
      await fn();
      toast({ title: successMsg });
      load();
    } catch (err) {
      toast({
        title: 'Action failed',
        description: dynamicFormsError(err),
        variant: 'destructive',
      });
    }
  };

  const publishedCount = items.filter((i) => i.status === 'PUBLISHED').length;
  const draftCount = items.filter((i) => i.status === 'DRAFT').length;
  const totalSubmissions = items.reduce(
    (sum, i) => sum + (Number(i.submissionCount) || 0),
    0,
  );

  const renderStatusBadge = (st) => {
    const cls =
      st === 'PUBLISHED'
        ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20'
        : st === 'CLOSED'
          ? 'bg-amber-50 text-amber-700 ring-1 ring-amber-600/20'
          : 'bg-slate-100 text-slate-600 ring-1 ring-slate-500/15';
    return (
      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${cls}`}>
        {st}
      </span>
    );
  };

  return (
    <div className="space-y-5 p-6">
      <FormsSectionHeader
        title="Forms Management"
        subtitle="Create, publish, share via QR, and track submissions across all dynamic forms."
      />

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Total Forms</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <ClipboardList className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {pagination.total || items.length}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Published</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-700">{publishedCount}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Drafts</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
              <FileEdit className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-2xl font-bold text-amber-700">{draftCount}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Total Submissions</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
              <Inbox className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{totalSubmissions}</div>
        </div>
      </div>

      {/* Filter & View Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="relative min-w-[240px] flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by form name, slug, or category..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none transition focus:border-emerald-600 focus:bg-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_PILLS.map((pill) => (
            <button
              key={pill.value || 'all'}
              type="button"
              onClick={() => {
                setStatus(pill.value);
                setPage(1);
              }}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                status === pill.value
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>

        <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 p-1">
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`rounded-lg p-1.5 transition ${
              viewMode === 'grid'
                ? 'bg-white text-emerald-700 shadow-xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
            title="Card Grid View"
          >
            <LayoutGrid className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`rounded-lg p-1.5 transition ${
              viewMode === 'table'
                ? 'bg-white text-emerald-700 shadow-xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
            title="Table View"
          >
            <List className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-20 text-slate-500 shadow-xs">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-600" />
          Loading forms...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center">
          <ClipboardList className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 text-sm font-semibold text-slate-700">No forms found</p>
          <p className="mt-1 text-xs text-slate-400">
            Create a new form from scratch or start with a template.
          </p>
          <div className="mt-4 flex items-center justify-center gap-2">
            <Link
              href="/admin/forms/templates"
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Browse Templates
            </Link>
            <Link
              href="/admin/forms/create"
              className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              Create Form
            </Link>
          </div>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => (
            <div
              key={item.id}
              className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-emerald-300 hover:shadow-md"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-bold text-slate-900">
                      {item.name}
                    </h3>
                    <p className="mt-0.5 truncate font-mono text-[11px] text-slate-400">
                      /{item.slug}
                    </p>
                  </div>
                  {renderStatusBadge(item.status)}
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  {item.category && (
                    <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                      {item.category}
                    </span>
                  )}
                  {item.formType && (
                    <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                      {item.formType}
                    </span>
                  )}
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3">
                  <div>
                    <div className="text-[11px] font-medium text-slate-500">Submissions</div>
                    <Link
                      href={`/admin/forms/submissions?formId=${item.id}`}
                      className="text-base font-bold text-emerald-700 hover:underline"
                    >
                      {item.submissionCount || 0}
                    </Link>
                  </div>
                  <div>
                    <div className="text-[11px] font-medium text-slate-500">Last Updated</div>
                    <div className="text-xs font-semibold text-slate-700">
                      {new Date(item.updatedAt).toLocaleDateString()}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <div className="flex items-center gap-1">
                  <Link
                    href={`/admin/forms/${item.id}/edit`}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </Link>
                  {item.status === 'PUBLISHED' && (
                    <Link
                      href={`/admin/forms/${item.id}/share`}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      Share
                    </Link>
                  )}
                </div>

                <div className="flex items-center gap-0.5">
                  {item.status === 'PUBLISHED' && (
                    <>
                      <Link
                        href={`/forms/${item.slug}`}
                        target="_blank"
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-emerald-700"
                        title="Open Public Form"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleCopyPublicLink(item.slug)}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                        title="Copy Public Link"
                      >
                        <Link2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openQrModal(item)}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                        title="View QR Code"
                      >
                        <QrCode className="h-4 w-4" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      handleAction(
                        () => duplicateDynamicForm(item.id),
                        'Form duplicated as draft',
                      )
                    }
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                    title="Duplicate"
                  >
                    <Copy className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleAction(
                        () =>
                          item.status === 'PUBLISHED'
                            ? closeDynamicForm(item.id)
                            : publishDynamicForm(item.id),
                        item.status === 'PUBLISHED' ? 'Form closed' : 'Form published',
                      )
                    }
                    className="rounded-lg p-1.5 text-emerald-700 hover:bg-emerald-50"
                    title={item.status === 'PUBLISHED' ? 'Close Form' : 'Publish Form'}
                  >
                    <Globe className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleAction(() => archiveDynamicForm(item.id), 'Form archived')
                    }
                    className="rounded-lg p-1.5 text-amber-600 hover:bg-amber-50"
                    title="Archive"
                  >
                    <Archive className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleAction(() => deleteDynamicForm(item.id), 'Form deleted')
                    }
                    className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                    title="Delete"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Form Name</th>
                  <th className="px-4 py-3">Category & Type</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Submissions</th>
                  <th className="px-4 py-3">Public URL</th>
                  <th className="px-4 py-3">Updated</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{item.name}</div>
                      <div className="font-mono text-xs text-slate-400">/{item.slug}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <div className="font-medium text-slate-800">{item.category}</div>
                      <div>{item.formType}</div>
                    </td>
                    <td className="px-4 py-3">{renderStatusBadge(item.status)}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      <Link
                        href={`/admin/forms/submissions?formId=${item.id}`}
                        className="text-emerald-700 hover:underline"
                      >
                        {item.submissionCount || 0}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      {item.status === 'PUBLISHED' ? (
                        <Link
                          href={`/forms/${item.slug}`}
                          target="_blank"
                          className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline"
                        >
                          Open Form
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      ) : (
                        <span className="text-xs text-slate-400">Publish to share</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {new Date(item.updatedAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        {item.status === 'PUBLISHED' && (
                          <>
                            <Link
                              href={`/admin/forms/${item.id}/share`}
                              className="rounded-lg p-1.5 text-emerald-700 hover:bg-emerald-50"
                              title="Share Form"
                            >
                              <Share2 className="h-4 w-4" />
                            </Link>
                            <button
                              type="button"
                              onClick={() => handleCopyPublicLink(item.slug)}
                              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
                              title="Copy Public Link"
                            >
                              <Link2 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openQrModal(item)}
                              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
                              title="View QR Code"
                            >
                              <QrCode className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                downloadQrAsPng(getPublicFormUrl(item.slug), item.slug, true)
                              }
                              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
                              title="Download QR PNG"
                            >
                              <Download className="h-4 w-4" />
                            </button>
                          </>
                        )}
                        <Link
                          href={`/admin/forms/${item.id}/edit`}
                          className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
                          title="Edit"
                        >
                          <Edit3 className="h-4 w-4" />
                        </Link>
                        <button
                          type="button"
                          onClick={() =>
                            handleAction(
                              () => duplicateDynamicForm(item.id),
                              'Form duplicated as draft',
                            )
                          }
                          className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
                          title="Duplicate"
                        >
                          <Copy className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleAction(
                              () =>
                                item.status === 'PUBLISHED'
                                  ? closeDynamicForm(item.id)
                                  : publishDynamicForm(item.id),
                              item.status === 'PUBLISHED'
                                ? 'Form closed'
                                : 'Form published',
                            )
                          }
                          className="rounded-lg p-1.5 text-emerald-700 hover:bg-emerald-50"
                          title={item.status === 'PUBLISHED' ? 'Close Form' : 'Publish Form'}
                        >
                          <Globe className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleAction(
                              () => archiveDynamicForm(item.id),
                              'Form archived',
                            )
                          }
                          className="rounded-lg p-1.5 text-amber-600 hover:bg-amber-50"
                          title="Archive"
                        >
                          <Archive className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleAction(
                              () => deleteDynamicForm(item.id),
                              'Form deleted',
                            )
                          }
                          className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                          title="Delete"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-end gap-2 text-xs">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 disabled:opacity-50"
          >
            Previous
          </button>
          <span className="text-slate-600">
            Page {page} of {pagination.totalPages}
          </span>
          <button
            type="button"
            disabled={page >= pagination.totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 disabled:opacity-50"
          >
            Next
          </button>
        </div>
      )}

      {qrModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="truncate text-sm font-bold text-slate-900">{qrModal.item.name}</h3>
              <button
                type="button"
                onClick={() => setQrModal(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src={qrModal.dataUrl}
              alt="Form QR"
              className="mx-auto h-56 w-56 rounded-xl border border-slate-200 p-2"
            />
            <p className="mt-2 truncate font-mono text-[11px] text-slate-500">{qrModal.url}</p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => downloadQrAsPng(qrModal.url, qrModal.item.slug, true)}
                className="flex-1 rounded-xl bg-emerald-600 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                Download PNG
              </button>
              <Link
                href={`/admin/forms/${qrModal.item.id}/share`}
                className="flex-1 rounded-xl border border-slate-300 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Full Share Page
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
