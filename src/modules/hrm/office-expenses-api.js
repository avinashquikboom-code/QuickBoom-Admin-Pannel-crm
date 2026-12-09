import api from '../../../lib/api';

const BASE = '/hrm/office-expenses';

export const officeExpensesApi = {
  getDashboard: async (params = {}) => {
    const res = await api.get(`${BASE}/dashboard`, { params });
    return res.data;
  },

  listCategories: async (expenseType) => {
    const res = await api.get(`${BASE}/categories`, {
      params: expenseType ? { expenseType } : {},
    });
    return res.data;
  },

  createCategory: async (payload) => {
    const res = await api.post(`${BASE}/categories`, payload);
    return res.data;
  },

  uploadAttachment: async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await api.post(`${BASE}/attachments`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },

  listRecurringConfigs: async () => {
    const res = await api.get(`${BASE}/recurring`);
    return res.data;
  },

  createRecurringConfig: async (payload) => {
    const res = await api.post(`${BASE}/recurring`, payload);
    return res.data;
  },

  updateRecurringConfig: async (id, payload) => {
    const res = await api.patch(`${BASE}/recurring/${id}`, payload);
    return res.data;
  },

  generateOccurrence: async (id) => {
    const res = await api.post(`${BASE}/recurring/${id}/generate`);
    return res.data;
  },

  runScheduler: async () => {
    const res = await api.post(`${BASE}/recurring/run-scheduler`);
    return res.data;
  },

  listExpenses: async (params = {}) => {
    const res = await api.get(BASE, { params });
    return res.data;
  },

  getExpense: async (id) => {
    const res = await api.get(`${BASE}/${id}`);
    return res.data;
  },

  createExpense: async (payload) => {
    const res = await api.post(BASE, payload);
    return res.data;
  },

  updateExpense: async (id, payload) => {
    const res = await api.patch(`${BASE}/${id}`, payload);
    return res.data;
  },

  submitExpense: async (id) => {
    const res = await api.post(`${BASE}/${id}/submit`);
    return res.data;
  },

  approveExpense: async (id, payload = {}) => {
    const res = await api.post(`${BASE}/${id}/approve`, payload);
    return res.data;
  },

  rejectExpense: async (id, payload) => {
    const res = await api.post(`${BASE}/${id}/reject`, payload);
    return res.data;
  },

  payExpense: async (id, payload) => {
    const res = await api.post(`${BASE}/${id}/pay`, payload);
    return res.data;
  },

  cancelExpense: async (id, payload = {}) => {
    const res = await api.delete(`${BASE}/${id}`, { data: payload });
    return res.data;
  },

  updateAllocations: async (id, payload) => {
    const res = await api.patch(`${BASE}/${id}/allocations`, payload);
    return res.data;
  },

  getReconciliation: async () => {
    const res = await api.get(`${BASE}/reconciliation`);
    return res.data;
  },

  exportExpenses: async (params = {}) => {
    const res = await api.get(`${BASE}/export`, {
      params,
      responseType: 'blob',
    });
    return res.data;
  },
};
