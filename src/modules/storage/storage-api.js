import api from '../../../lib/api';

const unwrap = (res) => {
  if (res && typeof res === 'object' && 'data' in res && !Array.isArray(res)) {
    return res.data ?? res;
  }
  return res;
};

export const storageError = (err) =>
  err?.response?.data?.message ||
  err?.message ||
  'Something went wrong while processing your storage request.';

export const getStorageOverview = () =>
  api.get('/storage/overview').then(unwrap);

export const listStorageItems = (params = {}) =>
  api.get('/storage/items', { params }).then(unwrap);

export const createStorageFolder = (name, parentId = null) =>
  api.post('/storage/folders', { name, parentId }).then(unwrap);

export const renameStorageFolder = (id, name) =>
  api.patch(`/storage/folders/${id}/rename`, { name }).then(unwrap);

export const renameStorageFile = (id, name) =>
  api.patch(`/storage/files/${id}/rename`, { name }).then(unwrap);

export const uploadStorageFiles = (
  files,
  { folderId = null, passwordProtect = false, password = '', confirmPassword = '', onUploadProgress, signal } = {},
) => {
  const formData = new FormData();
  for (const file of files) {
    formData.append('files', file);
  }
  if (folderId) formData.append('folderId', String(folderId));
  formData.append('passwordProtect', String(Boolean(passwordProtect)));
  if (passwordProtect && password) {
    formData.append('password', password);
    formData.append('confirmPassword', confirmPassword || password);
  }
  return api
    .post('/storage/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress,
      signal,
    })
    .then(unwrap);
};

export const moveStorageItems = (payload) =>
  api.post('/storage/move', payload).then(unwrap);

export const softDeleteStorageItems = (payload) =>
  api.post('/storage/delete', payload).then(unwrap);

export const restoreStorageItems = (payload) =>
  api.post('/storage/restore', payload).then(unwrap);

export const permanentDeleteStorageItems = (payload) =>
  api.post('/storage/permanent-delete', payload).then(unwrap);

export const getStorageFileDetails = (id) =>
  api.get(`/storage/files/${id}`).then(unwrap);

export const setStorageFilePassword = (id, password, confirmPassword) =>
  api.post(`/storage/files/${id}/password`, { password, confirmPassword }).then(unwrap);

export const removeStorageFilePassword = (id) =>
  api.delete(`/storage/files/${id}/password`).then(unwrap);

export const verifyStorageFilePassword = (id, password) =>
  api.post(`/storage/files/${id}/verify-password`, { password }).then(unwrap);

export const fetchStorageFileBlob = (id, { mode = 'preview', unlockToken } = {}) =>
  api.get(`/storage/files/${id}/content`, {
    params: { mode, ...(unlockToken ? { unlockToken } : {}) },
    responseType: 'blob',
  });

export const shareStorageItems = (payload) =>
  api.post('/storage/share', payload).then(unwrap);

export const listStorageShares = (search = '') =>
  api.get('/storage/shares', { params: search ? { search } : {} }).then(unwrap);

export const revokeStorageShare = (shareId) =>
  api.delete(`/storage/shares/${shareId}`).then(unwrap);

export const searchStorageEmployees = (search = '') =>
  api
    .get('/employees', { params: { limit: 100, ...(search ? { search } : {}) } })
    .then((res) => {
      const d = res?.data;
      if (Array.isArray(d)) return d;
      if (Array.isArray(d?.data)) return d.data;
      if (Array.isArray(res?.items)) return res.items;
      return [];
    });

export const listStorageTeams = () =>
  api.get('/teams', { params: { limit: 100 } }).then((res) => {
    const d = res?.data;
    if (Array.isArray(d)) return d;
    if (Array.isArray(d?.data)) return d.data;
    return [];
  });
