'use client';

import * as React from 'react';
import {
  Building2,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Globe,
  Hash,
  ImageOff,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Sparkles,
  Star,
  UserCheck,
  X,
  ZoomIn,
} from 'lucide-react';
import { FontAwesomeIcon } from '@/components/icons/FontAwesomeIcon';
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
import { faGlobe as faSolidGlobe } from '@fortawesome/free-solid-svg-icons';
import { FormDrawer } from '@/components/common/drawers/FormDrawer';
import { Button } from '@/components/common/Button';
import { toast } from '@/hooks/use-toast';
import {
  captureError,
  extractCaptureImages,
  loadCaptureDetail,
} from '@/modules/data-capture/capture-api';

const SOCIAL_META = {
  website: { label: 'Website', icon: faSolidGlobe, color: '#163A2E', bg: '#ECFDF5' },
  instagram: { label: 'Instagram', icon: faInstagram, color: '#E1306C', bg: '#FDF2F8' },
  facebook: { label: 'Facebook', icon: faFacebook, color: '#1877F2', bg: '#EFF6FF' },
  youtube: { label: 'YouTube', icon: faYoutube, color: '#FF0000', bg: '#FEF2F2' },
  linkedin: { label: 'LinkedIn', icon: faLinkedin, color: '#0A66C2', bg: '#F0F9FF' },
  twitter: { label: 'X / Twitter', icon: faXTwitter, color: '#111111', bg: '#F8FAFC' },
  x: { label: 'X / Twitter', icon: faXTwitter, color: '#111111', bg: '#F8FAFC' },
  pinterest: { label: 'Pinterest', icon: faPinterest, color: '#E60023', bg: '#FEF2F2' },
  whatsapp: { label: 'WhatsApp', icon: faWhatsapp, color: '#25D366', bg: '#F0FDF4' },
  tiktok: { label: 'TikTok', icon: faTiktok, color: '#000000', bg: '#F8FAFC' },
};

function readableCategory(value) {
  const raw = Array.isArray(value)
    ? value.find((item) => typeof item === 'string' && item.trim())
    : value;
  if (typeof raw !== 'string' || !raw.trim()) return '';
  return raw
    .replace(/_/g, ' ')
    .split(/\s+/)
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ''))
    .join(' ');
}

function formatDate(value) {
  if (!value) return '';
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function normalizeSocialUrl(key, raw) {
  if (!raw) return '';
  const trimmed = String(raw).trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (key === 'whatsapp' && /^\+?\d[\d\s-]{6,}$/.test(trimmed)) {
    return `https://wa.me/${trimmed.replace(/\D/g, '')}`;
  }
  if (/^[\w.-]+\.[a-z]{2,}/i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return '';
}

function CaptureImage({ src, alt, className, onClick, fallback }) {
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return fallback || null;
  }

  return (
    <img
      src={src}
      alt={alt || ''}
      loading="lazy"
      onError={() => setFailed(true)}
      onClick={onClick}
      className={className}
    />
  );
}

export function DataCaptureDetailDrawer({
  record,
  open,
  onOpenChange,
  allowed,
  eligible,
  onConvertToLead,
  onImportAgain,
  onValidate,
}) {
  const [detail, setDetail] = React.useState(record || null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');
  const [copiedId, setCopiedId] = React.useState(false);
  const [lightboxIndex, setLightboxIndex] = React.useState(null);

  React.useEffect(() => {
    if (!open || !record?.id) {
      setDetail(record || null);
      setError('');
      setLightboxIndex(null);
      return;
    }

    let active = true;
    setDetail(record);
    setLoading(true);
    setError('');

    loadCaptureDetail(record.id)
      .then((fetched) => {
        if (!active) return;
        if (fetched && typeof fetched === 'object') {
          setDetail(fetched);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(captureError(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open, record]);

  const data = detail || record;
  if (!data) return null;

  const rawData =
    data.rawData && typeof data.rawData === 'object' ? data.rawData : {};
  const { logoUrl, photos } = extractCaptureImages(data);
  const primaryPhoto = photos[0]?.url || '';
  const galleryPhotos = photos.slice(1);

  const category = readableCategory(
    data.category ||
      rawData.primaryTypeDisplayName ||
      rawData.primaryType ||
      rawData.businessTypes,
  );

  const description =
    (typeof data.description === 'string' && data.description.trim()) ||
    (typeof rawData.description === 'string' && rawData.description.trim()) ||
    (typeof rawData.editorialSummary === 'string' &&
      rawData.editorialSummary.trim()) ||
    (typeof rawData.editorialSummary?.text === 'string' &&
      rawData.editorialSummary.text.trim()) ||
    '';

  const alternatePhone =
    (typeof data.alternatePhone === 'string' && data.alternatePhone.trim()) ||
    (typeof rawData.alternatePhone === 'string' &&
      rawData.alternatePhone.trim()) ||
    (typeof rawData.internationalPhoneNumber === 'string' &&
      rawData.internationalPhoneNumber.trim() !== data.phone
      ? rawData.internationalPhoneNumber.trim()
      : '') ||
    '';

  const city = data.city || rawData.city || '';
  const state = data.state || rawData.state || '';
  const country = data.country || rawData.country || '';
  const postalCode = data.postalCode || rawData.postalCode || rawData.pincode || '';

  const lat = Number(data.latitude);
  const lng = Number(data.longitude);
  const hasCoords =
    data.latitude != null &&
    data.longitude != null &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180;

  const mapsUrl =
    (typeof data.googleMapsUrl === 'string' &&
    /^https?:\/\//i.test(data.googleMapsUrl)
      ? data.googleMapsUrl
      : '') ||
    (hasCoords
      ? `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`
      : data.address && data.address !== 'N/A'
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
          data.address,
        )}`
      : '');

  const rawSocial =
    data.socialMedia &&
    typeof data.socialMedia === 'object' &&
    !Array.isArray(data.socialMedia)
      ? data.socialMedia
      : {};

  const socialEntries = [];
  const seenKeys = new Set();
  const addSocial = (rawKey, rawVal) => {
    const key = String(rawKey || '').trim().toLowerCase();
    const canonicalKey = key === 'twitter_x' ? 'twitter' : key === 'whatsappurl' ? 'whatsapp' : key;
    if (!canonicalKey || seenKeys.has(canonicalKey)) return;
    const href = normalizeSocialUrl(canonicalKey, rawVal);
    if (!href) return;
    seenKeys.add(canonicalKey);
    const meta = SOCIAL_META[canonicalKey] || {
      label: canonicalKey.charAt(0).toUpperCase() + canonicalKey.slice(1),
      icon: faSolidGlobe,
      color: '#173D30',
      bg: '#F8FAFC',
    };
    socialEntries.push({ key: canonicalKey, href, ...meta });
  };

  if (data.website) addSocial('website', data.website);
  Object.entries(rawSocial).forEach(([k, v]) => addSocial(k, v));

  const attributions = Array.isArray(rawData.attributions)
    ? rawData.attributions
        .map((a) => (typeof a === 'string' ? a : a?.provider || a?.providerUri))
        .filter(Boolean)
    : [];

  const capturedAtFormatted = formatDate(data.capturedAt || data.createdAt);

  const copyPlaceId = () => {
    if (!data.googlePlaceId) return;
    navigator.clipboard.writeText(data.googlePlaceId);
    setCopiedId(true);
    toast.success('Place ID copied');
    setTimeout(() => setCopiedId(false), 2000);
  };

  return (
    <>
      <FormDrawer
        open={open}
        onOpenChange={onOpenChange}
        title={data.businessName || 'Business Details'}
        description={
          category
            ? `${category} · ${data.source || data.provider || 'GOOGLE_PLACES'}`
            : data.source || data.provider || 'Captured Business Record'
        }
        showFooter={false}
        className="w-full sm:max-w-2xl"
      >
        <div className="space-y-5 text-sm">
          {loading && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-[#EAF7EF]/60 px-3 py-2 text-xs font-medium text-[#173D30]">
              <Loader2 className="size-3.5 animate-spin" />
              <span>Loading complete captured record…</span>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              Showing cached summary ({error})
            </div>
          )}

          {/* Header Summary + Logo */}
          <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-emerald-100 bg-[#F5FAF7] p-4">
            <div className="flex min-w-0 items-center gap-3.5">
              {logoUrl ? (
                <CaptureImage
                  src={logoUrl}
                  alt={`${data.businessName} logo`}
                  onClick={() => {}}
                  className="size-14 shrink-0 rounded-xl border border-emerald-200 bg-white object-contain p-1 shadow-2xs"
                  fallback={
                    <span className="inline-flex size-14 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-white text-[#173D30]">
                      <Building2 className="size-6" />
                    </span>
                  }
                />
              ) : (
                <span className="inline-flex size-14 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-white text-[#173D30] shadow-2xs">
                  <Building2 className="size-6" />
                </span>
              )}
              <div className="min-w-0">
                <h3 className="text-base font-bold text-[#172B24] break-words">
                  {data.businessName || 'Unnamed Business'}
                </h3>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                  {category && (
                    <span className="rounded-md border border-emerald-200 bg-white px-2 py-0.5 font-medium text-[#173D30]">
                      {category}
                    </span>
                  )}
                  <span className="rounded-full border border-emerald-200 bg-[#EAF7EF] px-2.5 py-0.5 text-[11px] font-semibold text-[#173D30]">
                    {data.source || data.provider || 'GOOGLE_PLACES'}
                  </span>
                  {data.rating != null && (
                    <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                      <Star className="size-3.5 fill-amber-400 text-amber-500" />
                      {Number(data.rating).toFixed(1)}
                      {data.reviewCount != null ? ` (${data.reviewCount})` : ''}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {allowed && (
              <div className="flex flex-wrap items-center gap-2">
                {data.status !== 'VALIDATED' && eligible?.(data) && onValidate && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => onValidate(data)}
                    className="h-8 rounded-xl border-emerald-200 bg-white text-xs font-semibold text-[#173D30] hover:bg-emerald-50"
                  >
                    <Check className="mr-1 size-3.5 text-[#20C466]" />
                    Validate
                  </Button>
                )}
                {data.status === 'LEAD_DELETED' && onImportAgain && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => onImportAgain(data)}
                    className="h-8 rounded-xl bg-[#20C466] hover:bg-[#1BB35B] text-white text-xs font-semibold"
                  >
                    <Sparkles className="mr-1 size-3.5" />
                    Import Again
                  </Button>
                )}
                {eligible?.(data) && onConvertToLead && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => onConvertToLead(data)}
                    className="h-8 rounded-xl bg-[#20C466] hover:bg-[#1BB35B] text-white text-xs font-semibold"
                  >
                    <Sparkles className="mr-1 size-3.5" />
                    Convert to Lead
                  </Button>
                )}
              </div>
            )}
          </div>

          {/* Business Images Section */}
          <section className="space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Business Images
            </h4>
            {primaryPhoto ? (
              <div className="space-y-2.5">
                <div className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
                  <CaptureImage
                    src={primaryPhoto}
                    alt={`${data.businessName} primary image`}
                    onClick={() => setLightboxIndex(0)}
                    className="h-52 w-full cursor-pointer object-cover transition-transform duration-300 group-hover:scale-[1.02] sm:h-64"
                    fallback={
                      <div className="flex h-44 w-full flex-col items-center justify-center gap-2 bg-slate-50 text-slate-400">
                        <ImageOff className="size-7" />
                        <span className="text-xs">Image unavailable or expired</span>
                      </div>
                    }
                  />
                  <button
                    type="button"
                    onClick={() => setLightboxIndex(0)}
                    className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-lg bg-black/65 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-xs hover:bg-black/80"
                  >
                    <ZoomIn className="size-3.5" />
                    Preview ({photos.length})
                  </button>
                </div>

                {galleryPhotos.length > 0 && (
                  <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
                    {galleryPhotos.map((photo, idx) => (
                      <button
                        key={photo.url}
                        type="button"
                        onClick={() => setLightboxIndex(idx + 1)}
                        className="group relative aspect-square overflow-hidden rounded-xl border border-slate-200 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#20C466]"
                      >
                        <CaptureImage
                          src={photo.url}
                          alt={`${data.businessName} photo ${idx + 2}`}
                          className="size-full object-cover transition-transform group-hover:scale-105"
                          fallback={
                            <div className="flex size-full items-center justify-center text-slate-300">
                              <ImageOff className="size-4" />
                            </div>
                          }
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 py-8 text-slate-400">
                <ImageOff className="size-7" />
                <p className="text-xs font-medium text-slate-500">
                  No business images captured for this record
                </p>
              </div>
            )}

            {attributions.length > 0 && (
              <p className="text-[11px] text-slate-400">
                Source attribution: {attributions.join(', ')}
              </p>
            )}
          </section>

          {/* Basic Information */}
          <section className="space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Basic Information
            </h4>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {description && (
                <div className="rounded-xl border border-slate-200 bg-white p-3 sm:col-span-2">
                  <p className="text-[11px] font-semibold text-slate-500">
                    Description
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-700">
                    {description}
                  </p>
                </div>
              )}
              <InfoCard
                icon={<Hash className="size-3.5" />}
                label="Record ID"
                value={`#${data.id}`}
              />
              {data.googlePlaceId && (
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                    <Hash className="size-3.5" />
                    Place ID
                  </p>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <span className="truncate font-mono text-xs text-slate-800">
                      {data.googlePlaceId}
                    </span>
                    <button
                      type="button"
                      onClick={copyPlaceId}
                      className="shrink-0 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-[#173D30]"
                      title="Copy Place ID"
                    >
                      {copiedId ? (
                        <Check className="size-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="size-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              )}
              {capturedAtFormatted && (
                <InfoCard
                  icon={<Calendar className="size-3.5" />}
                  label="Capture Date"
                  value={capturedAtFormatted}
                />
              )}
              {typeof rawData.contactPerson === 'string' && rawData.contactPerson.trim() && (
                <InfoCard
                  icon={<UserCheck className="size-3.5" />}
                  label="Contact Person"
                  value={rawData.contactPerson.trim()}
                />
              )}
              {data.businessStatus && (
                <InfoCard
                  icon={<Building2 className="size-3.5" />}
                  label="Business Status"
                  value={data.businessStatus}
                />
              )}
            </div>
          </section>

          {/* Contact Information */}
          {(data.phone || alternatePhone || data.email || data.website) && (
            <section className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Contact Information
              </h4>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {data.phone && (
                  <div className="rounded-xl border border-slate-200 bg-white p-3">
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                      <Phone className="size-3.5" />
                      Phone Number
                    </p>
                    <a
                      href={`tel:${data.phone}`}
                      className="mt-1 block font-mono text-xs font-semibold text-[#173D30] hover:underline"
                    >
                      {data.phone}
                    </a>
                  </div>
                )}
                {alternatePhone && (
                  <div className="rounded-xl border border-slate-200 bg-white p-3">
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                      <Phone className="size-3.5" />
                      Alternate Phone
                    </p>
                    <a
                      href={`tel:${alternatePhone}`}
                      className="mt-1 block font-mono text-xs font-semibold text-[#173D30] hover:underline"
                    >
                      {alternatePhone}
                    </a>
                  </div>
                )}
                {data.email && (
                  <div className="rounded-xl border border-slate-200 bg-white p-3">
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                      <Mail className="size-3.5" />
                      Email Address
                    </p>
                    <a
                      href={`mailto:${data.email}`}
                      className="mt-1 block truncate text-xs font-semibold text-[#173D30] hover:underline"
                    >
                      {data.email}
                    </a>
                  </div>
                )}
                {data.website && (
                  <div className="rounded-xl border border-slate-200 bg-white p-3">
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                      <Globe className="size-3.5" />
                      Website
                    </p>
                    <a
                      href={normalizeSocialUrl('website', data.website) || data.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1 inline-flex max-w-full items-center gap-1 truncate text-xs font-semibold text-[#173D30] hover:underline"
                    >
                      <span className="truncate">{data.website}</span>
                      <ExternalLink className="size-3 shrink-0" />
                    </a>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Location */}
          {(data.address || city || state || country || postalCode || hasCoords || mapsUrl) && (
            <section className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Location
              </h4>
              <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5">
                {data.address && data.address !== 'N/A' && (
                  <div>
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                      <MapPin className="size-3.5" />
                      Complete Address
                    </p>
                    <p className="mt-1 text-xs font-medium text-slate-800">
                      {data.address}
                    </p>
                  </div>
                )}

                {(city || state || country || postalCode) && (
                  <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-2.5 text-xs sm:grid-cols-4">
                    {city && (
                      <div>
                        <span className="block text-[10px] font-semibold text-slate-400">City</span>
                        <span className="font-medium text-slate-800">{city}</span>
                      </div>
                    )}
                    {state && (
                      <div>
                        <span className="block text-[10px] font-semibold text-slate-400">State</span>
                        <span className="font-medium text-slate-800">{state}</span>
                      </div>
                    )}
                    {country && (
                      <div>
                        <span className="block text-[10px] font-semibold text-slate-400">Country</span>
                        <span className="font-medium text-slate-800">{country}</span>
                      </div>
                    )}
                    {postalCode && (
                      <div>
                        <span className="block text-[10px] font-semibold text-slate-400">Postal Code</span>
                        <span className="font-mono font-medium text-slate-800">{postalCode}</span>
                      </div>
                    )}
                  </div>
                )}

                {(hasCoords || mapsUrl) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs">
                    {hasCoords && (
                      <span className="font-mono text-[11px] text-slate-500">
                        Lat: {lat.toFixed(6)}, Lng: {lng.toFixed(6)}
                      </span>
                    )}
                    {mapsUrl && (
                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#173D30] hover:text-emerald-700 hover:underline"
                      >
                        Open in Google Maps
                        <ExternalLink className="size-3" />
                      </a>
                    )}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Website & Social Media */}
          {socialEntries.length > 0 && (
            <section className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Website & Social Media
              </h4>
              <div className="grid gap-2 sm:grid-cols-2">
                {socialEntries.map((item) => (
                  <a
                    key={item.key}
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 transition hover:border-emerald-300 hover:bg-emerald-50/30"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-slate-200/70"
                        style={{ color: item.color, backgroundColor: item.bg }}
                      >
                        <FontAwesomeIcon icon={item.icon} className="size-3.5" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-800">
                          {item.label}
                        </p>
                        <p className="truncate text-[11px] text-slate-500">
                          {item.href}
                        </p>
                      </div>
                    </div>
                    <ExternalLink className="size-3.5 shrink-0 text-slate-400" />
                  </a>
                ))}
              </div>
            </section>
          )}

          {data.status === 'LEAD_DELETED' && (
            <div className="flex items-center gap-2 rounded-xl border border-orange-200 bg-orange-50/70 p-3 text-xs text-orange-900">
              <span>
                <strong>CRM Lead #{data.importedLeadId} was deleted</strong>
                {data.leadDeletedAt && <> on {new Date(data.leadDeletedAt).toLocaleString()}</>}
                . The captured data is preserved; use Import Again to create a new lead.
              </span>
            </div>
          )}

          {data.importedLeadId && data.status !== 'LEAD_DELETED' && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-900">
              <UserCheck className="size-4 shrink-0 text-[#20C466]" />
              <span>
                <strong>Imported as CRM Lead #{data.importedLeadId}</strong>
                {data.linkedCustomerId && (
                  <> · <strong>Customer #{data.linkedCustomerId}</strong></>
                )}
              </span>
            </div>
          )}

          {data.notes && (
            <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs">
              <p className="font-semibold text-slate-700">Notes</p>
              <p className="mt-1 whitespace-pre-wrap text-slate-600">{data.notes}</p>
            </div>
          )}
        </div>
      </FormDrawer>

      {/* Lightbox Modal */}
      {lightboxIndex !== null && photos[lightboxIndex] && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 p-4 backdrop-blur-xs"
          onClick={() => setLightboxIndex(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxIndex(null)}
            aria-label="Close image preview"
            className="absolute right-4 top-4 rounded-full bg-white/15 p-2 text-white hover:bg-white/25"
          >
            <X className="size-5" />
          </button>

          {photos.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLightboxIndex((prev) => (prev - 1 + photos.length) % photos.length);
              }}
              aria-label="Previous image"
              className="absolute left-3 rounded-full bg-white/15 p-2 text-white hover:bg-white/25 sm:left-6"
            >
              <ChevronLeft className="size-6" />
            </button>
          )}

          <div
            className="max-h-[85vh] max-w-4xl overflow-hidden rounded-2xl bg-black/40"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={photos[lightboxIndex].url}
              alt={`${data.businessName} preview ${lightboxIndex + 1}`}
              className="max-h-[82vh] max-w-full object-contain"
            />
            <div className="bg-black/60 px-4 py-2 text-center text-xs text-white/80">
              {lightboxIndex + 1} / {photos.length}
            </div>
          </div>

          {photos.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLightboxIndex((prev) => (prev + 1) % photos.length);
              }}
              aria-label="Next image"
              className="absolute right-3 rounded-full bg-white/15 p-2 text-white hover:bg-white/25 sm:right-6"
            >
              <ChevronRight className="size-6" />
            </button>
          )}
        </div>
      )}
    </>
  );
}

function InfoCard({ icon, label, value }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3">
      <p className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
        {icon}
        {label}
      </p>
      <p className="mt-1 text-xs font-medium text-slate-800 break-words">
        {value}
      </p>
    </div>
  );
}
