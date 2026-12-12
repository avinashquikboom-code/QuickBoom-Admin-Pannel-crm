import api from '../../../lib/api';

const unwrap = (res) => {
  if (res && typeof res === 'object' && 'data' in res && !Array.isArray(res)) {
    return res.data ?? res;
  }
  return res;
};

export const dynamicFormsError = (err) =>
  err?.response?.data?.message ||
  err?.message ||
  'Something went wrong while processing your form request.';

export const listDynamicForms = (params = {}) =>
  api.get('/admin/forms', { params }).then(unwrap);

export const getDynamicForm = (id) =>
  api.get(`/admin/forms/${id}`).then(unwrap);

export const createDynamicForm = (payload) =>
  api.post('/admin/forms', payload).then(unwrap);

export const updateDynamicForm = (id, payload) =>
  api.patch(`/admin/forms/${id}`, payload).then(unwrap);

export const deleteDynamicForm = (id) =>
  api.delete(`/admin/forms/${id}`).then(unwrap);

export const duplicateDynamicForm = (id) =>
  api.post(`/admin/forms/${id}/duplicate`).then(unwrap);

export const publishDynamicForm = (id) =>
  api.post(`/admin/forms/${id}/publish`).then(unwrap);

export const closeDynamicForm = (id) =>
  api.post(`/admin/forms/${id}/close`).then(unwrap);

export const archiveDynamicForm = (id) =>
  api.post(`/admin/forms/${id}/archive`).then(unwrap);

export const restoreDynamicForm = (id) =>
  api.post(`/admin/forms/${id}/restore`).then(unwrap);

export const listFormTemplates = () =>
  api.get('/admin/form-templates').then(unwrap);

export const createFormTemplate = (payload) =>
  api.post('/admin/form-templates', payload).then(unwrap);

export const createFormFromTemplate = (payload) =>
  api.post('/admin/forms/from-template', payload).then(unwrap);

export const listFormSubmissions = (formId, params = {}) =>
  api.get(`/admin/forms/${formId}/submissions`, { params }).then(unwrap);

export const getFormSubmissionDetail = (submissionId) =>
  api.get(`/admin/form-submissions/${submissionId}`).then(unwrap);

export const updateSubmissionStatus = (submissionId, status) =>
  api.patch(`/admin/form-submissions/${submissionId}/status`, { status }).then(unwrap);

export const addSubmissionNote = (submissionId, note) =>
  api.post(`/admin/form-submissions/${submissionId}/notes`, { note }).then(unwrap);

export const assignSubmission = (submissionId, employeeId, note = '') =>
  api.post(`/admin/form-submissions/${submissionId}/assign`, { employeeId, note }).then(unwrap);

export const getFormAnalytics = (formId) =>
  api.get(`/admin/forms/${formId}/analytics`).then(unwrap);

export const exportFormSubmissionsCsv = (formId, params = {}) =>
  api.get(`/admin/forms/${formId}/export`, { params, responseType: 'blob' });
