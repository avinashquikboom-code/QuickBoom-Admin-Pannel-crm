import api from '../../../../lib/api';

const unwrap = (res) => {
  let raw = res?.data;
  if (raw && typeof raw === 'object' && 'data' in raw && !Array.isArray(raw)) {
    raw = raw.data;
  }
  if (raw && typeof raw === 'object' && 'data' in raw && !Array.isArray(raw) && !('messages' in raw) && !('id' in raw)) {
    raw = raw.data;
  }
  return raw;
};

export async function listInboxConversations(params = {}) {
  const res = await api.get('/whatsapp/inbox/conversations', { params });
  const raw = res?.data;
  return {
    items: Array.isArray(raw?.data) ? raw.data : Array.isArray(raw) ? raw : [],
    meta: raw?.meta || { total: 0, page: 1, limit: 25, totalPages: 1, counts: {} },
  };
}

export async function getInboxConversation(id) {
  const res = await api.get(`/whatsapp/inbox/conversations/${id}`);
  return unwrap(res);
}

export async function startInboxConversation(payload) {
  const res = await api.post('/whatsapp/inbox/conversations', payload);
  return unwrap(res);
}

export async function markInboxRead(id) {
  const res = await api.patch(`/whatsapp/inbox/conversations/${id}/read`);
  return unwrap(res);
}

export async function markInboxUnread(id) {
  const res = await api.patch(`/whatsapp/inbox/conversations/${id}/unread`);
  return unwrap(res);
}

export async function autoAssignInboxConversation(id) {
  const res = await api.post(`/whatsapp/inbox/conversations/${id}/auto-assign`);
  return unwrap(res);
}

export async function addInboxTag(id, tag) {
  const res = await api.post(`/whatsapp/inbox/conversations/${id}/tags`, { tag });
  return unwrap(res);
}

export async function removeInboxTag(id, tag) {
  const res = await api.delete(`/whatsapp/inbox/conversations/${id}/tags/${encodeURIComponent(tag)}`);
  return unwrap(res);
}

export async function listInboxNotes(id) {
  const res = await api.get(`/whatsapp/inbox/conversations/${id}/notes`);
  const data = unwrap(res);
  return Array.isArray(data) ? data : [];
}

export async function addInboxNote(id, content) {
  const res = await api.post(`/whatsapp/inbox/conversations/${id}/notes`, { content });
  return unwrap(res);
}

export async function sendInboxMessage(conversationId, payload) {
  const res = await api.post(`/whatsapp/inbox/conversations/${conversationId}/messages`, payload);
  return unwrap(res);
}

export async function retryInboxMessage(messageId) {
  const res = await api.post(`/whatsapp/inbox/messages/${messageId}/retry`);
  return unwrap(res);
}

export async function assignInboxConversation(conversationId, employeeId) {
  const res = await api.patch(`/whatsapp/inbox/conversations/${conversationId}/assign`, {
    employeeId: employeeId ? Number(employeeId) : null,
  });
  return unwrap(res);
}

export async function updateInboxStatus(conversationId, status) {
  const res = await api.patch(`/whatsapp/inbox/conversations/${conversationId}/status`, { status });
  return unwrap(res);
}

export async function deleteInboxConversation(conversationId) {
  const res = await api.delete(`/whatsapp/inbox/conversations/${conversationId}`);
  return unwrap(res);
}

export async function linkInboxCrm(conversationId, payload) {
  const res = await api.patch(`/whatsapp/inbox/conversations/${conversationId}/link`, payload);
  return unwrap(res);
}

export async function getInboxConnection() {
  const res = await api.get('/whatsapp/inbox/connection');
  return unwrap(res);
}

export async function listApprovedInboxTemplates(params = {}) {
  const res = await api.get('/whatsapp/inbox/templates/approved', { params });
  const data = unwrap(res);
  return Array.isArray(data) ? data : [];
}

export async function searchInboxCrm(search) {
  const res = await api.get('/whatsapp/inbox/crm/search', { params: { search } });
  return unwrap(res) || { leads: [], customers: [] };
}

export async function uploadInboxMedia(file) {
  const form = new FormData();
  form.append('file', file);
  const res = await api.post('/whatsapp/inbox/media', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return unwrap(res);
}

export async function listInboxEmployees() {
  const res = await api.get('/employees', { params: { limit: 100 } });
  const raw = res?.data;
  if (Array.isArray(raw?.data)) return raw.data;
  if (Array.isArray(raw?.items)) return raw.items;
  if (Array.isArray(raw)) return raw;
  return [];
}

export async function listInboxContacts(params = {}) {
  const res = await api.get('/whatsapp/inbox/contacts', { params });
  let raw = res?.data;
  if (raw && typeof raw === 'object' && 'success' in raw && 'data' in raw && !Array.isArray(raw.data)) {
    raw = raw.data;
  }
  const items = Array.isArray(raw?.data)
    ? raw.data
    : Array.isArray(raw?.items)
    ? raw.items
    : Array.isArray(raw?.results)
    ? raw.results
    : Array.isArray(raw)
    ? raw
    : [];
  const meta = raw?.meta || res?.data?.meta || { total: items.length, page: 1, limit: 25, totalPages: 1, counts: {} };
  return { data: items, meta };
}

export async function createInboxContact(payload) {
  const res = await api.post('/whatsapp/inbox/contacts', payload);
  return unwrap(res);
}

export async function updateInboxContact(id, payload) {
  const res = await api.patch(`/whatsapp/inbox/contacts/${id}`, payload);
  return unwrap(res);
}

export async function deleteInboxContact(id) {
  const res = await api.delete(`/whatsapp/inbox/contacts/${id}`);
  return unwrap(res);
}

export async function previewInboxCsvImport(file, mapping = {}) {
  const form = new FormData();
  form.append('file', file);
  Object.entries(mapping || {}).forEach(([k, v]) => {
    if (v) form.append(k, String(v));
  });
  const res = await api.post('/whatsapp/inbox/contacts/import/preview', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return unwrap(res);
}

export async function commitInboxCsvImport(payload) {
  const res = await api.post('/whatsapp/inbox/contacts/import/commit', payload);
  return unwrap(res);
}
