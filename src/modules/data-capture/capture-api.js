import api from '../../../lib/api';
import { pageOf, rowsOf, sessionCan } from '@/modules/customer/billing-api';
import { crmError } from '@/modules/crm/crm-api';

export { crmError as captureError, sessionCan, rowsOf, pageOf };

export async function loadCaptures(params = {}) {
  const payload = await api.get('/data-capture', { params });
  return { rows: rowsOf(payload), pagination: pageOf(payload), total: payload?.total ?? payload?.pagination?.total ?? payload?.data?.pagination?.total };
}

export async function loadCaptureDetail(id) {
  const payload = await api.get(`/data-capture/${encodeURIComponent(id)}`);
  if (payload?.data && !Array.isArray(payload.data) && typeof payload.data === 'object') {
    return payload.data;
  }
  return payload;
}

const PLACEHOLDER_PHOTO_RE = /unsplash|pexels|placeholder|dummy|_sample|sample\d|default_avatar/i;

export function getBackendOrigin() {
  try {
    const base = api?.defaults?.baseURL;
    if (base && /^https?:\/\//i.test(base)) {
      return new URL(base).origin;
    }
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return '';
}

export function resolveCaptureImageUrl(rawValue) {
  const raw = String(rawValue || '').trim();
  if (!raw || PLACEHOLDER_PHOTO_RE.test(raw)) return '';
  if (raw.startsWith('/')) {
    const origin = getBackendOrigin();
    return origin ? `${origin}${raw}` : raw;
  }
  try {
    const toTest = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    const url = new URL(toTest);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
    return url.toString();
  } catch {
    return '';
  }
}

export function extractCaptureImages(record) {
  if (!record || typeof record !== 'object') {
    return { logoUrl: '', photos: [] };
  }
  const rawData = record.rawData && typeof record.rawData === 'object' ? record.rawData : {};
  const logoCandidates = [
    record.logoUrl,
    rawData.logoUrl,
    rawData.businessLogo,
    rawData.logo,
  ];
  const logoUrl = logoCandidates.map(resolveCaptureImageUrl).find(Boolean) || '';

  const seen = new Set();
  const photos = [];
  const pushPhoto = (candidate) => {
    const rawUrl = typeof candidate === 'string' ? candidate : candidate?.url || candidate?.photoUrl || candidate?.imageUrl;
    const url = resolveCaptureImageUrl(rawUrl);
    if (!url || seen.has(url)) return;
    seen.add(url);
    photos.push({
      url,
      name: typeof candidate === 'object' ? candidate?.name || undefined : undefined,
      width: typeof candidate === 'object' ? candidate?.width : undefined,
      height: typeof candidate === 'object' ? candidate?.height : undefined,
    });
  };

  const sources = [
    record.googlePhotos,
    record.photos,
    rawData.googlePhotos,
    rawData.photos,
  ];
  for (const list of sources) {
    if (Array.isArray(list)) {
      list.forEach(pushPhoto);
    }
  }

  return { logoUrl, photos };
}

export async function loadCaptureUsage() {
  const payload = await api.get('/data-capture/usage');
  const body = payload?.data && !Array.isArray(payload.data) && payload.data.totalLeadsCaptured != null ? payload.data : payload;
  return body || {};
}

export async function loadCaptureHistory() {
  const payload = await api.get('/data-capture/history');
  return rowsOf(payload);
}

export async function loadCaptureSessions(params = {}) {
  const payload = await api.get('/data-capture/sessions', { params });
  const body = payload?.data && !Array.isArray(payload.data) ? payload.data : payload;
  return {
    rows: Array.isArray(payload?.data) ? payload.data : rowsOf(payload),
    summary: payload?.summary || body?.summary || {},
    meta: payload?.meta || body?.meta || {},
    pagination: payload?.pagination || body?.pagination || {},
  };
}

export const loadCaptureSession = (jobId) => api.get(`/data-capture/sessions/${encodeURIComponent(jobId)}`);
export const retryFailedCapture = (jobId) => api.post(`/data-capture/sessions/${encodeURIComponent(jobId)}/retry-failed`, {});

export function exportCaptureSessions(params = {}, format = 'csv') {
  return api.get('/data-capture/sessions/export', { params: { ...params, format }, responseType: 'blob' });
}

export function createCapture(values) {
  return api.post('/data-capture', {
    businessName: values.businessName,
    category: values.category || undefined,
    address: values.address || undefined,
    phone: values.phone || undefined,
    email: values.email || undefined,
    website: values.website || undefined,
    source: values.source || undefined,
    notes: values.notes || undefined,
  });
}

export async function uploadCapturePhoto(file) {
  const form = new FormData();
  form.append('image', file);
  const res = await api.post('/data-capture/photos', form, { headers: { 'Content-Type': 'multipart/form-data' } });
  const url = res?.data?.url || res?.url;
  if (!url) throw new Error(`Upload failed for ${file.name}.`);
  return url;
}

/** Custom Business Entry: saved as a CUSTOM Data Capture record (no Google Place ID). */
export function createCustomBusiness(values) {
  const trim = (v) => (typeof v === 'string' && v.trim() ? v.trim() : undefined);
  const socialMedia = Object.fromEntries(
    Object.entries(values.social || {}).map(([key, value]) => [key, trim(value)]).filter(([, value]) => value),
  );
  const description = trim(values.description);
  const photos = [values.logoUrl, values.profileImageUrl, ...(values.photoUrls || [])].filter(Boolean);
  return api.post('/data-capture', {
    source: 'CUSTOM',
    businessName: trim(values.businessName),
    category: trim(values.category),
    address: trim(values.address),
    phone: trim(values.phone),
    email: trim(values.email),
    website: trim(values.website),
    latitude: trim(values.latitude) ? Number(values.latitude) : undefined,
    longitude: trim(values.longitude) ? Number(values.longitude) : undefined,
    socialMedia: Object.keys(socialMedia).length ? socialMedia : undefined,
    photos: photos.length ? photos : undefined,
    rawData: {
      contactPerson: trim(values.contactPerson),
      alternatePhone: trim(values.alternatePhone),
      city: trim(values.city),
      state: trim(values.state),
      country: trim(values.country),
      postalCode: trim(values.postalCode),
      description,
      logoUrl: values.logoUrl || undefined,
      profileImageUrl: values.profileImageUrl || undefined,
    },
  });
}

export function updateCapture(id, values) {
  return api.patch(`/data-capture/${id}`, {
    businessName: values.businessName,
    category: values.category || undefined,
    address: values.address || undefined,
    phone: values.phone || undefined,
    email: values.email || undefined,
    website: values.website || undefined,
    source: values.source || undefined,
    status: values.status || undefined,
    notes: values.notes || undefined,
  });
}

export const removeCapture = (id) => api.delete(`/data-capture/${id}`);
export const validateCapture = (id) => api.post(`/data-capture/${id}/validate`);
export const rejectCapture = (id, reason) => api.post(`/data-capture/${id}/reject`, { reason });
export const createLeadFromCapture = (id) => api.post(`/data-capture/${id}/create-lead`, {});
// Explicit "Import Again" for a record whose CRM lead was deleted (Admin only, enforced by the backend).
export const reimportLeadFromCapture = (id) => api.post(`/data-capture/${id}/create-lead`, { reimport: true });

function csvForm(file, mapping, employeeId) {
  const form = new FormData();
  form.append('file', file);
  form.append('mapping', JSON.stringify(mapping));
  if (employeeId != null) form.append('employeeId', String(employeeId));
  return form;
}

export const validateCsvLeadImport = (file, mapping) => api.post('/data-capture/csv/validate', csvForm(file, mapping), { headers: { 'Content-Type': 'multipart/form-data' } });
export const importCsvLeads = (file, mapping, employeeId) => api.post('/data-capture/csv/import', csvForm(file, mapping, employeeId), { headers: { 'Content-Type': 'multipart/form-data' } });
export const previewCsvLeadFile = (file) => api.post('/data-capture/csv/preview', csvForm(file, {}), { headers: { 'Content-Type': 'multipart/form-data' } });

export function extractPlaces(values) {
  return api.post('/data-capture/extract', {
    keyword: values.keyword || undefined,
    location: values.location || undefined,
    category: values.category || undefined,
    city: values.city || undefined,
    maxResults: values.maxResults === '' ? undefined : Number(values.maxResults),
  });
}

export const captureGaps = {
  dates: 'The capture list can be filtered by status, source, category, and job. It does not accept a date range, so today and monthly totals are not shown separately.',
  sources: 'Capture source is a field on each record, usually GOOGLE_PLACES. There is no separate source directory to create, activate, or delete.',
  export: 'The data-capture API has no export endpoint.',
  quota: 'Quota, remaining allowance, captured records, and Google API calls come from GET /data-capture/usage. This screen does not replace those numbers with subscription math.',
  history: 'Usage history is the extraction job list. There is no separate daily usage series.',
};

export const deleteCaptures = (ids) => api.post('/data-capture/bulk', { action: 'delete', ids });


export async function loadEmployeeQuotas(params = {}) {
  const payload = await api.get('/data-capture/quotas', { params });
  return Array.isArray(payload?.data) ? payload.data : Array.isArray(payload) ? payload : [];
}

export async function manageEmployeeQuota(employeeId, body) {
  return api.post(`/data-capture/quotas/${employeeId}/manage`, body);
}

export async function bulkManageEmployeeQuotas(body) {
  return api.post('/data-capture/quotas/bulk', body);
}

export async function loadQuotaHistory(params = {}) {
  const payload = await api.get('/data-capture/quotas/history', { params });
  return Array.isArray(payload?.data) ? payload.data : Array.isArray(payload) ? payload : [];
}
