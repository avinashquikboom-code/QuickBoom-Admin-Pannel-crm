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
