import api from '../../../lib/api';

function unwrap(res) {
  if (res && typeof res === 'object' && 'data' in res && res.success !== undefined) {
    return res.data;
  }
  return res;
}

export const getMetaBillingOAuthUrl = (redirectUri, options = {}) =>
  api
    .get('/admin/integrations/meta-billing/oauth/url', {
      params: {
        ...(redirectUri ? { redirectUri } : {}),
        ...(options?.reauthorize ? { reauthorize: 'true' } : {}),
        ...(options?.connectionId ? { connectionId: options.connectionId } : {}),
      },
    })
    .then(unwrap);

export const completeMetaBillingOAuth = (payload) =>
  api.post('/admin/integrations/meta-billing/oauth/callback', payload).then(unwrap);

export const loadMetaBillingOverview = () =>
  api.get('/admin/integrations/meta-billing/overview').then(unwrap);

export const loadWhatsAppBilling = (businessId) =>
  api
    .get('/admin/integrations/meta-billing/whatsapp', {
      params: businessId ? { businessId } : undefined,
    })
    .then(unwrap);

export const loadAdsBilling = (businessId) =>
  api
    .get('/admin/integrations/meta-billing/ads', {
      params: businessId ? { businessId } : undefined,
    })
    .then(unwrap);

export const loadAdAccountTransactions = (adAccountId, filters = {}) =>
  api
    .get(`/admin/integrations/meta-billing/ads/${encodeURIComponent(adAccountId)}/transactions`, {
      params: filters,
    })
    .then(unwrap);

export const syncMetaBusinessConnection = (connectionId) =>
  api.post(`/admin/integrations/meta-billing/connections/${connectionId}/sync`).then(unwrap);

export const syncAllMetaBillingConnections = () =>
  api.post('/admin/integrations/meta-billing/sync').then(unwrap);

export const disconnectMetaBusinessConnection = (connectionId) =>
  api.delete(`/admin/integrations/meta-billing/connections/${connectionId}`).then(unwrap);

export const loadMetaManualPayments = (filters = {}) =>
  api.get('/admin/integrations/meta-billing/payments', { params: filters }).then(unwrap);

export const initiateMetaManualPayment = (payload) =>
  api.post('/admin/integrations/meta-billing/payments/initiate', payload).then(unwrap);

export const createMetaManualPayment = (payload) =>
  api.post('/admin/integrations/meta-billing/payments', payload).then(unwrap);

export const verifyMetaManualPayment = (id, payload) =>
  api.patch(`/admin/integrations/meta-billing/payments/${id}/verify`, payload).then(unwrap);
