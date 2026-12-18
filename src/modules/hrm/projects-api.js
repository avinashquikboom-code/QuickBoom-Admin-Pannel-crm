import api from '../../../lib/api';

const BASE = '/hrm/projects';

export const hrmProjectsApi = {
  getDashboard: async () => {
    const res = await api.get(`${BASE}/dashboard`);
    return res.data;
  },

  getReports: async () => {
    const res = await api.get(`${BASE}/reports`);
    return res.data;
  },

  exportReport: async (format = 'csv') => {
    const res = await api.get(`${BASE}/reports/export`, {
      params: { format },
      responseType: 'blob',
    });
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

  listTechnologies: async (category) => {
    const res = await api.get(`${BASE}/technologies`, {
      params: category ? { category } : {},
    });
    return res.data;
  },

  createTechnology: async (payload) => {
    const res = await api.post(`${BASE}/technologies`, payload);
    return res.data;
  },

  listEmployeeSkills: async (employeeId) => {
    const res = await api.get(`${BASE}/skills`, {
      params: employeeId ? { employeeId } : {},
    });
    return res.data;
  },

  upsertEmployeeSkill: async (payload) => {
    const res = await api.post(`${BASE}/skills`, payload);
    return res.data;
  },

  getAvailableEmployees: async (params = {}) => {
    const res = await api.get(`${BASE}/resources/available-employees`, { params });
    return res.data;
  },

  getAvailableTeams: async (params = {}) => {
    const res = await api.get(`${BASE}/resources/available-teams`, { params });
    return res.data;
  },

  listProjects: async (params = {}) => {
    const res = await api.get(BASE, { params });
    return res.data;
  },

  getProject: async (id) => {
    const res = await api.get(`${BASE}/${id}`);
    return res.data;
  },

  getProjectFinancials: async (id, params = {}) => {
    const res = await api.get(`${BASE}/${id}/financials`, { params });
    return res.data;
  },

  getDeadlinesSummary: async () => {
    const res = await api.get(`${BASE}/deadlines/summary`);
    return res.data;
  },

  runDeadlineReminders: async () => {
    const res = await api.post(`${BASE}/deadlines/run-reminders`);
    return res.data;
  },

  extendProjectDeadline: async (id, payload) => {
    const res = await api.post(`${BASE}/${id}/extend-deadline`, payload);
    return res.data;
  },

  createProject: async (payload) => {
    const res = await api.post(BASE, payload);
    return res.data;
  },

  updateProject: async (id, payload) => {
    const res = await api.patch(`${BASE}/${id}`, payload);
    return res.data;
  },

  reviewProjectApproval: async (id, payload) => {
    const res = await api.post(`${BASE}/${id}/approval`, payload);
    return res.data;
  },

  addProjectTechnology: async (projectId, payload) => {
    const res = await api.post(`${BASE}/${projectId}/technologies`, payload);
    return res.data;
  },

  removeProjectTechnology: async (projectId, technologyId) => {
    const res = await api.delete(`${BASE}/${projectId}/technologies/${technologyId}`);
    return res.data;
  },

  addResourceRequirement: async (projectId, payload) => {
    const res = await api.post(`${BASE}/${projectId}/requirements`, payload);
    return res.data;
  },

  deleteResourceRequirement: async (requirementId) => {
    const res = await api.delete(`${BASE}/requirements/${requirementId}`);
    return res.data;
  },

  listProjectAssignments: async (projectId, includeHistory = false) => {
    const res = await api.get(`${BASE}/${projectId}/assignments`, {
      params: { includeHistory: includeHistory ? 'true' : 'false' },
    });
    return res.data;
  },

  listEmployeeAssignments: async (employeeId) => {
    const res = await api.get(`${BASE}/employees/${employeeId}/assignments`);
    return res.data;
  },

  assignEmployee: async (projectId, payload) => {
    const res = await api.post(`${BASE}/${projectId}/assignments`, payload);
    return res.data;
  },

  bulkAssignEmployees: async (projectId, payload) => {
    const res = await api.post(`${BASE}/${projectId}/assignments/bulk`, payload);
    return res.data;
  },

  listProjectTeams: async (projectId, includeHistory = false) => {
    const res = await api.get(`${BASE}/${projectId}/teams`, {
      params: { includeHistory: includeHistory ? 'true' : 'false' },
    });
    return res.data;
  },

  assignTeamsToProject: async (projectId, payload) => {
    const res = await api.post(`${BASE}/${projectId}/teams`, payload);
    return res.data;
  },

  removeTeamFromProject: async (projectId, teamId) => {
    const res = await api.delete(`${BASE}/${projectId}/teams/${teamId}`);
    return res.data;
  },

  updateAssignment: async (assignmentId, payload) => {
    const res = await api.patch(`${BASE}/assignments/${assignmentId}`, payload);
    return res.data;
  },

  removeAssignment: async (assignmentId) => {
    const res = await api.delete(`${BASE}/assignments/${assignmentId}`);
    return res.data;
  },

  listTasks: async (params = {}) => {
    const res = await api.get(`${BASE}/tasks`, { params });
    return res.data;
  },

  getTask: async (taskId) => {
    const res = await api.get(`${BASE}/tasks/${taskId}`);
    return res.data;
  },

  createTask: async (payload) => {
    const res = await api.post(`${BASE}/tasks`, payload);
    return res.data;
  },

  updateTask: async (taskId, payload) => {
    const res = await api.patch(`${BASE}/tasks/${taskId}`, payload);
    return res.data;
  },

  addTaskComment: async (taskId, payload) => {
    const res = await api.post(`${BASE}/tasks/${taskId}/comments`, payload);
    return res.data;
  },

  logTaskHours: async (taskId, payload) => {
    const res = await api.post(`${BASE}/tasks/${taskId}/time-logs`, payload);
    return res.data;
  },

  createMilestone: async (projectId, payload) => {
    const res = await api.post(`${BASE}/${projectId}/milestones`, payload);
    return res.data;
  },

  updateMilestone: async (milestoneId, payload) => {
    const res = await api.patch(`${BASE}/milestones/${milestoneId}`, payload);
    return res.data;
  },

  deleteMilestone: async (milestoneId) => {
    const res = await api.delete(`${BASE}/milestones/${milestoneId}`);
    return res.data;
  },

  createDocument: async (projectId, payload) => {
    const res = await api.post(`${BASE}/${projectId}/documents`, payload);
    return res.data;
  },

  deleteDocument: async (docId) => {
    const res = await api.delete(`${BASE}/documents/${docId}`);
    return res.data;
  },

  listIssues: async (params = {}) => {
    const res = await api.get(`${BASE}/issues`, { params });
    return res.data;
  },

  getIssue: async (issueId) => {
    const res = await api.get(`${BASE}/issues/${issueId}`);
    return res.data;
  },

  createIssue: async (payload) => {
    const res = await api.post(`${BASE}/issues`, payload);
    return res.data;
  },

  updateIssue: async (issueId, payload) => {
    const res = await api.patch(`${BASE}/issues/${issueId}`, payload);
    return res.data;
  },

  addIssueComment: async (issueId, payload) => {
    const res = await api.post(`${BASE}/issues/${issueId}/comments`, payload);
    return res.data;
  },

  deleteIssue: async (issueId) => {
    const res = await api.delete(`${BASE}/issues/${issueId}`);
    return res.data;
  },

  bulkDeleteIssues: async (ids) => {
    const res = await api.post(`${BASE}/issues/bulk-delete`, { ids });
    return res.data;
  },

  getSignedAttachmentUrl: async (key) => {
    const res = await api.get(`${BASE}/attachments/signed-url`, { params: { key } });
    return res.data;
  },
};
