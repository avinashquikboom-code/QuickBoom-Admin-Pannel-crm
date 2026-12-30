'use client';

import * as React from 'react';
import { GooglePlacesPanel } from '@/modules/data-capture/GooglePlacesPanel';
import { Input } from '@/components/common/Input';
import { Label } from '@/components/common/Label';
import { Button } from '@/components/common/Button';
import { FontAwesomeIcon } from '@/components/icons/FontAwesomeIcon';
import {
  faGlobe,
  faArrowUpRightFromSquare,
  faCheck,
  faBan,
  faTrashCan,
  faPlus,
  faMagnifyingGlass,
  faBuilding,
} from '@fortawesome/free-solid-svg-icons';
import {
  faInstagram,
  faFacebook,
  faYoutube,
  faPinterest,
  faLinkedin,
  faWhatsapp,
  faXTwitter,
  faTiktok,
} from '@fortawesome/free-brands-svg-icons';
import {
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Database,
  ExternalLink,
  Eye,
  Globe,
  Layers,
  Mail,
  MapPin,
  Phone,
  Sparkles,
  UserCheck,
  UsersRound,
  XCircle,
} from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { AdminBulkSelectionToolbar } from '@/components/admin/bulk-selection';
import { sessionCanAction } from '@/modules/hrm/hrm-api';
import { toast } from '@/hooks/use-toast';
import { CrmScreen } from '@/modules/crm/CrmScreen';
import {
  captureError,
  createCapture,
  createLeadFromCapture,
  reimportLeadFromCapture,
  deleteCaptures,
  extractCaptureImages,
  loadCaptureUsage,
  loadCaptures,
  rejectCapture,
  removeCapture,
  resolveCaptureImageUrl,
  sessionCan,
  updateCapture,
  validateCapture,
} from '@/modules/data-capture/capture-api';
import { DataCaptureDetailDrawer } from '@/modules/data-capture/DataCaptureDetailDrawer';
import { CustomBusinessDrawer } from '@/modules/data-capture/CustomBusinessDrawer';

const STATUS_OPTIONS = [
  { value: 'CAPTURED', label: 'Pending / Captured' },
  { value: 'VALIDATED', label: 'Validated' },
  { value: 'LEAD_CREATED', label: 'Converted to Lead' },
  { value: 'LEAD_DELETED', label: 'Previously Imported – Lead Deleted' },
  { value: 'DUPLICATE', label: 'Duplicate' },
  { value: 'IMPORT_FAILED', label: 'Failed' },
  { value: 'REJECTED', label: 'Rejected' },
];

const SOURCE_OPTIONS = [
  { value: 'GOOGLE_PLACES', label: 'Google Places' },
  { value: 'CSV_IMPORT', label: 'CSV Import' },
  { value: 'MANUAL', label: 'Manual' },
  { value: 'CUSTOM', label: 'Custom' },
];

const blank = {
  businessName: '',
  category: '',
  phone: '',
  email: '',
  website: '',
  address: '',
  source: 'GOOGLE_PLACES',
  notes: '',
};

export default function DataCapturePage() {
  const [canDelete, setCanDelete] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const deleteBusy = React.useRef(false);
  const [confirmation, setConfirmation] = React.useState(null);
  const [deletionResult, setDeletionResult] = React.useState(null);
  const [allowed, setAllowed] = React.useState(false);
  const [usage, setUsage] = React.useState({});
  const [usageError, setUsageError] = React.useState(false);
  const [extractOpen, setExtractOpen] = React.useState(false);
  const [selectedPlaces, setSelectedPlaces] = React.useState(null);
  const [detailRecord, setDetailRecord] = React.useState(null);
  const [refresh, setRefresh] = React.useState(0);
  const [canCreate, setCanCreate] = React.useState(false);
  const [customOpen, setCustomOpen] = React.useState(false);

  React.useEffect(() => {
    setAllowed(sessionCan('DATA_CAPTURE'));
    setCanDelete(sessionCanAction('DATA_CAPTURE', 'DELETE'));
    setCanCreate(sessionCanAction('DATA_CAPTURE', 'CREATE'));
  }, []);

  React.useEffect(() => {
    let active = true;
    loadCaptureUsage()
      .then((result) => {
        if (!active) return;
        setUsage(result || {});
        setUsageError(false);
      })
      .catch((error) => {
        if (!active) return;
        console.warn('[DataCaptureUsage]', {
          status: error?.response?.status ?? 'network-error',
          message: error?.response?.data?.message || error?.message || 'Request failed',
        });
        setUsageError(true);
      });
    return () => {
      active = false;
    };
  }, [refresh]);

  const load = React.useCallback(
    (query) =>
      loadCaptures({
        page: query.page,
        limit: 20,
        search: query.search || undefined,
        status: query.status || undefined,
        source: query.source || undefined,
        category: query.category || undefined,
      }),
    []
  );

  const eligible = (row) =>
    !row.isImported && !row.importedLeadId && !['LEAD_CREATED', 'LEAD_DELETED', 'DUPLICATE', 'REJECTED'].includes(row.status);

  const importAgain = async (row) => {
    const name = row.businessName || `Capture #${row.id}`;
    if (!window.confirm(`The CRM lead created from "${name}" was deleted. Create a NEW CRM lead from this captured record?`)) return;
    try {
      await reimportLeadFromCapture(row.id);
      setDetailRecord(null);
      setRefresh((value) => value + 1);
      toast.success('New CRM lead created from the captured record');
    } catch (error) {
      toast.error(captureError(error));
    }
  };

  const confirmDelete = async () => {
    if (deleteBusy.current || !confirmation) return;
    deleteBusy.current = true;
    setDeleting(true);
    try {
      const payload = confirmation.single
        ? await removeCapture(confirmation.rows[0].id)
        : await deleteCaptures(confirmation.rows.map((row) => row.id));
      const result = payload?.data?.records ? payload.data : payload;
      setDeletionResult(result);
      setConfirmation(null);
      setRefresh((value) => value + 1);
      if (result.deleted > 0) {
        toast.success(result.message || `Deleted ${result.deleted} captured record(s)`);
      } else {
        toast.warning(result.message || 'No captured records were deleted');
      }
    } catch (error) {
      toast.error(captureError(error));
    } finally {
      deleteBusy.current = false;
      setDeleting(false);
    }
  };

  const handleBulkValidate = async (selected) => {
    const unvalidated = selected.filter((r) => r.status !== 'VALIDATED' && eligible(r));
    if (!unvalidated.length) {
      toast.info('No eligible unvalidated records selected.');
      return;
    }
    let count = 0;
    for (const record of unvalidated) {
      try {
        await validateCapture(record.id);
        count += 1;
      } catch {
        // continue
      }
    }
    setRefresh((v) => v + 1);
    toast.success(`Validated ${count} captured record${count === 1 ? '' : 's'}`);
  };

  return (
    <>
      <CrmScreen
        appearance="data-capture"
        collapsibleFilters
        title="Data Capture"
        description="Captured business records for this tenant, with validation and lead conversion."
        refreshToken={refresh}
        enableSelection
        toolbar={({ selected, clearSelection }) => (
          <AdminBulkSelectionToolbar count={selected.length} onClear={clearSelection}>
            {canDelete && (
              <Button
                variant="destructive"
                size="sm"
                disabled={deleting}
                onClick={() => setConfirmation({ rows: selected, single: false })}
                className="h-8 gap-1.5 text-xs font-semibold"
              >
                <FontAwesomeIcon icon={faTrashCan} className="size-3.5" />
                <span>Delete Selected ({selected.length})</span>
              </Button>
            )}
            {allowed && selected.some(eligible) && (
              <Button
                size="sm"
                disabled={deleting}
                onClick={() => {
                  setSelectedPlaces(selected.filter(eligible));
                  setExtractOpen(true);
                }}
                className="h-8 gap-1.5 bg-[#20C466] hover:bg-[#1BB35B] text-white text-xs font-semibold shadow-xs"
              >
                <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="size-3.5" />
                <span>Import Selected ({selected.filter(eligible).length})</span>
              </Button>
            )}
            {allowed && selected.some((r) => r.status === 'LEAD_DELETED') && (
              <Button
                size="sm"
                disabled={deleting}
                onClick={async () => {
                  const targets = selected.filter((r) => r.status === 'LEAD_DELETED');
                  if (!targets.length) return;
                  if (!window.confirm(`Create new CRM leads for ${targets.length} previously deleted-lead record(s)?`)) return;
                  let ok = 0;
                  let fail = 0;
                  for (const r of targets) {
                    try {
                      await reimportLeadFromCapture(r.id);
                      ok += 1;
                    } catch (err) {
                      fail += 1;
                      toast.error(`${r.businessName || `Record #${r.id}`}: ${captureError(err)}`);
                    }
                  }
                  clearSelection();
                  setRefresh((v) => v + 1);
                  if (ok > 0) toast.success(`Re-imported ${ok} record(s) into CRM Leads${fail ? `, ${fail} failed` : ''}.`);
                }}
                className="h-8 gap-1.5 bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold shadow-xs"
              >
                <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="size-3.5" />
                <span>Import Again ({selected.filter((r) => r.status === 'LEAD_DELETED').length})</span>
              </Button>
            )}
            {allowed && selected.some((r) => r.status !== 'VALIDATED' && eligible(r)) && (
              <Button
                variant="outline"
                size="sm"
                disabled={deleting}
                onClick={() => handleBulkValidate(selected)}
                className="h-8 gap-1.5 border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:border-emerald-200 hover:bg-emerald-50"
              >
                <Check className="size-3.5 text-emerald-600" />
                <span>Validate Selected</span>
              </Button>
            )}
            <span className="text-xs text-slate-500 hidden sm:inline">
              Selection applies to the current page.
            </span>
          </AdminBulkSelectionToolbar>
        )}
        canCreate={false}
        load={load}
        blank={blank}
        extraHeaderActions={
          <div className="flex flex-wrap items-center gap-2">
            {canCreate && (
              <Button
                variant="outline"
                onClick={() => setCustomOpen(true)}
                className="h-9 px-3.5 rounded-xl border-slate-200 bg-white text-xs font-semibold text-[#173D30] hover:border-emerald-200 hover:bg-emerald-50 gap-1.5"
              >
                <FontAwesomeIcon icon={faBuilding} className="size-3.5" />
                <span>Add Custom Business</span>
              </Button>
            )}
            {allowed && (
              <Button
                onClick={() => {
                  setSelectedPlaces(null);
                  setExtractOpen(true);
                }}
                className="h-9 px-3.5 rounded-xl bg-[#20C466] hover:bg-[#1BB35B] text-white text-xs font-semibold shadow-xs gap-1.5 transition-colors"
              >
                <Sparkles className="size-3.5" />
                <span>Find Leads from Google</span>
              </Button>
            )}
          </div>
        }
        emptyState={({ onAdd }) => (
          <CaptureEmptyState
            onFindPlaces={() => {
              setSelectedPlaces(null);
              setExtractOpen(true);
            }}
            allowed={allowed}
          />
        )}
        stats={() => [
          {
            label: 'Captured Records',
            value: usageError ? '—' : usage.totalLeadsCaptured ?? 0,
            icon: Database,
            iconTone: 'bg-[#EAF7EF] text-[#173D30]',
          },
          {
            label: 'Validated',
            value: usageError ? '—' : usage.validatedCount ?? 0,
            icon: CheckCircle2,
            iconTone: 'bg-emerald-50 text-emerald-700',
          },
          {
            label: 'Converted to Leads',
            value: usageError ? '—' : usage.convertedCount ?? 0,
            icon: UserCheck,
            iconTone: 'bg-sky-50 text-sky-700',
          },
          {
            label: 'Extractions',
            value: usageError ? '—' : usage.totalExtractions ?? 0,
            icon: Sparkles,
            iconTone: 'bg-violet-50 text-violet-700',
          },
        ]}
        below={usageError ? () => (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            <span>Usage and quota information is currently unavailable.</span>
            <Button variant="outline" size="sm" onClick={() => setRefresh((value) => value + 1)}>
              Retry usage
            </Button>
          </div>
        ) : undefined}
        filters={[
          { key: 'status', label: 'All statuses', options: STATUS_OPTIONS },
          { key: 'source', label: 'All sources', options: SOURCE_OPTIONS },
        ]}
        columns={[
          {
            header: 'Business',
            className: 'min-w-[220px] max-w-[300px]',
            cell: (row) => (
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  onClick={() => setDetailRecord(row)}
                  aria-label={`View details for ${row.businessName || 'business'}`}
                  className="shrink-0 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#20C466]"
                >
                  <BusinessAvatar name={row.businessName} src={businessImage(row)} />
                </button>
                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => setDetailRecord(row)}
                    className="group inline-flex max-w-full items-center gap-1.5 text-left focus:outline-none"
                    title={`View details for ${row.businessName || 'Incomplete record'}`}
                  >
                    <span className="truncate text-sm font-semibold text-[#172B24] transition-colors group-hover:text-[#16A34A] group-hover:underline">
                      {row.businessName || 'Incomplete record'}
                    </span>
                    <Eye className="size-3.5 shrink-0 text-slate-400 transition-colors group-hover:text-[#16A34A]" />
                  </button>
                  <GooglePlaceIdBadge placeId={row.googlePlaceId} />
                </div>
              </div>
            ),
          },
          {
            header: 'Category',
            className: 'min-w-[130px]',
            cell: (row) => {
              const category = readableCategory(row.category || row.rawData?.primaryTypeDisplayName || row.rawData?.primaryType || row.rawData?.businessTypes);
              return category ? (
                <span className="inline-flex max-w-[160px] truncate items-center rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700">
                  {category}
                </span>
              ) : (
                <span className="text-slate-400 font-medium">—</span>
              );
            },
          },
          {
            header: 'Phone',
            className: 'min-w-[130px]',
            cell: (row) =>
              row.phone ? (
                <a
                  href={`tel:${row.phone}`}
                  onClick={(e) => e.stopPropagation()}
                  className="font-mono text-xs text-slate-700 hover:text-[#173D30] hover:underline transition-colors"
                >
                  {row.phone}
                </a>
              ) : (
                <span className="text-slate-400 font-medium">—</span>
              ),
          },
          {
            header: 'Location',
            className: 'min-w-[190px] max-w-[260px]',
            cell: (row) => <LocationCell row={row} />,
          },
          {
            header: 'Website & Socials',
            className: 'min-w-[160px]',
            cell: (row) => <SocialAndWebsiteCell row={row} />,
          },
          {
            header: 'Source',
            className: 'min-w-[130px]',
            cell: (row) => (
              <span className="inline-flex items-center rounded-full border border-emerald-200/80 bg-[#EAF7EF]/70 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-[#173D30]">
                {row.source || row.provider || 'GOOGLE_PLACES'}
              </span>
            ),
          },
          {
            header: 'Import Status',
            className: 'min-w-[120px]',
            cell: (row) => <ImportStatusBadge row={row} />,
          },
        ]}
        renderForm={(form, setForm) => (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Business name">
              <Input
                required
                value={form.businessName || ''}
                onChange={(event) => setForm({ ...form, businessName: event.target.value })}
              />
            </Field>
            <Field label="Category">
              <Input
                value={form.category || ''}
                onChange={(event) => setForm({ ...form, category: event.target.value })}
              />
            </Field>
            <Field label="Phone">
              <Input
                value={form.phone || ''}
                onChange={(event) => setForm({ ...form, phone: event.target.value })}
              />
            </Field>
            <Field label="Email">
              <Input
                value={form.email || ''}
                onChange={(event) => setForm({ ...form, email: event.target.value })}
              />
            </Field>
            <Field label="Website">
              <Input
                value={form.website || ''}
                onChange={(event) => setForm({ ...form, website: event.target.value })}
              />
            </Field>
            <Field label="Address">
              <Input
                value={form.address || ''}
                onChange={(event) => setForm({ ...form, address: event.target.value })}
              />
            </Field>
            <Field label="Source">
              <Input
                value={form.source || ''}
                onChange={(event) => setForm({ ...form, source: event.target.value })}
              />
            </Field>
          </div>
        )}
        onSave={async (form, id) => {
          if (id) await updateCapture(id, form);
          else await createCapture(form);
          setRefresh((value) => value + 1);
          toast.success(id ? 'Record updated' : 'Record created');
        }}
        rowActions={(reload) => [
          {
            label: 'View Details',
            icon: faBuilding,
            onSelect: (row) => setDetailRecord(row),
          },
          ...(allowed
            ? [
                {
                  label: 'Validate',
                  icon: faCheck,
                  onSelect: async (row) => {
                    try {
                      await validateCapture(row.id);
                      reload((value) => value + 1);
                      toast.success('Capture record validated');
                    } catch (error) {
                      toast.error(captureError(error));
                    }
                  },
                },
                {
                  label: 'Convert to Lead',
                  icon: faArrowUpRightFromSquare,
                  disabled: (r) => !eligible(r),
                  onSelect: (row) => {
                    setSelectedPlaces([row]);
                    setExtractOpen(true);
                  },
                },
                {
                  label: 'Import Again',
                  icon: faArrowUpRightFromSquare,
                  hidden: (r) => r.status !== 'LEAD_DELETED',
                  onSelect: importAgain,
                },
                {
                  label: 'Reject',
                  icon: faBan,
                  onSelect: async (row) => {
                    const reason = window.prompt('Rejection reason');
                    if (reason === null) return;
                    try {
                      await rejectCapture(row.id, reason);
                      reload((value) => value + 1);
                      toast.success('Capture record rejected');
                    } catch (error) {
                      toast.error(captureError(error));
                    }
                  },
                },
              ]
            : []),
          ...(canDelete
            ? [
                {
                  label: 'Delete',
                  icon: faTrashCan,
                  variant: 'destructive',
                  confirm: false,
                  disabled: deleting,
                  onSelect: (row) => setConfirmation({ rows: [row], single: true }),
                },
              ]
            : []),
        ]}
      />
      {deletionResult && (
        <div
          role="status"
          className="max-w-none min-w-0 w-full mt-3 rounded-xl border border-slate-200 bg-white p-3 text-sm shadow-xs"
        >
          <p className="font-semibold text-slate-800">
            Selected: {deletionResult.totalSelected} · Deleted: {deletionResult.deleted} · Skipped:{' '}
            {deletionResult.skipped} · Failed: {deletionResult.failed}
          </p>
          {deletionResult.records
            ?.filter((record) => record.status !== 'deleted')
            .map((record) => (
              <p key={record.id} className="text-xs text-amber-700 mt-1">
                Capture #{record.id}: {record.message}
              </p>
            ))}
        </div>
      )}
      <ConfirmDialog
        open={Boolean(confirmation)}
        onOpenChange={(open) => {
          if (!open && !deleteBusy.current) setConfirmation(null);
        }}
        title={
          confirmation?.single
            ? 'Delete captured record?'
            : `Delete ${confirmation?.rows.length || 0} selected captured records?`
        }
        description={`${
          confirmation?.single
            ? confirmation.rows[0].businessName || `Capture #${confirmation.rows[0].id}`
            : `${confirmation?.rows.length || 0} captured records selected`
        }. This removes the record from Data Capture. Any linked CRM Leads will remain untouched.`}
        variant="destructive"
        confirmLabel={deleting ? 'Deleting…' : 'Delete'}
        onConfirm={confirmDelete}
      />
      <GooglePlacesPanel
        open={extractOpen}
        onOpenChange={setExtractOpen}
        initialPlaces={selectedPlaces}
        onImported={() => setRefresh((value) => value + 1)}
      />
      <CustomBusinessDrawer
        open={customOpen}
        onOpenChange={setCustomOpen}
        onCreated={() => setRefresh((value) => value + 1)}
      />
      <DataCaptureDetailDrawer
        record={detailRecord}
        open={Boolean(detailRecord)}
        onOpenChange={(next) => {
          if (!next) setDetailRecord(null);
        }}
        allowed={allowed}
        eligible={eligible}
        onImportAgain={importAgain}
        onConvertToLead={(row) => {
          setDetailRecord(null);
          setSelectedPlaces([row]);
          setExtractOpen(true);
        }}
        onValidate={async (row) => {
          try {
            await validateCapture(row.id);
            setRefresh((value) => value + 1);
            setDetailRecord((prev) => (prev && prev.id === row.id ? { ...prev, status: 'VALIDATED' } : prev));
            toast.success('Capture record validated');
          } catch (error) {
            toast.error(captureError(error));
          }
        }}
      />
    </>
  );
}

function GooglePlaceIdBadge({ placeId }) {
  const [copied, setCopied] = React.useState(false);
  if (!placeId) return null;

  const copy = (e) => {
    e.stopPropagation();
    navigator.clipboard.writeText(placeId);
    setCopied(true);
    toast.success('Place ID copied');
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex items-center gap-1.5 mt-0.5">
      <span className="font-mono text-[11px] text-[#718078]" title={`Place ID: ${placeId}`}>
        {placeId.slice(0, 16)}...
      </span>
      <button
        type="button"
        onClick={copy}
        title="Copy Place ID"
        aria-label="Copy Google Place ID"
        className="text-slate-400 hover:text-[#173D30] transition p-0.5 rounded cursor-pointer"
      >
        {copied ? (
          <Check className="size-3 text-emerald-600" />
        ) : (
          <Copy className="size-3" />
        )}
      </button>
    </div>
  );
}

function LocationCell({ row }) {
  const lat = Number(row?.latitude);
  const lng = Number(row?.longitude);
  const hasCoords = row?.latitude !== null && row?.latitude !== undefined && row?.longitude !== null && row?.longitude !== undefined && Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
  const suppliedUrl = typeof row?.googleMapsUrl === 'string' && /^https:\/\/(?:www\.)?google\.com\/maps\/|https:\/\/maps\.google\.com\//i.test(row.googleMapsUrl) ? row.googleMapsUrl : null;
  const mapsUrl = suppliedUrl || (hasCoords ? `https://www.google.com/maps/search/?api=1&query=${lat},${lng}` : row?.address && row.address !== 'N/A' ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(row.address)}` : null);
  if (!mapsUrl) return <span className="text-slate-300" aria-label="Location unavailable">—</span>;
  return <TooltipProvider delay={150}><Tooltip><TooltipTrigger render={<a href={mapsUrl} target="_blank" rel="noopener noreferrer" aria-label="View on Google Maps" onClick={(event) => event.stopPropagation()} className="inline-flex size-8 items-center justify-center rounded-md text-emerald-700 hover:bg-emerald-50 hover:text-emerald-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600" />}><MapPin className="size-4" /></TooltipTrigger><TooltipContent>View on Google Maps</TooltipContent></Tooltip></TooltipProvider>;
}

function readableCategory(value) {
  const raw = Array.isArray(value) ? value.find((item) => typeof item === 'string' && item.trim()) : value;
  if (typeof raw !== 'string' || !raw.trim()) return '';
  return raw.replace(/_/g, ' ').split(/\s+/).map((part) => part ? part[0].toUpperCase() + part.slice(1) : '').join(' ');
}

function SocialAndWebsiteCell({ row }) {
  const social =
    row?.socialMedia && typeof row.socialMedia === 'object' && !Array.isArray(row.socialMedia)
      ? Object.fromEntries(
          Object.entries(row.socialMedia).map(([k, v]) => [k.trim().toLowerCase(), v])
        )
      : {};

  const platforms = [
    {
      key: 'website',
      label: 'Website',
      icon: faGlobe,
      color: '#163A2E',
      bg: '#ECFDF5',
      val: row?.website || social.website,
    },
    {
      key: 'instagram',
      label: 'Instagram',
      icon: faInstagram,
      color: '#E1306C',
      bg: '#FDF2F8',
      val: social.instagram,
    },
    {
      key: 'facebook',
      label: 'Facebook',
      icon: faFacebook,
      color: '#1877F2',
      bg: '#EFF6FF',
      val: social.facebook,
    },
    {
      key: 'youtube',
      label: 'YouTube',
      icon: faYoutube,
      color: '#FF0000',
      bg: '#FEF2F2',
      val: social.youtube,
    },
    {
      key: 'pinterest',
      label: 'Pinterest',
      icon: faPinterest,
      color: '#E60023',
      bg: '#FEF2F2',
      val: social.pinterest,
    },
    {
      key: 'linkedin',
      label: 'LinkedIn',
      icon: faLinkedin,
      color: '#0A66C2',
      bg: '#F0F9FF',
      val: social.linkedin,
    },
    {
      key: 'whatsapp',
      label: 'WhatsApp',
      icon: faWhatsapp,
      color: '#25D366',
      bg: '#F0FDF4',
      val:
        social.whatsapp ||
        social.whatsappurl ||
        (row?.whatsapp && row.whatsapp !== row.phone
          ? `https://wa.me/${String(row.whatsapp).replace(/\D/g, '')}`
          : null),
    },
    {
      key: 'twitter',
      label: 'Twitter / X',
      icon: faXTwitter,
      color: '#111111',
      bg: '#F8FAFC',
      val: social.twitter || social.x || social.twitter_x,
    },
    {
      key: 'tiktok',
      label: 'TikTok',
      icon: faTiktok,
      color: '#000000',
      bg: '#F8FAFC',
      val: social.tiktok,
    },
  ];

  const links = platforms.flatMap((p) => {
    const raw = p.val;
    if (!raw) return [];
    let href = String(raw).trim();
    if (!/^https?:\/\//i.test(href)) {
      if (p.key === 'whatsapp' && /^\d+$/.test(href.replace(/\D/g, ''))) {
        href = `https://wa.me/${href.replace(/\D/g, '')}`;
      } else if (/^[\w.-]+\.[a-z]{2,}/i.test(href)) {
        href = `https://${href}`;
      } else {
        return [];
      }
    }
    return [{ ...p, href }];
  });

  if (links.length === 0) {
    return <span className="text-slate-300 text-xs">—</span>;
  }

  return (
    <div className="flex items-center gap-1 flex-wrap">
      {links.map((link) => (
        <a
          key={link.key}
          href={link.href}
          target="_blank"
          rel="noopener noreferrer"
          title={`${link.label}: ${link.href}`}
          aria-label={`${link.label}: ${link.href}`}
          onClick={(e) => e.stopPropagation()}
          className="size-6 rounded-md flex items-center justify-center transition-transform hover:scale-110 shadow-2xs border border-slate-200/60"
          style={{ color: link.color, backgroundColor: link.bg }}
        >
          <FontAwesomeIcon icon={link.icon} className="size-3" />
        </a>
      ))}
    </div>
  );
}

function ImportStatusBadge({ row }) {
  if (row.status === 'IMPORT_FAILED') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
        <span className="size-1.5 rounded-full bg-rose-500" />
        Failed
      </span>
    );
  }
  if (row.status === 'DUPLICATE') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
        <span className="size-1.5 rounded-full bg-amber-500" />
        Duplicate
      </span>
    );
  }
  if (row.status === 'LEAD_DELETED') {
    return (
      <span
        title={row.leadDeletedAt ? `CRM lead deleted on ${new Date(row.leadDeletedAt).toLocaleString()}` : 'Previously Imported – Lead Deleted'}
        className="inline-flex items-center gap-1 rounded-full border border-orange-200 bg-orange-50 px-2.5 py-0.5 text-[11px] font-semibold text-orange-800"
      >
        <span className="size-1.5 rounded-full bg-orange-500" />
        Previously Imported – Lead Deleted
      </span>
    );
  }
  if (row.isImported || row.importedLeadId || row.status === 'LEAD_CREATED') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-[#EAF7EF] px-2.5 py-0.5 text-[11px] font-semibold text-[#173D30]">
        <span className="size-1.5 rounded-full bg-[#20C466]" />
        Imported
      </span>
    );
  }
  if (row.status === 'VALIDATED') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
        <span className="size-1.5 rounded-full bg-sky-500" />
        Validated
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
      <span className="size-1.5 rounded-full bg-slate-400" />
      Pending
    </span>
  );
}

function CaptureEmptyState({ onFindPlaces, allowed }) {
  return (
    <div className="rounded-2xl border border-dashed border-[#DCE8E0] bg-white px-5 py-12 text-center shadow-sm sm:py-16">
      <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-[#EAF7EF] text-[#173D30]">
        <Database className="size-8" aria-hidden="true" />
      </div>
      <h2 className="mt-5 text-lg font-bold text-[#172033]">No captured records found.</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
        There are no captured records matching your current filters.
      </p>
      {allowed && (
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button
            onClick={onFindPlaces}
            className="h-10 rounded-xl bg-[#20C466] hover:bg-[#1BB35B] px-4 font-semibold text-white shadow-xs"
          >
            <Sparkles className="mr-2 size-4" />
            Find Leads from Google
          </Button>
        </div>
      )}
    </div>
  );
}

function businessImage(row) {
  const { photos, logoUrl } = extractCaptureImages(row);
  return photos[0]?.url || logoUrl || resolveCaptureImageUrl(row?.imageUrl);
}

function BusinessAvatar({ name, src }) {
  const [failed, setFailed] = React.useState(false);
  const words = String(name || '').trim().split(/\s+/).filter(Boolean);
  const initials =
    words.length === 0
      ? ''
      : words.length === 1
      ? words[0].slice(0, 2).toUpperCase()
      : `${words[0][0]}${words[1][0]}`.toUpperCase();

  if (src && !failed) {
    return (
      <img
        src={src}
        alt=""
        width={40}
        height={40}
        className="size-10 shrink-0 rounded-xl border border-[#E2E8E5] object-cover shadow-2xs"
        onError={() => setFailed(true)}
      />
    );
  }
  return (
    <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-emerald-100 bg-[#EAF7EF] text-xs font-bold text-[#173D30] shadow-2xs">
      {initials || <FontAwesomeIcon icon={faBuilding} className="size-4 text-[#173D30]/70" />}
    </span>
  );
}

function Field({ label, children }) {
  return <Label className="grid gap-1 text-xs">{label}{children}</Label>;
}
