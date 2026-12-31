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

export const fetchPosTelecallers = () =>
  api.get('/admin/pos/telecallers').then(unwrap);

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

export const generatePosProposal = (payload) =>
  api.post('/admin/pos/proposals/generate', payload).then(unwrap);

export const listPosProposals = (params = {}) =>
  api.get('/admin/pos/proposals', { params }).then((res) => {
    if (res && typeof res === 'object' && !Array.isArray(res)) {
      if (Array.isArray(res.data)) return res;
      if (res.data && typeof res.data === 'object' && Array.isArray(res.data.data)) {
        return res.data;
      }
    }
    return unwrap(res);
  });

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

export const recordInvoicePayment = (invoiceId, payload = {}) => {
  const mode = String(payload?.paymentMode || '').toUpperCase();
  const normalizedPayload = {
    ...payload,
    paymentMode: mode === 'ONLINE' ? 'ONLINE' : 'OFFLINE',
    paymentMethod: String(payload?.paymentMethod || 'CASH').toUpperCase(),
  };
  return api.post(`/invoices/${invoiceId}/record-payment`, normalizedPayload).then(unwrap);
};

export const fetchInvoicePaymentReceiptBlob = async (invoiceId, paymentId) => {
  const res = await api.get(`/invoices/${invoiceId}/payments/${paymentId}/receipt`, {
    responseType: 'blob',
  });
  const candidate = res instanceof Blob ? res : res?.data;
  if (!(candidate instanceof Blob) || candidate.size === 0) {
    throw new Error('Failed to fetch payment receipt PDF.');
  }
  const header = await candidate.slice(0, 5).text();
  if (header !== '%PDF-') {
    const rawText = await candidate.text().catch(() => '');
    let parsedMsg = 'Invalid PDF returned by server.';
    try {
      const j = JSON.parse(rawText);
      if (j?.message) parsedMsg = Array.isArray(j.message) ? j.message.join(', ') : String(j.message);
    } catch {
      if (rawText) parsedMsg = rawText.slice(0, 180);
    }
    throw new Error(parsedMsg);
  }
  return new Blob([candidate], { type: 'application/pdf' });
};

export const downloadInvoicePaymentReceiptPdf = async (invoiceId, paymentId, filename) => {
  const blob = await fetchInvoicePaymentReceiptBlob(invoiceId, paymentId);
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename || `Payment-Receipt-${paymentId}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => window.URL.revokeObjectURL(url), 1000);
};

export const downloadSalesInvoicePdf = async (invoiceId, filename) => {
  try {
    const res = await api.get(`/invoices/${invoiceId}/download`, {
      responseType: 'blob',
    });
    const candidate = res instanceof Blob ? res : res?.data;
    if (!(candidate instanceof Blob) || candidate.size === 0) {
      throw new Error('Failed to download invoice PDF.');
    }
    const header = await candidate.slice(0, 5).text();
    if (header !== '%PDF-') {
      const rawText = await candidate.text().catch(() => '');
      let parsedMsg = 'Invalid PDF returned by server.';
      try {
        const j = JSON.parse(rawText);
        if (j?.message) parsedMsg = Array.isArray(j.message) ? j.message.join(', ') : String(j.message);
      } catch {
        if (rawText) parsedMsg = rawText.slice(0, 180);
      }
      throw new Error(parsedMsg);
    }
    const url = window.URL.createObjectURL(new Blob([candidate], { type: 'application/pdf' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename || `Invoice-${invoiceId}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => window.URL.revokeObjectURL(url), 1000);
  } catch (err) {
    if (err?.response?.data instanceof Blob) {
      try {
        const text = await err.response.data.text();
        const parsed = JSON.parse(text);
        if (parsed?.message) {
          err.message = Array.isArray(parsed.message)
            ? parsed.message.join(', ')
            : String(parsed.message);
        }
      } catch {
        // Keep original axios error if blob isn't JSON
      }
    }
    throw err;
  }
};

export const fetchLatestPosBill = () =>
  api.get('/admin/pos/last-bill').then(unwrap);

export const fetchCustomerLastBill = (customerId, kind = 'CUSTOMER') =>
  api
    .get(`/admin/pos/customers/${customerId}/last-bill`, {
      params: { kind },
    })
    .then(unwrap);

export const fetchCustomerLastBillPdfBlob = async (customerId, kind = 'CUSTOMER', invoiceId) => {
  try {
    const res = await api.get(`/admin/pos/customers/${customerId}/last-bill/pdf`, {
      params: { kind, ...(invoiceId ? { invoiceId } : {}) },
      responseType: 'blob',
    });
    const candidate = res instanceof Blob ? res : res?.data;
    if (!(candidate instanceof Blob) || candidate.size === 0) {
      throw new Error('Failed to load invoice PDF.');
    }
    const header = await candidate.slice(0, 5).text();
    if (header !== '%PDF-') {
      const rawText = await candidate.text().catch(() => '');
      let msg = 'Server did not return a valid PDF document.';
      try {
        const parsed = JSON.parse(rawText);
        if (parsed?.message) msg = parsed.message;
      } catch {}
      throw new Error(msg);
    }
    return new Blob([candidate], { type: 'application/pdf' });
  } catch (err) {
    const blobErr = err?.response?.data;
    if (blobErr instanceof Blob) {
      const rawText = await blobErr.text().catch(() => '');
      try {
        const parsed = JSON.parse(rawText);
        if (parsed?.message) {
          throw new Error(Array.isArray(parsed.message) ? parsed.message.join(', ') : parsed.message);
        }
      } catch (parseErr) {
        if (parseErr instanceof Error && parseErr.message && parseErr.message !== 'Unexpected token' && !parseErr.message.startsWith('Unexpected')) {
          throw parseErr;
        }
      }
    }
    throw err;
  }
};

export const resendCustomerLastBillWhatsapp = (customerId, payload) =>
  api
    .post(`/admin/pos/customers/${customerId}/last-bill/resend-whatsapp`, payload)
    .then(unwrap);

export const fetchPosTaxConfig = () =>
  api.get('/admin/pos/tax-config').then(unwrap);

export const fetchPosCustomerGstProfiles = (customerId, kind = 'CUSTOMER') =>
  api
    .get(`/admin/pos/customers/${customerId}/gst-profiles`, {
      params: { kind },
    })
    .then(unwrap);

export const previewPosTax = (payload) =>
  api.post('/admin/pos/tax/preview', payload).then(unwrap);

export const fetchPosProductPricing = (productId, kind = 'PRODUCT') =>
  api
    .get(`/admin/pos/products/${productId}/pricing`, { params: { kind } })
    .then(unwrap);

export const previewPosBilling = (payload) =>
  api.post('/admin/pos/billing/preview', payload).then(unwrap);

export const fetchPosCustomerProposals = (customerId, params = {}) =>
  api
    .get(`/admin/pos/customers/${customerId}/proposals`, { params })
    .then(unwrap);

export const fetchPosCustomerPaymentHistory = (customerId, params = {}) =>
  api
    .get(`/admin/pos/customers/${customerId}/payment-history`, { params })
    .then(unwrap);

export const fetchGstnConfig = () =>
  api.get('/admin/integrations/gstn/config').then(unwrap);

export const saveGstnConfig = (payload) =>
  api.put('/admin/integrations/gstn/config', payload).then(unwrap);

export const testGstnConnection = (payload) =>
  api.post('/admin/integrations/gstn/test', payload).then(unwrap);

export const connectGstnIntegration = () =>
  api.post('/admin/integrations/gstn/connect').then(unwrap);

export const disconnectGstnIntegration = () =>
  api.post('/admin/integrations/gstn/disconnect').then(unwrap);

export const verifyPosGstin = (payload) =>
  api.post('/admin/pos/gst/verify-gstin', payload).then(unwrap);

export const fetchGstinApiConfig = () =>
  api.get('/admin/integrations/gstinapi/config').then(unwrap);

export const saveGstinApiConfig = (payload) =>
  api.put('/admin/integrations/gstinapi/config', payload).then(unwrap);

export const testGstinApiConnection = (payload = {}) =>
  api.post('/admin/integrations/gstinapi/test-connection', payload).then(unwrap);

export const verifyGstinApiTest = (payload = {}) =>
  api.post('/admin/integrations/gstinapi/verify-test', payload).then(unwrap);

export const disconnectGstinApi = () =>
  api.post('/admin/integrations/gstinapi/disconnect').then(unwrap);

export const enableGstinApi = () =>
  api.post('/admin/integrations/gstinapi/enable').then(unwrap);

export const disableGstinApi = () =>
  api.post('/admin/integrations/gstinapi/disable').then(unwrap);

export const fetchGstinApiStatus = () =>
  api.get('/admin/integrations/gstinapi/status').then(unwrap);

export const fetchGstinApiUsage = () =>
  api.get('/admin/integrations/gstinapi/usage').then(unwrap);

export const fetchGstnCapabilities = () =>
  api.get('/admin/integrations/gstn/capabilities').then(unwrap);

export const fetchGstnLogs = () =>
  api.get('/admin/integrations/gstn/logs').then(unwrap);

export const fetchCompanyGstSettings = () =>
  api.get('/admin/gst-settings').then(unwrap);

export const saveCompanyGstSettings = (payload) =>
  api.put('/admin/gst-settings', payload).then(unwrap);

export const generateInvoiceFromPosProposal = (proposalId) =>
  api.post(`/admin/pos/proposals/${proposalId}/invoice`).then(unwrap);
