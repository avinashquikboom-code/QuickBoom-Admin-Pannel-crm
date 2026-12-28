import api from '../../../lib/api';

const ENDPOINT = '/admin/settings/payment-verification';

// The shared api client resolves to the response body ({ success, data }).
// skipErrorToast: the page shows its own single toast or inline error.
export const loadPaymentVerificationSettings = () =>
  api.get(ENDPOINT, { skipErrorToast: true });

// Every field is optional; an omitted field is left unchanged on the server.
// appStore.privateKeyPem: non-empty replaces the stored key, '' removes it.
export const savePaymentVerificationSettings = (body) =>
  api.put(ENDPOINT, body, { skipErrorToast: true });

function text(value) {
  return typeof value === 'string' ? value : '';
}

// Response shape (GET and PUT): { restrictInvalidPayments, appStore: { bundleId, environment,
// issuerId, keyId, privateKeyConfigured }, updatedAt, updatedBy }, optionally wrapped in
// { success, data }. The private key is never returned, only whether it is configured.
export function normalizePaymentVerification(payload) {
  const data = payload?.data?.data || payload?.data || payload || {};
  const appStore = data.appStore || {};
  return {
    restrictInvalidPayments: Boolean(data.restrictInvalidPayments),
    appStore: {
      bundleId: text(appStore.bundleId),
      environment: appStore.environment === 'PRODUCTION' ? 'PRODUCTION' : 'SANDBOX',
      issuerId: text(appStore.issuerId),
      keyId: text(appStore.keyId),
      privateKeyConfigured: Boolean(appStore.privateKeyConfigured),
    },
    updatedAt: text(data.updatedAt),
    updatedBy: data.updatedBy == null ? '' : String(data.updatedBy),
  };
}
