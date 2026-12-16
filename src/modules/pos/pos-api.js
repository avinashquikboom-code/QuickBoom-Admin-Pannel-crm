import api from '../../../lib/api';

const unwrap = (res) => {
  const body = res?.data;
  if (body && typeof body === 'object' && !Array.isArray(body) && body.data !== undefined) {
    return body.data;
  }
  return body;
};

export const fetchPosPlans = () =>
  api.get('/admin/pos/plans').then((res) => {
    const data = unwrap(res);
    return Array.isArray(data) ? data : [];
  });

export const fetchPosEligibleLeads = (search = '') =>
  api
    .get('/admin/pos/leads', {
      params: { search: search?.trim() || undefined, limit: 30 },
    })
    .then((res) => {
      const data = unwrap(res);
      return Array.isArray(data) ? data : [];
    });

export const createPosProposal = (payload) =>
  api.post('/admin/pos/proposals', payload).then(unwrap);

export const listPosProposals = (params = {}) =>
  api.get('/admin/pos/proposals', { params }).then((res) => res.data?.data ? res.data : unwrap(res));

export const getPosProposalById = (id) =>
  api.get(`/admin/pos/proposals/${id}`).then(unwrap);

export const getPosProposalSummary = () =>
  api.get('/admin/pos/proposals/summary').then(unwrap);

export const deletePosProposal = (id) =>
  api.delete(`/admin/pos/proposals/${id}`).then(unwrap);

export const duplicatePosProposal = (id) =>
  api.post(`/admin/pos/proposals/${id}/duplicate`).then(unwrap);

export const sendPosProposal = (id, payload) =>
  api.post(`/admin/pos/proposals/${id}/send`, payload).then(unwrap);

export const getPosProposalDeliveryStatus = (id) =>
  api.get(`/admin/pos/proposals/${id}/delivery-status`).then(unwrap);

export const retryPosProposalRecipients = (id, payload) =>
  api.post(`/admin/pos/proposals/${id}/retry`, payload).then(unwrap);

export const updatePosProposalRecipients = (id, payload) =>
  api.patch(`/admin/pos/proposals/${id}/recipients`, payload).then(unwrap);

export const fetchPosProposalPdfBlob = async (id) => {
  const res = await api.get(`/admin/pos/proposals/${id}/pdf`, {
    responseType: 'blob',
  });
  const candidate = res instanceof Blob ? res : res?.data;
  if (!(candidate instanceof Blob) || candidate.size === 0) {
    throw new Error('Failed to load PDF document: empty response.');
  }
  const header = await candidate.slice(0, 5).text();
  if (header !== '%PDF-') {
    const rawText = await candidate.text().catch(() => '');
    try {
      const parsed = JSON.parse(rawText);
      throw new Error(parsed?.message || 'Server did not return a valid PDF document.');
    } catch {
      throw new Error('Server did not return a valid PDF document.');
    }
  }
  return new Blob([candidate], { type: 'application/pdf' });
};

export const downloadPosProposalPdf = async (id, filename) => {
  const blob = await fetchPosProposalPdfBlob(id);
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename || `Proposal-${id}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => window.URL.revokeObjectURL(url), 1000);
};

// ── POS Billing, Orders, Hold Bills, Payments, Returns & Reports ─────────────

export const fetchPosCatalog = () =>
  api.get('/admin/pos/catalog').then(unwrap);

export const createPosBill = (payload) =>
  api.post('/admin/pos/bills', payload).then(unwrap);

export const listPosOrders = (params = {}) =>
  api.get('/admin/pos/orders', { params }).then(unwrap);

export const getPosOrderById = (id) =>
  api.get(`/admin/pos/orders/${id}`).then(unwrap);

export const deletePosOrder = (id) =>
  api
    .delete(`/admin/pos/orders/${id}`)
    .catch((err) => {
      if (err?.response?.status === 404) return api.delete(`/invoices/${id}`);
      throw err;
    })
    .then(unwrap);

export const bulkDeletePosOrders = (ids) =>
  api
    .post('/admin/pos/orders/bulk-delete', { ids })
    .catch((err) => {
      if (err?.response?.status === 404) {
        return api.post('/invoices/bulk-delete', { ids });
      }
      throw err;
    })
    .then(unwrap);

export const createPosHoldBill = (payload) =>
  api.post('/admin/pos/hold-bills', payload).then(unwrap);

export const listPosHoldBills = (params = {}) =>
  api.get('/admin/pos/hold-bills', { params }).then(unwrap);

export const getPosHoldBillById = (id) =>
  api.get(`/admin/pos/hold-bills/${id}`).then(unwrap);

export const resumePosHoldBill = (id) =>
  api.patch(`/admin/pos/hold-bills/${id}/resume`).then(unwrap);

export const cancelPosHoldBill = (id) =>
  api.delete(`/admin/pos/hold-bills/${id}`).then(unwrap);

export const listPosPayments = (params = {}) =>
  api.get('/admin/pos/payments', { params }).then(unwrap);

export const createPosReturn = (payload) =>
  api.post('/admin/pos/returns', payload).then(unwrap);

export const listPosReturns = (params = {}) =>
  api.get('/admin/pos/returns', { params }).then(unwrap);

export const deletePosReturn = (id) =>
  api.delete(`/admin/pos/returns/${id}`).then(unwrap);

export const bulkDeletePosReturns = (ids) =>
  api.post('/admin/pos/returns/bulk-delete', { ids }).then(unwrap);

export const getPosReports = (params = {}) =>
  api.get('/admin/pos/reports', { params }).then(unwrap);

export const recordInvoicePayment = (invoiceId, payload) =>
  api.post(`/invoices/${invoiceId}/record-payment`, payload).then(unwrap);

export const downloadSalesInvoicePdf = async (invoiceId, filename) => {
  const res = await api.get(`/invoices/${invoiceId}/download`, {
    responseType: 'blob',
  });
  const candidate = res instanceof Blob ? res : res?.data;
  if (!(candidate instanceof Blob) || candidate.size === 0) {
    throw new Error('Failed to download invoice PDF.');
  }
  const url = window.URL.createObjectURL(new Blob([candidate], { type: 'application/pdf' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename || `Invoice-${invoiceId}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => window.URL.revokeObjectURL(url), 1000);
};
