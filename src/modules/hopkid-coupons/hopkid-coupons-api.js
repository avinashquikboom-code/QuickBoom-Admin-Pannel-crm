import api from '../../../lib/api';

function unwrap(payload) {
  if (payload?.data && !Array.isArray(payload.data) && typeof payload.data === 'object') {
    return payload.data;
  }
  return payload;
}

export function couponError(err) {
  return (
    err?.response?.data?.message ||
    err?.message ||
    'Unable to complete HopKid coupon request.'
  );
}

export async function fetchHopKidStats() {
  return unwrap(await api.get('/hopkid-coupons/stats'));
}

export async function fetchHopKidCoupons(params = {}) {
  const clean = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v != null),
  );
  const res = await api.get('/hopkid-coupons', { params: clean });
  return {
    rows: Array.isArray(res?.data) ? res.data : [],
    pagination: res?.pagination || { total: 0, page: 1, limit: 20, totalPages: 1 },
  };
}

export async function fetchHopKidCouponDetail(publicId) {
  return unwrap(await api.get(`/hopkid-coupons/${encodeURIComponent(publicId)}`));
}

export async function createHopKidCoupon(payload) {
  return unwrap(await api.post('/hopkid-coupons', payload));
}

export async function bulkGenerateHopKidCoupons(payload) {
  return unwrap(await api.post('/hopkid-coupons/bulk', payload));
}

export async function assignHopKidCoupon(publicId, payload) {
  return unwrap(
    await api.patch(`/hopkid-coupons/${encodeURIComponent(publicId)}/assign`, payload),
  );
}

export async function bulkAssignHopKidCoupons(assignments) {
  return unwrap(await api.post('/hopkid-coupons/bulk-assign', { assignments }));
}

export async function markHopKidCouponSent(publicId, payload) {
  return unwrap(
    await api.patch(`/hopkid-coupons/${encodeURIComponent(publicId)}/mark-sent`, payload),
  );
}

export async function cancelHopKidCoupon(publicId, reason) {
  return unwrap(
    await api.patch(`/hopkid-coupons/${encodeURIComponent(publicId)}/cancel`, { reason }),
  );
}

export async function requestHopKidCashReward(publicId, payload) {
  return unwrap(
    await api.post(`/hopkid-coupons/${encodeURIComponent(publicId)}/cash-reward/request`, payload),
  );
}

export async function approveHopKidCashReward(publicId, notes) {
  return unwrap(
    await api.post(`/hopkid-coupons/${encodeURIComponent(publicId)}/cash-reward/approve`, { notes }),
  );
}

export async function payHopKidCashReward(publicId, payload) {
  return unwrap(
    await api.post(`/hopkid-coupons/${encodeURIComponent(publicId)}/cash-reward/pay`, payload),
  );
}

export async function retryHopKidSyncEvent(eventId) {
  return unwrap(await api.post(`/hopkid-coupons/sync/${eventId}/retry`, {}));
}

export async function downloadHopKidCouponPdf(publicId, code) {
  const blob = await api.get(`/hopkid-coupons/${encodeURIComponent(publicId)}/pdf`, {
    responseType: 'blob',
  });
  const url = window.URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `${code || 'hopkid-coupon'}.pdf`);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export async function sendHopKidCouponDelivery(publicId, channel) {
  return unwrap(await api.post(`/hopkid-coupons/${publicId}/deliveries/${channel.toLowerCase()}/send`));
}

export async function exportHopKidCoupons(params = {}, format = 'csv') {
  const clean = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v != null),
  );
  const blob = await api.get('/hopkid-coupons/export', {
    params: { ...clean, format },
    responseType: 'blob',
  });
  const url = window.URL.createObjectURL(new Blob([blob]));
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `hopkid-coupons.${format === 'xlsx' ? 'xlsx' : 'csv'}`);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export async function fetchEmployeeOptions() {
  try {
    const res = await api.get('/employees', { params: { limit: 100 } });
    const rows = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
    return rows.map((e) => ({
      id: e.userId || e.user?.id || e.id,
      label:
        `${e.firstName || e.user?.firstName || ''} ${e.lastName || e.user?.lastName || ''}`.trim() ||
        e.email ||
        `Employee #${e.id}`,
    }));
  } catch {
    return [];
  }
}
