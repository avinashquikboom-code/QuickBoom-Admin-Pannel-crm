import api from '../../../lib/api';

const unwrap = (res) => {
  if (res && typeof res === 'object' && 'data' in res && !Array.isArray(res)) {
    return res.data ?? res;
  }
  return res;
};

export const telephonyError = (err) =>
  err?.response?.data?.message || err?.message || 'Telephony request failed.';

export const getTelephonyDashboard = (params = {}) =>
  api.get('/telephony/dashboard', { params }).then(unwrap);

export const listTelephonyCalls = (params = {}) =>
  api.get('/telephony/calls', { params }).then((res) => (res?.data && Array.isArray(res.data) ? res : res?.data || res));

export const initiateOutboundCall = (payload) =>
  api.post('/telephony/calls/outbound', payload).then(unwrap);

export const updateCallNotes = (id, payload) =>
  api.patch(`/telephony/calls/${id}/notes`, payload).then(unwrap);

export const listSipTrunks = () => api.get('/telephony/sip-trunks').then(unwrap);
export const createSipTrunk = (payload) => api.post('/telephony/sip-trunks', payload).then(unwrap);
export const updateSipTrunk = (id, payload) => api.patch(`/telephony/sip-trunks/${id}`, payload).then(unwrap);
export const testSipTrunk = (id) => api.post(`/telephony/sip-trunks/${id}/test`).then(unwrap);
export const getAsteriskHealth = () => api.get('/telephony/asterisk/health').then(unwrap);

export const listIvrFlows = () => api.get('/telephony/ivr-flows').then(unwrap);
export const saveIvrFlowDraft = (payload) => api.post('/telephony/ivr-flows/draft', payload).then(unwrap);
export const publishIvrFlow = (id, versionId) => api.post(`/telephony/ivr-flows/${id}/publish`, { versionId }).then(unwrap);

export const listCallQueues = () => api.get('/telephony/queues').then(unwrap);
export const createCallQueue = (payload) => api.post('/telephony/queues', payload).then(unwrap);
export const updateCallQueue = (id, payload) => api.patch(`/telephony/queues/${id}`, payload).then(unwrap);

export const listExtensions = () => api.get('/telephony/extensions').then(unwrap);
export const createExtension = (payload) => api.post('/telephony/extensions', payload).then(unwrap);
export const updateExtension = (id, payload) => api.patch(`/telephony/extensions/${id}`, payload).then(unwrap);

export const listBusinessHours = () => api.get('/telephony/business-hours').then(unwrap);
export const saveBusinessHours = (payload, id) =>
  (id ? api.patch(`/telephony/business-hours/${id}`, payload) : api.post('/telephony/business-hours', payload)).then(unwrap);

export const listCallCampaigns = (params = {}) =>
  api.get('/telephony/campaigns', { params }).then((res) => (res?.data && Array.isArray(res.data) ? res : res?.data || res));
export const getCallCampaign = (id) => api.get(`/telephony/campaigns/${id}`).then(unwrap);
export const createCallCampaign = (payload) => api.post('/telephony/campaigns', payload).then(unwrap);
export const updateCallCampaign = (id, payload) => api.patch(`/telephony/campaigns/${id}`, payload).then(unwrap);
export const deleteCallCampaign = (id) => api.delete(`/telephony/campaigns/${id}`).then(unwrap);
export const controlCallCampaign = (id, action) => api.post(`/telephony/campaigns/${id}/${action}`).then(unwrap);
export const getCampaignStats = (id) => api.get(`/telephony/campaigns/${id}/stats`).then(unwrap);
export const getCampaignContacts = (id, params = {}) =>
  api.get(`/telephony/campaigns/${id}/contacts`, { params }).then((res) => (res?.data && Array.isArray(res.data) ? res : res?.data || res));
export const addCampaignCrmContacts = (id, payload) =>
  api.post(`/telephony/campaigns/${id}/crm-contacts`, payload).then(unwrap);
export const previewCampaignImport = (id, file, columnMapping) => {
  const fd = new FormData();
  fd.append('file', file);
  if (columnMapping) fd.append('columnMapping', JSON.stringify(columnMapping));
  return api.post(`/telephony/campaigns/${id}/import/preview`, fd, { headers: { 'Content-Type': 'multipart/form-data' } }).then(unwrap);
};
export const confirmCampaignImport = (id, jobId, consentConfirmed = false) =>
  api.post(`/telephony/campaigns/${id}/import`, { jobId, consentConfirmed }).then(unwrap);
export const sendCampaignTestCall = (id, toNumber) =>
  api.post(`/telephony/campaigns/${id}/test-call`, { toNumber }).then(unwrap);
export const listCallbacks = () => api.get('/telephony/callbacks').then(unwrap);
export const completeCallback = (id, payload) => api.patch(`/telephony/callbacks/${id}/complete`, payload).then(unwrap);
export const listSuppressions = () => api.get('/telephony/suppressions').then(unwrap);
export const addSuppression = (payload) => api.post('/telephony/suppressions', payload).then(unwrap);

export const listCallRecordings = () => api.get('/telephony/recordings').then(unwrap);
export const getRecordingPlaybackUrl = (id) => api.get(`/telephony/recordings/${id}/playback-url`).then(unwrap);
