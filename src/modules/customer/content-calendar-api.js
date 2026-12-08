import api from '../../../lib/api';

function unwrapList(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.requests)) return payload.requests;
  if (Array.isArray(payload?.customers)) return payload.customers;
  return [];
}

export async function loadCalendarCustomers(search = '') {
  const payload = await api.get('/works/admin/calendar-customers', {
    params: search ? { search } : undefined,
  });
  // API rows are { customer: { id, name, ... }, subscription: { plan, ... }, openRequestCount }.
  return unwrapList(payload)
    .map((row) => {
      const customer = row?.customer || row || {};
      return {
        ...customer,
        id: customer.id ?? row?.customerId,
        planName: row?.subscription?.plan?.name || customer.planName,
        billingCycle: row?.subscription?.billingCycle,
        subscription: row?.subscription,
        openChangeRequests: row?.openRequestCount ?? customer.openChangeRequests ?? 0,
      };
    })
    .filter((c) => c.id !== undefined && c.id !== null);
}

export async function loadCustomerCalendar(params = {}) {
  const clean = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined),
  );
  const payload = await api.get('/works/admin/calendar', { params: clean });
  return unwrapList(payload);
}

export async function loadChangeRequests(params = {}) {
  const clean = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined),
  );
  const payload = await api.get('/works/admin/change-requests', { params: clean });
  return unwrapList(payload);
}

export async function reviewChangeRequest(requestId, body) {
  const payload = await api.patch(`/works/admin/change-requests/${requestId}`, body);
  return payload?.data || payload;
}

export async function editCalendarItem(workId, body) {
  const payload = await api.patch(`/works/admin/${workId}/calendar-item`, body);
  return payload?.data || payload;
}

export async function createCalendarItem(customerId, body) {
  const payload = await api.post('/works', { ...body, customerId: Number(customerId) }, {
    headers: customerId ? { 'x-customer-id': String(customerId) } : undefined,
  });
  return payload?.data || payload;
}
