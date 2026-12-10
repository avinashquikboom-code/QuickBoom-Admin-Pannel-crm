'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  faBoxArchive,
  faCode,
  faEye,
  faMagnifyingGlass,
  faPen,
  faPlus,
  faTrash,
  faArrowsRotate,
  faFilter,
  faUsers,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@/components/icons/FontAwesomeIcon';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { Textarea } from '@/components/common/Textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/common/Select';
import { FormDrawer, DrawerFormField } from '@/components/common/drawers/FormDrawer';
import { toast } from '@/hooks/use-toast';
import { formatCurrency } from '@/lib/currency';
import { hrmError } from '@/modules/hrm/hrm-api';
import { HrmNotice } from '@/modules/hrm/HrmNotice';
import { AnimatedCounter } from '@/modules/hrm/AnimatedCounter';
import { hrmProjectsApi } from '@/modules/hrm/projects-api';
import { ProjectResourceAssignDrawer } from '@/modules/hrm/projects/ProjectResourceAssignDrawer';

const STATUS_COLORS = {
  PLANNING: 'bg-slate-100 text-slate-700 border-slate-200',
  UPCOMING: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  ON_HOLD: 'bg-amber-50 text-amber-700 border-amber-200',
  COMPLETED: 'bg-blue-50 text-blue-700 border-blue-200',
  CANCELLED: 'bg-zinc-100 text-zinc-500 border-zinc-200',
  DELAYED: 'bg-rose-50 text-rose-700 border-rose-200',
};

const PRIORITY_COLORS = {
  LOW: 'text-slate-500',
  MEDIUM: 'text-blue-600',
  HIGH: 'text-amber-600 font-semibold',
  CRITICAL: 'text-rose-600 font-bold',
};

function formatDate(v) {
  if (!v) return '—';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function toInputDate(v) {
  if (!v) return '';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
}

export default function AllProjectsPage() {
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [projects, setProjects] = React.useState([]);
  const [technologies, setTechnologies] = React.useState([]);
  const [employees, setEmployees] = React.useState([]);

  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState('ALL');
  const [includeArchived, setIncludeArchived] = React.useState(false);

  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [editing, setEditing] = React.useState(null);
  const [saving, setSaving] = React.useState(false);
  const [form, setForm] = React.useState({
    name: '', code: '', clientName: '', description: '', projectType: 'Software Development',
    priority: 'MEDIUM', status: 'PLANNING', startDate: '', expectedEndDate: '', actualEndDate: '',
    projectManagerId: '', estimatedBudget: '', actualCost: '', repositoryUrl: '', documentationUrl: '', notes: '',
  });

  const [detailOpen, setDetailOpen] = React.useState(false);
  const [detailTab, setDetailTab] = React.useState('overview');
  const [selectedProject, setSelectedProject] = React.useState(null);
  const [financials, setFinancials] = React.useState(null);
  const [expFilter, setExpFilter] = React.useState({ dateFrom: '', dateTo: '', status: 'ALL' });

  const [newTechId, setNewTechId] = React.useState('');
  const [newTechProf, setNewTechProf] = React.useState('INTERMEDIATE');
  const [customTechName, setCustomTechName] = React.useState('');
  const [customTechCat, setCustomTechCat] = React.useState('BACKEND');

  const [reqForm, setReqForm] = React.useState({ roleName: '', requiredCount: '1', allocationPercent: '100', experienceLevel: 'Mid-Level', requiredSkills: '' });
  const [assignForm, setAssignForm] = React.useState({ employeeId: '', roleName: '', allocationPercent: '50', startDate: toInputDate(new Date()), allowOverAllocation: false });
  const [docForm, setDocForm] = React.useState({ title: '', documentType: 'SRS', externalUrl: '', fileUrl: '', fileName: '' });
  const [extendForm, setExtendForm] = React.useState({ newEndDate: '', reason: '' });
  const [projectIssues, setProjectIssues] = React.useState([]);
  const [issuesLoading, setIssuesLoading] = React.useState(false);
  const [projectTasks, setProjectTasks] = React.useState([]);
  const [tasksLoading, setTasksLoading] = React.useState(false);
  const [taskFilter, setTaskFilter] = React.useState({ search: '', status: 'ALL', priority: 'ALL', employeeId: 'ALL', sortBy: 'dueDate', page: 1 });
  const [taskFormOpen, setTaskFormOpen] = React.useState(false);
  const [projectTaskForm, setProjectTaskForm] = React.useState({ title: '', description: '', assignedEmployeeId: '', priority: 'MEDIUM', taskType: 'BACKEND_DEVELOPMENT', startDate: toInputDate(new Date()), dueDate: '', estimatedHours: '' });
  const [projectAssignmentHistory, setProjectAssignmentHistory] = React.useState([]);
  const [showAssignmentHistory, setShowAssignmentHistory] = React.useState(false);
  const [editingMemberId, setEditingMemberId] = React.useState(null);
  const [memberEditForm, setMemberEditForm] = React.useState({ roleName: '', allocationPercent: '50' });
  const [assignDrawerOpen, setAssignDrawerOpen] = React.useState(false);
  const [assignDrawerProject, setAssignDrawerProject] = React.useState(null);
  const [assignDrawerTab, setAssignDrawerTab] = React.useState('employees');

  const openAssignDrawer = (project, tab = 'employees') => {
    setAssignDrawerProject(project);
    setAssignDrawerTab(tab);
    setAssignDrawerOpen(true);
  };

  const loadAll = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { limit: 50, includeArchived };
      if (search.trim()) params.search = search.trim();
      if (statusFilter !== 'ALL') params.status = statusFilter;
      const [projRes, techRes, empRes] = await Promise.all([
        hrmProjectsApi.listProjects(params),
        hrmProjectsApi.listTechnologies(),
        hrmProjectsApi.getAvailableEmployees(),
      ]);
      setProjects(projRes?.items || []);
      setTechnologies(Array.isArray(techRes) ? techRes : []);
      setEmployees(Array.isArray(empRes) ? empRes : []);
    } catch (err) {
      setError(hrmError(err));
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, includeArchived]);

  React.useEffect(() => { loadAll(); }, [loadAll]);

  const loadProjectTasks = React.useCallback(async (projectId) => {
    setTasksLoading(true);
    try { const res = await hrmProjectsApi.listTasks({ projectId, limit: 100 }); setProjectTasks(res?.items || (Array.isArray(res) ? res : [])); }
    catch { setProjectTasks([]); }
    finally { setTasksLoading(false); }
  }, []);

  const loadProjectAssignmentHistory = React.useCallback(async (projectId) => {
    try { const res = await hrmProjectsApi.listProjectAssignments(projectId, true); setProjectAssignmentHistory(Array.isArray(res) ? res : []); }
    catch { setProjectAssignmentHistory([]); }
  }, []);

  const refreshSelected = async (projectId) => {
    const [full] = await Promise.all([hrmProjectsApi.getProject(projectId), loadProjectTasks(projectId), loadProjectAssignmentHistory(projectId)]);
    setSelectedProject(full);
    await loadAll();
  };

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', code: '', clientName: '', description: '', projectType: 'Software Development', priority: 'MEDIUM', status: 'PLANNING', startDate: toInputDate(new Date()), expectedEndDate: '', actualEndDate: '', projectManagerId: '', estimatedBudget: '', actualCost: '', repositoryUrl: '', documentationUrl: '', notes: '' });
    setDrawerOpen(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    setForm({ name: p.name || '', code: p.code || '', clientName: p.clientName || '', description: p.description || '', projectType: p.projectType || 'Software Development', priority: p.priority || 'MEDIUM', status: p.status || 'PLANNING', startDate: toInputDate(p.startDate), expectedEndDate: toInputDate(p.expectedEndDate), actualEndDate: toInputDate(p.actualEndDate), projectManagerId: p.projectManagerId ? String(p.projectManagerId) : '', estimatedBudget: String(p.estimatedBudget ?? ''), actualCost: String(p.actualCost ?? ''), repositoryUrl: p.repositoryUrl || '', documentationUrl: p.documentationUrl || '', notes: p.notes || '' });
    setDrawerOpen(true);
  };

  const loadProjectFinancials = React.useCallback(async (projectId, f = expFilter) => {
    try {
      const params = {};
      if (f.dateFrom) params.dateFrom = f.dateFrom;
      if (f.dateTo) params.dateTo = f.dateTo;
      if (f.status && f.status !== 'ALL') params.status = f.status;
      const res = await hrmProjectsApi.getProjectFinancials(projectId, params);
      setFinancials(res);
    } catch { setFinancials(null); }
  }, [expFilter]);

  const loadProjectIssues = React.useCallback(async (projectId) => {
    setIssuesLoading(true);
    try { const res = await hrmProjectsApi.listIssues({ projectId, limit: 50 }); setProjectIssues(res?.items || (Array.isArray(res) ? res : [])); }
    catch { setProjectIssues([]); }
    finally { setIssuesLoading(false); }
  }, []);

  const openDetail = async (p) => {
    setSelectedProject(p); setDetailTab('overview'); setTaskFormOpen(false); setEditingMemberId(null); setShowAssignmentHistory(false); setDetailOpen(true);
    try { const [full] = await Promise.all([hrmProjectsApi.getProject(p.id), loadProjectFinancials(p.id), loadProjectIssues(p.id), loadProjectTasks(p.id), loadProjectAssignmentHistory(p.id)]); setSelectedProject(full); }
    catch { /* keep summary */ }
  };

  const handleSaveProject = async (e) => {
    e.preventDefault(); setSaving(true);
    try {
      const payload = { name: form.name.trim(), code: form.code.trim().toUpperCase(), clientName: form.clientName.trim() || undefined, description: form.description.trim() || undefined, projectType: form.projectType.trim() || undefined, priority: form.priority, status: form.status, startDate: form.startDate || undefined, expectedEndDate: form.expectedEndDate || undefined, actualEndDate: form.actualEndDate || undefined, projectManagerId: form.projectManagerId ? Number(form.projectManagerId) : undefined, estimatedBudget: form.estimatedBudget ? Number(form.estimatedBudget) : 0, actualCost: form.actualCost ? Number(form.actualCost) : 0, repositoryUrl: form.repositoryUrl.trim() || undefined, documentationUrl: form.documentationUrl.trim() || undefined, notes: form.notes.trim() || undefined };
      if (editing) { await hrmProjectsApi.updateProject(editing.id, payload); toast({ title: 'Project updated' }); }
      else { await hrmProjectsApi.createProject(payload); toast({ title: 'Project created' }); }
      setDrawerOpen(false); await loadAll();
    } catch (err) { toast({ title: 'Save failed', description: hrmError(err), variant: 'destructive' }); }
    finally { setSaving(false); }
  };

  const handleArchiveToggle = async (p) => {
    try { await hrmProjectsApi.updateProject(p.id, { isArchived: !p.isArchived }); toast({ title: p.isArchived ? 'Project unarchived' : 'Project archived' }); await loadAll(); }
    catch (err) { toast({ title: 'Action failed', description: hrmError(err), variant: 'destructive' }); }
  };

  const handleAddTech = async () => {
    if (!newTechId || !selectedProject) return;
    try { await hrmProjectsApi.addProjectTechnology(selectedProject.id, { technologyId: Number(newTechId), requiredProficiency: newTechProf }); toast({ title: 'Technology added to stack' }); await refreshSelected(selectedProject.id); }
    catch (err) { toast({ title: 'Failed', description: hrmError(err), variant: 'destructive' }); }
  };

  const handleCreateCustomTech = async () => {
    if (!customTechName.trim() || !selectedProject) return;
    try { const created = await hrmProjectsApi.createTechnology({ name: customTechName.trim(), category: customTechCat }); await hrmProjectsApi.addProjectTechnology(selectedProject.id, { technologyId: created.id, requiredProficiency: 'INTERMEDIATE' }); setCustomTechName(''); toast({ title: `Added ${created.name}` }); await refreshSelected(selectedProject.id); }
    catch (err) { toast({ title: 'Failed', description: hrmError(err), variant: 'destructive' }); }
  };

  const handleAddRequirement = async () => {
    if (!reqForm.roleName.trim() || !selectedProject) return;
    try { await hrmProjectsApi.addResourceRequirement(selectedProject.id, { roleName: reqForm.roleName.trim(), requiredCount: Number(reqForm.requiredCount || 1), allocationPercent: Number(reqForm.allocationPercent || 100), experienceLevel: reqForm.experienceLevel.trim() || undefined, requiredSkills: reqForm.requiredSkills.split(',').map((s) => s.trim()).filter(Boolean) }); setReqForm({ roleName: '', requiredCount: '1', allocationPercent: '100', experienceLevel: 'Mid-Level', requiredSkills: '' }); toast({ title: 'Resource requirement added' }); await refreshSelected(selectedProject.id); }
    catch (err) { toast({ title: 'Failed', description: hrmError(err), variant: 'destructive' }); }
  };

  const handleAssignEmployee = async () => {
    if (!assignForm.employeeId || !assignForm.roleName.trim() || !selectedProject) return;
    try { const res = await hrmProjectsApi.assignEmployee(selectedProject.id, { employeeId: Number(assignForm.employeeId), roleName: assignForm.roleName.trim(), allocationPercent: Number(assignForm.allocationPercent || 50), startDate: assignForm.startDate, allowOverAllocation: assignForm.allowOverAllocation }); toast({ title: 'Employee assigned', description: res?.overAllocationWarning || undefined }); await refreshSelected(selectedProject.id); }
    catch (err) { toast({ title: 'Assignment blocked', description: hrmError(err), variant: 'destructive' }); }
  };

  const handleAddDocument = async () => {
    if (!docForm.title.trim() || !selectedProject) return;
    try { await hrmProjectsApi.createDocument(selectedProject.id, docForm); setDocForm({ title: '', documentType: 'SRS', externalUrl: '', fileUrl: '', fileName: '' }); toast({ title: 'Document saved' }); await refreshSelected(selectedProject.id); }
    catch (err) { toast({ title: 'Failed', description: hrmError(err), variant: 'destructive' }); }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Projects"
        description="Create and manage projects, budgets, technology stacks, resources, and documents."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={loadAll} disabled={loading}>
              <FontAwesomeIcon icon={faArrowsRotate} className={`mr-1.5 h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button size="sm" onClick={openCreate}>
              <FontAwesomeIcon icon={faPlus} className="mr-1.5 h-3.5 w-3.5" />
              New Project
            </Button>
          </div>
        }
      />

      <HrmNotice error={error} onRetry={loadAll} />

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="relative min-w-[220px] flex-1">
          <FontAwesomeIcon icon={faMagnifyingGlass} className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, code, client..." className="h-9 pl-9 text-xs" />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="h-9 w-44 text-xs">
            <FontAwesomeIcon icon={faFilter} className="mr-1.5 h-3 w-3 text-slate-400" />
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Statuses</SelectItem>
            {Object.keys(STATUS_COLORS).map((st) => <SelectItem key={st} value={st}>{st.replace('_', ' ')}</SelectItem>)}
          </SelectContent>
        </Select>
        <label className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-600">
          <input type="checkbox" checked={includeArchived} onChange={(e) => setIncludeArchived(e.target.checked)} className="rounded" />
          Archived
        </label>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/80">
                <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Project</th>
                <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Client / PM</th>
                <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Tech Stack</th>
                <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Timeline</th>
                <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Progress</th>
                <th className="px-4 py-3 text-right text-[10px] font-semibold uppercase tracking-wider text-slate-500">Budget</th>
                <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Status</th>
                <th className="px-4 py-3 text-right text-[10px] font-semibold uppercase tracking-wider text-slate-500">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={8} className="px-4 py-16 text-center"><span className="inline-flex items-center gap-2 text-xs text-slate-400"><FontAwesomeIcon icon={faArrowsRotate} className="h-3.5 w-3.5 animate-spin" />Loading projects...</span></td></tr>
              ) : projects.length === 0 ? (
                <tr><td colSpan={8} className="px-4 py-16 text-center text-xs text-slate-400">No projects found.</td></tr>
              ) : (
                projects.map((p) => (
                  <tr key={p.id} className="group transition-colors hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{p.name}</div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500">
                        <span className="font-mono">{p.code}</span>
                        <span className="text-slate-300">·</span>
                        <span className={PRIORITY_COLORS[p.priority] || ''}>{p.priority}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-slate-800">{p.clientName || 'Internal'}</div>
                      <div className="text-[11px] text-slate-500">PM: {p.projectManager ? `${p.projectManager.firstName} ${p.projectManager.lastName}` : '—'}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {(p.technologies || []).slice(0, 3).map((pt) => (
                          <span key={pt.id} className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">{pt.technology?.name}</span>
                        ))}
                        {(p.technologies || []).length > 3 && <span className="text-[10px] text-slate-400">+{p.technologies.length - 3}</span>}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[11px] text-slate-600">
                      <div>{formatDate(p.startDate)}</div>
                      <div className="text-slate-400">→ {formatDate(p.expectedEndDate)}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100">
                          <div className="h-full rounded-full bg-slate-900 transition-all duration-500" style={{ width: `${p.progressPercent || 0}%` }} />
                        </div>
                        <span className="text-[11px] font-bold text-slate-700">{p.progressPercent || 0}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="font-semibold text-slate-900">{formatCurrency(p.estimatedBudget || 0)}</div>
                      <div className="text-[11px] text-slate-400">Cost: {formatCurrency(p.actualCost || 0)}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${STATUS_COLORS[p.status] || ''}`}>{p.status.replace('_', ' ')}</span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-0.5">
                        <button type="button" onClick={() => openAssignDrawer(p, 'employees')} className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-emerald-50 hover:text-emerald-700" title="Assign Employees & Teams">
                          <FontAwesomeIcon icon={faUsers} className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" onClick={() => openDetail(p)} className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700" title="Workspace">
                          <FontAwesomeIcon icon={faEye} className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" onClick={() => openEdit(p)} className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700" title="Edit">
                          <FontAwesomeIcon icon={faPen} className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" onClick={() => handleArchiveToggle(p)} className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700" title="Archive">
                          <FontAwesomeIcon icon={faBoxArchive} className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* CREATE / EDIT PROJECT DRAWER */}
      <FormDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        title={editing ? `Edit: ${editing.name}` : 'New Project'}
        description="Configure project metadata, timelines, manager, budget, and repository URLs."
        onSubmit={handleSaveProject}
        submitLabel={saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Project'}
        size="complex"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <DrawerFormField label="Project Name" required>
            <Input required value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} className="h-9 text-xs" />
          </DrawerFormField>
          <DrawerFormField label="Project Code" required>
            <Input required value={form.code} onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))} placeholder="e.g. QB-SUITE" className="h-9 text-xs" />
          </DrawerFormField>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <DrawerFormField label="Client">
            <Input value={form.clientName} onChange={(e) => setForm((p) => ({ ...p, clientName: e.target.value }))} className="h-9 text-xs" />
          </DrawerFormField>
          <DrawerFormField label="Project Type">
            <Input value={form.projectType} onChange={(e) => setForm((p) => ({ ...p, projectType: e.target.value }))} className="h-9 text-xs" />
          </DrawerFormField>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <DrawerFormField label="Priority">
            <Select value={form.priority} onValueChange={(v) => setForm((p) => ({ ...p, priority: v }))}>
              <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>{['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((x) => <SelectItem key={x} value={x}>{x}</SelectItem>)}</SelectContent>
            </Select>
          </DrawerFormField>
          <DrawerFormField label="Status">
            <Select value={form.status} onValueChange={(v) => setForm((p) => ({ ...p, status: v }))}>
              <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>{Object.keys(STATUS_COLORS).map((x) => <SelectItem key={x} value={x}>{x.replace('_', ' ')}</SelectItem>)}</SelectContent>
            </Select>
          </DrawerFormField>
          <DrawerFormField label="Project Manager">
            <Select value={form.projectManagerId || 'NONE'} onValueChange={(v) => setForm((p) => ({ ...p, projectManagerId: v === 'NONE' ? '' : v }))}>
              <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Select PM" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="NONE">Unassigned</SelectItem>
                {employees.map((e) => <SelectItem key={e.id} value={String(e.id)}>{e.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </DrawerFormField>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <DrawerFormField label="Start Date"><Input type="date" value={form.startDate} onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value }))} className="h-9 text-xs" /></DrawerFormField>
          <DrawerFormField label="Expected End"><Input type="date" value={form.expectedEndDate} onChange={(e) => setForm((p) => ({ ...p, expectedEndDate: e.target.value }))} className="h-9 text-xs" /></DrawerFormField>
          <DrawerFormField label="Actual End"><Input type="date" value={form.actualEndDate} onChange={(e) => setForm((p) => ({ ...p, actualEndDate: e.target.value }))} className="h-9 text-xs" /></DrawerFormField>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <DrawerFormField label="Estimated Budget (INR)"><Input type="number" step="0.01" value={form.estimatedBudget} onChange={(e) => setForm((p) => ({ ...p, estimatedBudget: e.target.value }))} className="h-9 text-xs" /></DrawerFormField>
          <DrawerFormField label="Actual Cost Override"><Input type="number" step="0.01" value={form.actualCost} onChange={(e) => setForm((p) => ({ ...p, actualCost: e.target.value }))} className="h-9 text-xs" /></DrawerFormField>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <DrawerFormField label="Repository URL"><Input value={form.repositoryUrl} onChange={(e) => setForm((p) => ({ ...p, repositoryUrl: e.target.value }))} placeholder="https://github.com/..." className="h-9 text-xs" /></DrawerFormField>
          <DrawerFormField label="Docs URL"><Input value={form.documentationUrl} onChange={(e) => setForm((p) => ({ ...p, documentationUrl: e.target.value }))} placeholder="https://..." className="h-9 text-xs" /></DrawerFormField>
        </div>
        <DrawerFormField label="Description"><Textarea rows={3} value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} className="text-xs" /></DrawerFormField>
        <DrawerFormField label="Notes"><Textarea rows={2} value={form.notes} onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))} className="text-xs" /></DrawerFormField>
      </FormDrawer>

      {/* PROJECT WORKSPACE DETAIL DRAWER */}
      <FormDrawer
        open={detailOpen}
        onOpenChange={setDetailOpen}
        title={selectedProject ? `${selectedProject.name} (${selectedProject.code})` : 'Project Workspace'}
        description={selectedProject?.description || 'Manage technology stack, resources, costs, and documents.'}
        onSubmit={(e) => { e.preventDefault(); setDetailOpen(false); }}
        submitLabel="Close"
        size="complex"
      >
        {selectedProject && (
          <div className="space-y-4 text-xs">
            {/* Tabs */}
            <div className="-mx-1 flex flex-wrap gap-1 border-b border-slate-200 pb-2.5">
              {[
                { id: 'overview', label: 'Overview' },
                { id: 'team', label: `Team (${selectedProject.assignments?.length || 0})` },
                { id: 'tasks', label: `Tasks (${projectTasks.length})` },
                { id: 'issues', label: `Issues (${projectIssues.length})` },
                { id: 'resources', label: `Resources (${selectedProject.resourceRequirements?.length || 0})` },
                { id: 'timeline', label: `Timeline (${selectedProject.milestones?.length || 0})` },
                { id: 'expenses', label: 'Expenses' },
                { id: 'docs', label: `Docs (${selectedProject.documents?.length || 0})` },
                { id: 'activity', label: `Activity (${selectedProject.auditLogs?.length || 0})` },
                { id: 'reports', label: 'Reports' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setDetailTab(t.id)}
                  className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                    detailTab === t.id ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* OVERVIEW TAB */}
            {detailTab === 'overview' && (() => {
              const fin = financials?.summary || {
                estimatedBudget: selectedProject.estimatedBudget || 0,
                directProjectExpenses: selectedProject.expenseSummary?.directProjectExpenses || 0,
                allocatedCommonExpenses: selectedProject.expenseSummary?.allocatedCommonExpenses || 0,
                totalProjectExpenses: selectedProject.expenseSummary?.totalExpenses || selectedProject.actualCost || 0,
                remainingBudget: selectedProject.remainingBudget ?? 0,
                budgetUtilizationPercent: selectedProject.estimatedBudget > 0 ? Math.round(((selectedProject.actualCost || 0) / selectedProject.estimatedBudget) * 10000) / 100 : 0,
                actualPaidCost: selectedProject.expenseSummary?.paidExpenses || 0,
                approvedUnpaidCost: selectedProject.expenseSummary?.approvedUnpaidExpenses || 0,
                pendingApprovalAmount: selectedProject.expenseSummary?.pendingExpenses || 0,
              };
              const utilPct = Math.min(100, Math.max(0, fin.budgetUtilizationPercent || 0));
              return (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    {[
                      { label: 'Budget', value: fin.estimatedBudget, currency: true },
                      { label: 'Direct Expenses', value: fin.directProjectExpenses, currency: true },
                      { label: 'Common Alloc.', value: fin.allocatedCommonExpenses, currency: true },
                      { label: 'Total Expenses', value: fin.totalProjectExpenses, currency: true },
                      { label: 'Remaining', value: fin.remainingBudget, currency: true, neg: fin.remainingBudget < 0 },
                      { label: 'Budget Used', value: fin.budgetUtilizationPercent, suffix: '%' },
                    ].map((item) => (
                      <div key={item.label} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{item.label}</div>
                        <div className={`mt-1 text-sm font-bold ${item.neg ? 'text-rose-600' : 'text-slate-900'}`}>
                          {item.currency ? <AnimatedCounter value={item.value} currency /> : <AnimatedCounter value={item.value} decimals={1} suffix="%" />}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="rounded-xl border border-slate-200 p-3.5">
                    <div className="mb-2 flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-slate-700">Budget Utilization</span>
                      <span className="font-bold text-slate-900">{fin.budgetUtilizationPercent}%</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div className={`h-full rounded-full transition-all duration-700 ${fin.budgetUtilizationPercent > 100 ? 'bg-rose-500' : 'bg-slate-900'}`} style={{ width: `${utilPct}%` }} />
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-100 pt-2.5 text-[11px]">
                      <div><span className="text-slate-400">Paid:</span> <strong className="text-slate-900"><AnimatedCounter value={fin.actualPaidCost} currency /></strong></div>
                      <div><span className="text-slate-400">Approved:</span> <strong className="text-slate-900"><AnimatedCounter value={fin.approvedUnpaidCost} currency /></strong></div>
                      <div><span className="text-slate-400">Pending:</span> <strong className="text-amber-700"><AnimatedCounter value={fin.pendingApprovalAmount} currency /></strong></div>
                    </div>
                  </div>

                  {financials?.monthlyExpenseTrend?.length > 0 && (
                    <div className="rounded-xl border border-slate-200 p-3.5">
                      <div className="mb-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Direct vs Common Expense Trend</div>
                      <div className="h-44 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={financials.monthlyExpenseTrend}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                            <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                            <YAxis tick={{ fontSize: 10 }} />
                            <Tooltip formatter={(val) => formatCurrency(val)} contentStyle={{ fontSize: 12, borderRadius: 12, border: '1px solid #e2e8f0' }} />
                            <Legend wrapperStyle={{ fontSize: 10 }} />
                            <Bar dataKey="direct" name="Direct" fill="#0f172a" radius={[3, 3, 0, 0]} isAnimationActive animationDuration={800} />
                            <Bar dataKey="common" name="Common" fill="#3b82f6" radius={[3, 3, 0, 0]} isAnimationActive animationDuration={800} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  )}

                  {(selectedProject.repositoryUrl || selectedProject.documentationUrl) && (
                    <div className="flex flex-wrap gap-3 text-[11px]">
                      {selectedProject.repositoryUrl && <a href={selectedProject.repositoryUrl} target="_blank" rel="noreferrer" className="font-medium text-slate-700 underline decoration-slate-300 underline-offset-2 hover:text-slate-900">Repository</a>}
                      {selectedProject.documentationUrl && <a href={selectedProject.documentationUrl} target="_blank" rel="noreferrer" className="font-medium text-slate-700 underline decoration-slate-300 underline-offset-2 hover:text-slate-900">Documentation</a>}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* TEAM TAB */}
            {detailTab === 'team' && (
              <div className="space-y-5">
                {/* Assigned Teams Section */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-slate-900">
                        Assigned Teams ({selectedProject.projectTeams?.length || 0})
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Teams linked to this project. Eligible active Development members are synced into project resources.
                      </div>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => openAssignDrawer(selectedProject, 'teams')}
                    >
                      + Assign Teams
                    </Button>
                  </div>
                  {(selectedProject.projectTeams || []).length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-[11px] text-slate-400">
                      No teams assigned to this project yet.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {(selectedProject.projectTeams || []).map((pt) => {
                        const team = pt.team;
                        const members = team?.members || [];
                        return (
                          <div
                            key={pt.id}
                            className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm space-y-2.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="font-semibold text-slate-900">{team?.name || 'Team'}</div>
                                <div className="text-[11px] text-slate-500">
                                  Lead: {team?.leader ? `${team.leader.firstName} ${team.leader.lastName}` : 'Unassigned'} · {members.length} member(s)
                                </div>
                                <div className="text-[10px] text-slate-400">
                                  Assigned: {formatDate(pt.assignedAt)}
                                </div>
                              </div>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                className="h-7 px-2 text-[11px] text-rose-600 hover:bg-rose-50"
                                onClick={async () => {
                                  if (!window.confirm(`Remove team "${team?.name}" from ${selectedProject.name}?`)) return;
                                  try {
                                    await hrmProjectsApi.removeTeamFromProject(selectedProject.id, pt.teamId);
                                    toast({ title: 'Team removed from project' });
                                    await refreshSelected(selectedProject.id);
                                    await loadAll();
                                  } catch (err) {
                                    toast({ title: 'Failed', description: hrmError(err), variant: 'destructive' });
                                  }
                                }}
                              >
                                Remove
                              </Button>
                            </div>
                            {members.length > 0 && (
                              <div className="flex flex-wrap gap-1 pt-1 border-t border-slate-100">
                                {members.map((m) => (
                                  <span
                                    key={m.id}
                                    className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-700"
                                  >
                                    {m.employee ? `${m.employee.firstName} ${m.employee.lastName}` : `Emp #${m.employeeId}`}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Assigned Employees Section */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-slate-900">
                        Assigned Employees ({selectedProject.assignments?.length || 0})
                      </div>
                      <div className="text-[11px] text-slate-500">Active Development Department employees assigned to this project.</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button type="button" size="sm" variant="outline" onClick={() => setShowAssignmentHistory((v) => !v)}>
                        {showAssignmentHistory ? 'Active Only' : `History (${projectAssignmentHistory.length})`}
                      </Button>
                      <Button type="button" size="sm" onClick={() => openAssignDrawer(selectedProject, 'employees')}>+ Assign Employees</Button>
                    </div>
                  </div>
                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-100 bg-slate-50/80">
                          <th className="px-3 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Employee</th>
                          <th className="px-3 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Designation / Team</th>
                          <th className="px-3 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Role</th>
                          <th className="px-3 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Alloc.</th>
                          <th className="px-3 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Dates</th>
                          <th className="px-3 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Status</th>
                          <th className="px-3 py-2.5 text-right text-[10px] font-semibold uppercase tracking-wider text-slate-500">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(showAssignmentHistory ? projectAssignmentHistory : selectedProject.assignments || []).length === 0 ? (
                          <tr><td colSpan={7} className="px-3 py-10 text-center text-slate-400">No employees assigned yet.</td></tr>
                        ) : (
                          (showAssignmentHistory ? projectAssignmentHistory : selectedProject.assignments || []).map((a) => {
                            const matchedTeams = (selectedProject.projectTeams || [])
                              .filter(
                                (pt) =>
                                  pt.team?.leaderId === a.employeeId ||
                                  (pt.team?.members || []).some((m) => m.employeeId === a.employeeId),
                              )
                              .map((pt) => pt.team?.name)
                              .filter(Boolean);
                            const teamLabels = Array.from(
                              new Set([
                                ...(a.sourceTeam?.name ? [a.sourceTeam.name] : []),
                                ...matchedTeams,
                              ]),
                            );
                            const empFullName = `${a.employee?.firstName || ''} ${a.employee?.lastName || ''}`.trim() || 'Employee';
                            const avatarUrl = a.employee?.user?.avatar;
                            return (
                              <tr key={a.id} className="hover:bg-slate-50/60">
                                <td className="px-3 py-2.5">
                                  <div className="flex items-center gap-2.5">
                                    {avatarUrl ? (
                                      <img src={avatarUrl} alt={empFullName} className="h-7 w-7 rounded-full border border-slate-200 object-cover" />
                                    ) : (
                                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-[10px] font-bold text-emerald-700 border border-emerald-200">
                                        {empFullName.split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase()}
                                      </div>
                                    )}
                                    <div>
                                      <div className="font-semibold text-slate-900">{empFullName}</div>
                                      <div className="text-[11px] text-slate-400">{a.employee?.employeeCode || `EMP-${a.employeeId}`}</div>
                                    </div>
                                  </div>
                                </td>
                                <td className="px-3 py-2.5">
                                  <div className="text-slate-700">{a.employee?.designation?.name || '—'}</div>
                                  <div className="mt-0.5 flex flex-wrap gap-1">
                                    {teamLabels.length > 0 ? (
                                      teamLabels.map((tn) => (
                                        <span key={tn} className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-medium text-indigo-700 border border-indigo-100">
                                          {tn}
                                        </span>
                                      ))
                                    ) : (
                                      <span className="text-[11px] text-slate-400">Individual</span>
                                    )}
                                  </div>
                                </td>
                                <td className="px-3 py-2.5">
                                  {editingMemberId === a.id ? (
                                    <Input value={memberEditForm.roleName} onChange={(e) => setMemberEditForm((p) => ({ ...p, roleName: e.target.value }))} className="h-7 w-36 text-xs" />
                                  ) : (
                                    <span className="font-medium text-slate-800">{a.roleName}</span>
                                  )}
                                </td>
                                <td className="px-3 py-2.5">
                                  {editingMemberId === a.id ? (
                                    <Input type="number" min="5" max="100" value={memberEditForm.allocationPercent} onChange={(e) => setMemberEditForm((p) => ({ ...p, allocationPercent: e.target.value }))} className="h-7 w-20 text-xs" />
                                  ) : (
                                    <span className="font-bold text-slate-700">{a.allocationPercent}%</span>
                                  )}
                                </td>
                                <td className="px-3 py-2.5 text-[11px] text-slate-500">
                                  <div>{formatDate(a.startDate)}</div>
                                  <div>{a.endDate ? formatDate(a.endDate) : 'Ongoing'}</div>
                                </td>
                                <td className="px-3 py-2.5">
                                  <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${a.isActive ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-slate-200 bg-slate-100 text-slate-500'}`}>{a.isActive ? 'Active' : 'Removed'}</span>
                                </td>
                                <td className="px-3 py-2.5 text-right space-x-1">
                                  {a.isActive && (
                                    editingMemberId === a.id ? (
                                      <>
                                        <Button type="button" size="sm" className="h-7 px-2 text-[11px]" onClick={async () => {
                                          try { await hrmProjectsApi.updateAssignment(a.id, { roleName: memberEditForm.roleName.trim(), allocationPercent: Number(memberEditForm.allocationPercent) }); toast({ title: 'Updated' }); setEditingMemberId(null); await refreshSelected(selectedProject.id); }
                                          catch (err) { toast({ title: 'Failed', description: hrmError(err), variant: 'destructive' }); }
                                        }}>Save</Button>
                                        <Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-[11px]" onClick={() => setEditingMemberId(null)}>Cancel</Button>
                                      </>
                                    ) : (
                                      <>
                                        <Button type="button" size="sm" variant="outline" className="h-7 px-2 text-[11px]" onClick={() => { setEditingMemberId(a.id); setMemberEditForm({ roleName: a.roleName || 'Developer', allocationPercent: String(a.allocationPercent || 50) }); }}>Edit</Button>
                                        <Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-[11px] text-rose-600" onClick={async () => {
                                          if (!window.confirm(`Remove ${empFullName} from ${selectedProject.name}?`)) return;
                                          await hrmProjectsApi.removeAssignment(a.id); toast({ title: 'Removed from project' }); await refreshSelected(selectedProject.id); await loadAll();
                                        }}>Remove</Button>
                                      </>
                                    )
                                  )}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TASKS TAB */}
            {detailTab === 'tasks' && (() => {
              const now = Date.now();
              const stats = { total: projectTasks.length, todo: projectTasks.filter((t) => t.status === 'TODO' || t.status === 'ASSIGNED').length, inProgress: projectTasks.filter((t) => t.status === 'IN_PROGRESS').length, inReview: projectTasks.filter((t) => t.status === 'IN_REVIEW' || t.status === 'CODE_REVIEW').length, testing: projectTasks.filter((t) => t.status === 'TESTING').length, completed: projectTasks.filter((t) => t.status === 'COMPLETED').length, blocked: projectTasks.filter((t) => t.status === 'BLOCKED').length, overdue: projectTasks.filter((t) => t.dueDate && t.status !== 'COMPLETED' && new Date(t.dueDate).getTime() < now).length };
              const assignedMembers = (selectedProject.assignments || []).filter((a) => a.isActive && a.employee);
              const filteredTasks = projectTasks.filter((t) => { if (taskFilter.status !== 'ALL' && t.status !== taskFilter.status) return false; if (taskFilter.priority !== 'ALL' && t.priority !== taskFilter.priority) return false; if (taskFilter.employeeId !== 'ALL' && String(t.assignedEmployeeId || '') !== taskFilter.employeeId) return false; if (taskFilter.search.trim()) { const q = taskFilter.search.trim().toLowerCase(); if (!String(t.title || '').toLowerCase().includes(q) && !String(t.description || '').toLowerCase().includes(q)) return false; } return true; }).sort((a, b) => { if (taskFilter.sortBy === 'createdAt') return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(); if (taskFilter.sortBy === 'priority') { const rank = { CRITICAL: 4, URGENT: 4, HIGH: 3, MEDIUM: 2, LOW: 1 }; return (rank[b.priority] || 0) - (rank[a.priority] || 0); } return (a.dueDate ? new Date(a.dueDate).getTime() : Infinity) - (b.dueDate ? new Date(b.dueDate).getTime() : Infinity); });
              const pageSize = 8;
              const totalPages = Math.max(1, Math.ceil(filteredTasks.length / pageSize));
              const currentPage = Math.min(taskFilter.page, totalPages);
              const pagedTasks = filteredTasks.slice((currentPage - 1) * pageSize, currentPage * pageSize);
              return (
                <div className="space-y-4">
                  <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                    {[['Total', stats.total], ['To Do', stats.todo], ['Progress', stats.inProgress], ['Review', stats.inReview], ['Testing', stats.testing], ['Done', stats.completed], ['Blocked', stats.blocked], ['Overdue', stats.overdue]].map(([label, val]) => (
                      <div key={label} className="rounded-lg border border-slate-200 bg-slate-50/60 px-2 py-1.5 text-center">
                        <div className="text-sm font-bold text-slate-900">{val}</div>
                        <div className="text-[9px] font-medium text-slate-400">{label}</div>
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Input value={taskFilter.search} onChange={(e) => setTaskFilter((p) => ({ ...p, search: e.target.value, page: 1 }))} placeholder="Search..." className="h-8 w-36 text-xs" />
                      <Select value={taskFilter.status} onValueChange={(v) => setTaskFilter((p) => ({ ...p, status: v, page: 1 }))}><SelectTrigger className="h-8 w-32 text-xs"><SelectValue placeholder="Status" /></SelectTrigger><SelectContent><SelectItem value="ALL">All</SelectItem>{['TODO', 'ASSIGNED', 'IN_PROGRESS', 'IN_REVIEW', 'TESTING', 'COMPLETED', 'BLOCKED'].map((s) => <SelectItem key={s} value={s}>{s.replace(/_/g, ' ')}</SelectItem>)}</SelectContent></Select>
                      <Select value={taskFilter.priority} onValueChange={(v) => setTaskFilter((p) => ({ ...p, priority: v, page: 1 }))}><SelectTrigger className="h-8 w-28 text-xs"><SelectValue placeholder="Priority" /></SelectTrigger><SelectContent><SelectItem value="ALL">All</SelectItem>{['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((pr) => <SelectItem key={pr} value={pr}>{pr}</SelectItem>)}</SelectContent></Select>
                      <Select value={taskFilter.employeeId} onValueChange={(v) => setTaskFilter((p) => ({ ...p, employeeId: v, page: 1 }))}><SelectTrigger className="h-8 w-36 text-xs"><SelectValue placeholder="All Members" /></SelectTrigger><SelectContent><SelectItem value="ALL">All Members</SelectItem>{assignedMembers.map((a) => <SelectItem key={a.employeeId} value={String(a.employeeId)}>{a.employee.firstName} {a.employee.lastName}</SelectItem>)}</SelectContent></Select>
                      <Select value={taskFilter.sortBy} onValueChange={(v) => setTaskFilter((p) => ({ ...p, sortBy: v }))}><SelectTrigger className="h-8 w-28 text-xs"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="dueDate">Due Date</SelectItem><SelectItem value="priority">Priority</SelectItem><SelectItem value="createdAt">Newest</SelectItem></SelectContent></Select>
                    </div>
                    <Button type="button" size="sm" onClick={() => setTaskFormOpen((v) => !v)}>{taskFormOpen ? 'Cancel' : '+ Task'}</Button>
                  </div>

                  {taskFormOpen && (
                    <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-3">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Create Task for {selectedProject.code}</div>
                      {assignedMembers.length === 0 && <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">No employees assigned. Add team members first.</div>}
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <Input value={projectTaskForm.title} onChange={(e) => setProjectTaskForm((p) => ({ ...p, title: e.target.value }))} placeholder="Task title *" className="h-8 text-xs" />
                        <Select value={projectTaskForm.assignedEmployeeId || 'NONE'} onValueChange={(v) => setProjectTaskForm((p) => ({ ...p, assignedEmployeeId: v === 'NONE' ? '' : v }))}><SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Assign to member" /></SelectTrigger><SelectContent><SelectItem value="NONE">Unassigned</SelectItem>{assignedMembers.map((a) => <SelectItem key={a.employeeId} value={String(a.employeeId)}>{a.employee.firstName} {a.employee.lastName} ({a.roleName})</SelectItem>)}</SelectContent></Select>
                      </div>
                      <Input value={projectTaskForm.description} onChange={(e) => setProjectTaskForm((p) => ({ ...p, description: e.target.value }))} placeholder="Description..." className="h-8 text-xs" />
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                        <Select value={projectTaskForm.priority} onValueChange={(v) => setProjectTaskForm((p) => ({ ...p, priority: v }))}><SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger><SelectContent>{['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((pr) => <SelectItem key={pr} value={pr}>{pr}</SelectItem>)}</SelectContent></Select>
                        <Select value={projectTaskForm.taskType} onValueChange={(v) => setProjectTaskForm((p) => ({ ...p, taskType: v }))}><SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger><SelectContent>{['BACKEND_DEVELOPMENT', 'FRONTEND_DEVELOPMENT', 'MOBILE_DEVELOPMENT', 'UI_UX', 'QA_TESTING', 'DEVOPS', 'BUG_FIX', 'RESEARCH'].map((tt) => <SelectItem key={tt} value={tt}>{tt.replace(/_/g, ' ')}</SelectItem>)}</SelectContent></Select>
                        <Input type="date" value={projectTaskForm.startDate} onChange={(e) => setProjectTaskForm((p) => ({ ...p, startDate: e.target.value }))} className="h-8 text-xs" />
                        <Input type="date" value={projectTaskForm.dueDate} onChange={(e) => setProjectTaskForm((p) => ({ ...p, dueDate: e.target.value }))} className="h-8 text-xs" />
                        <Input type="number" step="0.5" min="0" value={projectTaskForm.estimatedHours} onChange={(e) => setProjectTaskForm((p) => ({ ...p, estimatedHours: e.target.value }))} placeholder="Est. hrs" className="h-8 text-xs" />
                      </div>
                      <Button type="button" size="sm" onClick={async () => {
                        if (!projectTaskForm.title.trim()) { toast({ title: 'Title required', variant: 'destructive' }); return; }
                        try { await hrmProjectsApi.createTask({ projectId: selectedProject.id, title: projectTaskForm.title.trim(), description: projectTaskForm.description.trim() || undefined, assignedEmployeeId: projectTaskForm.assignedEmployeeId ? Number(projectTaskForm.assignedEmployeeId) : undefined, priority: projectTaskForm.priority, taskType: projectTaskForm.taskType, startDate: projectTaskForm.startDate || undefined, dueDate: projectTaskForm.dueDate || undefined, estimatedHours: projectTaskForm.estimatedHours ? Number(projectTaskForm.estimatedHours) : undefined, requireProjectMembership: true }); toast({ title: 'Task created' }); setProjectTaskForm({ title: '', description: '', assignedEmployeeId: '', priority: 'MEDIUM', taskType: 'BACKEND_DEVELOPMENT', startDate: toInputDate(new Date()), dueDate: '', estimatedHours: '' }); setTaskFormOpen(false); await refreshSelected(selectedProject.id); }
                        catch (err) { toast({ title: 'Failed', description: hrmError(err), variant: 'destructive' }); }
                      }}>Save Task</Button>
                    </div>
                  )}

                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full text-left text-xs">
                      <thead><tr className="border-b border-slate-100 bg-slate-50/80"><th className="px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Task</th><th className="px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Assigned</th><th className="px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Priority</th><th className="px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Status</th><th className="px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Dates</th></tr></thead>
                      <tbody className="divide-y divide-slate-100">
                        {tasksLoading ? (
                          <tr><td colSpan={5} className="px-3 py-10 text-center text-slate-400">Loading...</td></tr>
                        ) : pagedTasks.length === 0 ? (
                          <tr><td colSpan={5} className="px-3 py-10 text-center text-slate-400">No tasks match.</td></tr>
                        ) : pagedTasks.map((t) => (
                          <tr key={t.id} className="hover:bg-slate-50/60">
                            <td className="px-3 py-2">
                              <div className="font-semibold text-slate-900">#{t.id} · {t.title}</div>
                              <div className="text-[10px] text-slate-400">{t.source === 'DEV_APP' ? 'Dev App' : 'Admin'} · {formatDate(t.createdAt)}</div>
                            </td>
                            <td className="px-3 py-2">{t.assignedEmployee ? `${t.assignedEmployee.firstName} ${t.assignedEmployee.lastName}` : <span className="text-slate-400">—</span>}</td>
                            <td className="px-3 py-2"><span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">{t.priority}</span></td>
                            <td className="px-3 py-2">
                              <Select value={t.status} onValueChange={async (val) => { try { await hrmProjectsApi.updateTask(t.id, { status: val }); toast({ title: `Task #${t.id} updated` }); await refreshSelected(selectedProject.id); } catch (err) { toast({ title: 'Failed', description: hrmError(err), variant: 'destructive' }); } }}>
                                <SelectTrigger className="h-7 w-32 text-[11px]"><SelectValue /></SelectTrigger>
                                <SelectContent>{['TODO', 'ASSIGNED', 'IN_PROGRESS', 'IN_REVIEW', 'TESTING', 'COMPLETED', 'BLOCKED'].map((s) => <SelectItem key={s} value={s}>{s.replace(/_/g, ' ')}</SelectItem>)}</SelectContent>
                              </Select>
                            </td>
                            <td className="px-3 py-2 text-[11px] text-slate-500"><div>{t.startDate ? formatDate(t.startDate) : '—'}</div><div>→ {t.dueDate ? formatDate(t.dueDate) : '—'}</div></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {totalPages > 1 && (
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>Page {currentPage}/{totalPages} ({filteredTasks.length} tasks)</span>
                      <div className="space-x-1.5">
                        <Button type="button" size="sm" variant="outline" disabled={currentPage <= 1} onClick={() => setTaskFilter((p) => ({ ...p, page: currentPage - 1 }))}>Prev</Button>
                        <Button type="button" size="sm" variant="outline" disabled={currentPage >= totalPages} onClick={() => setTaskFilter((p) => ({ ...p, page: currentPage + 1 }))}>Next</Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* TIMELINE TAB */}
            {detailTab === 'timeline' && (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2.5 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                  <div><span className="text-[10px] font-semibold uppercase text-slate-400">Start</span><div className="mt-0.5 font-semibold text-slate-900">{formatDate(selectedProject.startDate)}</div></div>
                  <div><span className="text-[10px] font-semibold uppercase text-slate-400">Expected End</span><div className="mt-0.5 font-semibold text-slate-900">{formatDate(selectedProject.expectedEndDate)}</div></div>
                  <div><span className="text-[10px] font-semibold uppercase text-slate-400">Progress</span><div className="mt-0.5 font-bold text-slate-900">{selectedProject.progressPercent || 0}%</div></div>
                </div>
                {(selectedProject.milestones || []).length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-[11px] text-slate-400">No milestones recorded.</div>
                ) : (selectedProject.milestones || []).map((m) => (
                  <div key={m.id} className="flex items-center justify-between rounded-xl border border-slate-200 p-3">
                    <div><div className="font-semibold text-slate-900">{m.title}</div><div className="text-[11px] text-slate-500">Due: {formatDate(m.dueDate)}</div></div>
                    <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700">{m.status}</span>
                  </div>
                ))}
              </div>
            )}

            {/* ACTIVITY TAB */}
            {detailTab === 'activity' && (
              <div className="space-y-2">
                {(selectedProject.auditLogs || []).length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-[11px] text-slate-400">No activity yet.</div>
                ) : (selectedProject.auditLogs || []).map((log) => (
                  <div key={log.id} className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/40 px-3 py-2.5">
                    <div><div className="font-medium text-slate-800">{log.action.replace(/_/g, ' ')}</div><div className="text-[11px] text-slate-400">By {log.actorLabel || 'System'}</div></div>
                    <div className="text-[10px] text-slate-400">{formatDate(log.createdAt)}</div>
                  </div>
                ))}
              </div>
            )}

            {/* REPORTS TAB */}
            {detailTab === 'reports' && (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {[
                  { label: 'Progress', value: `${selectedProject.progressPercent || 0}%`, highlight: true },
                  { label: 'Team Members', value: selectedProject.assignments?.length || 0 },
                  { label: 'Total Tasks', value: projectTasks.length },
                  { label: 'Open Issues', value: projectIssues.filter((i) => i.status !== 'CLOSED' && i.status !== 'FIXED').length, negative: true },
                  { label: 'Total Expenses', value: formatCurrency(selectedProject.expenseSummary?.totalExpenses || 0) },
                  { label: 'Remaining', value: formatCurrency(selectedProject.remainingBudget || 0) },
                ].map((item) => (
                  <div key={item.label} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{item.label}</div>
                    <div className={`mt-1 text-lg font-bold ${item.negative ? 'text-rose-600' : item.highlight ? 'text-emerald-700' : 'text-slate-900'}`}>{item.value}</div>
                  </div>
                ))}
              </div>
            )}

            {/* EXPENSES TAB */}
            {detailTab === 'expenses' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-2">
                    <Input type="date" value={expFilter.dateFrom} onChange={(e) => { const next = { ...expFilter, dateFrom: e.target.value }; setExpFilter(next); loadProjectFinancials(selectedProject.id, next); }} className="h-8 w-36 text-xs" />
                    <Input type="date" value={expFilter.dateTo} onChange={(e) => { const next = { ...expFilter, dateTo: e.target.value }; setExpFilter(next); loadProjectFinancials(selectedProject.id, next); }} className="h-8 w-36 text-xs" />
                    <Select value={expFilter.status} onValueChange={(v) => { const next = { ...expFilter, status: v }; setExpFilter(next); loadProjectFinancials(selectedProject.id, next); }}><SelectTrigger className="h-8 w-36 text-xs"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="ALL">All</SelectItem><SelectItem value="PENDING_APPROVAL">Pending</SelectItem><SelectItem value="APPROVED">Approved</SelectItem><SelectItem value="PAID">Paid</SelectItem></SelectContent></Select>
                  </div>
                  <Link href="/admin/hrm/office-expenses"><Button type="button" size="sm" variant="outline" className="h-8 text-xs">Office Expenses</Button></Link>
                </div>
                <div className="rounded-xl border border-slate-200 p-3.5">
                  <div className="mb-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Direct Project Expenses ({financials?.directExpenses?.length || 0})</div>
                  {(financials?.directExpenses || []).length === 0 ? <div className="py-4 text-center text-[11px] text-slate-400">No direct expenses.</div> : (
                    <div className="space-y-2">{financials.directExpenses.map((e) => (
                      <div key={e.id} className="flex items-center justify-between border-b border-slate-100 pb-2">
                        <div><div className="font-medium text-slate-900">{e.title}</div><div className="text-[10px] text-slate-400">{e.category?.name} · {e.expenseType} · {e.status} · {formatDate(e.expenseDate)}</div></div>
                        <div className="font-bold text-slate-900">{formatCurrency(e.paidAmount ?? e.amount)}</div>
                      </div>
                    ))}</div>
                  )}
                </div>
                <div className="rounded-xl border border-slate-200 p-3.5">
                  <div className="mb-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Common Allocations ({financials?.commonAllocations?.length || 0})</div>
                  {(financials?.commonAllocations || []).length === 0 ? <div className="py-4 text-center text-[11px] text-slate-400">No common allocations.</div> : (
                    <div className="space-y-2">{financials.commonAllocations.map((a) => (
                      <div key={a.id} className="flex items-center justify-between border-b border-slate-100 pb-2">
                        <div><div className="font-medium text-slate-900">{a.expense?.title}</div><div className="text-[10px] text-slate-400">{a.expense?.allocationMethod} · {a.allocationPercent ?? 0}% of {formatCurrency(a.expense?.amount || 0)} · {a.expense?.status}</div></div>
                        <div className="font-bold text-blue-700">{formatCurrency(a.allocatedAmount)}</div>
                      </div>
                    ))}</div>
                  )}
                </div>
              </div>
            )}

            {/* TECH TAB */}
            {detailTab === 'tech' && (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  {(selectedProject.technologies || []).map((pt) => (
                    <span key={pt.id} className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-slate-700 shadow-sm">
                      <FontAwesomeIcon icon={faCode} className="h-3 w-3 text-slate-400" />
                      {pt.technology?.name} <span className="text-[10px] text-slate-400">({pt.technology?.category})</span>
                      <button type="button" onClick={async () => { await hrmProjectsApi.removeProjectTechnology(selectedProject.id, pt.technologyId); await refreshSelected(selectedProject.id); }} className="text-rose-400 hover:text-rose-600">×</button>
                    </span>
                  ))}
                </div>
                <div className="grid grid-cols-1 gap-2 rounded-xl border border-slate-200 p-3.5 sm:grid-cols-3">
                  <Select value={newTechId} onValueChange={setNewTechId}><SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select technology" /></SelectTrigger><SelectContent>{technologies.map((t) => <SelectItem key={t.id} value={String(t.id)}>{t.name} ({t.category})</SelectItem>)}</SelectContent></Select>
                  <Select value={newTechProf} onValueChange={setNewTechProf}><SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger><SelectContent>{['BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'EXPERT'].map((l) => <SelectItem key={l} value={l}>{l}</SelectItem>)}</SelectContent></Select>
                  <Button type="button" size="sm" onClick={handleAddTech}>Add Technology</Button>
                </div>
                <div className="grid grid-cols-1 gap-2 rounded-xl border border-slate-200 p-3.5 sm:grid-cols-3">
                  <Input value={customTechName} onChange={(e) => setCustomTechName(e.target.value)} placeholder="New technology name..." className="h-8 text-xs" />
                  <Select value={customTechCat} onValueChange={setCustomTechCat}><SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger><SelectContent>{['FRONTEND', 'BACKEND', 'MOBILE', 'DATABASE', 'DEVOPS', 'CLOUD', 'TESTING', 'INTEGRATIONS'].map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select>
                  <Button type="button" variant="outline" size="sm" onClick={handleCreateCustomTech}>Create & Add</Button>
                </div>
              </div>
            )}

            {/* RESOURCES TAB */}
            {detailTab === 'resources' && (
              <div className="space-y-4">
                <div className="rounded-xl border border-slate-200 p-3.5">
                  <div className="mb-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Resource Plan</div>
                  {(selectedProject.resourceRequirements || []).map((req) => (
                    <div key={req.id} className="mb-2 flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2.5">
                      <div>
                        <div className="font-semibold text-slate-900">{req.roleName}</div>
                        <div className="text-[11px] text-slate-500">Required: {req.requiredCount} · Assigned: {req.assignedCount ?? 0}{req.shortage > 0 && <span className="ml-2 font-semibold text-rose-600">({req.shortage} open)</span>}</div>
                      </div>
                      <button type="button" onClick={async () => { await hrmProjectsApi.deleteResourceRequirement(req.id); await refreshSelected(selectedProject.id); }} className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600"><FontAwesomeIcon icon={faTrash} className="h-3 w-3" /></button>
                    </div>
                  ))}
                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-4">
                    <Input value={reqForm.roleName} onChange={(e) => setReqForm((p) => ({ ...p, roleName: e.target.value }))} placeholder="Role (e.g. Flutter Dev)" className="h-8 text-xs" />
                    <Input type="number" min="1" value={reqForm.requiredCount} onChange={(e) => setReqForm((p) => ({ ...p, requiredCount: e.target.value }))} placeholder="Count" className="h-8 text-xs" />
                    <Input value={reqForm.requiredSkills} onChange={(e) => setReqForm((p) => ({ ...p, requiredSkills: e.target.value }))} placeholder="Skills (comma sep)" className="h-8 text-xs" />
                    <Button type="button" size="sm" onClick={handleAddRequirement}>Add Role</Button>
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 p-3.5">
                  <div className="mb-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Assign Employee</div>
                  {(selectedProject.assignments || []).map((a) => (
                    <div key={a.id} className="mb-2 flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2.5">
                      <div><div className="font-semibold text-slate-900">{a.employee?.firstName} {a.employee?.lastName} — {a.roleName}</div><div className="text-[11px] text-slate-500">Allocation: {a.allocationPercent}%</div></div>
                      <Button type="button" variant="ghost" size="sm" onClick={async () => { await hrmProjectsApi.removeAssignment(a.id); await refreshSelected(selectedProject.id); }}>Remove</Button>
                    </div>
                  ))}
                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-4">
                    <Select value={assignForm.employeeId} onValueChange={(v) => setAssignForm((p) => ({ ...p, employeeId: v }))}><SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Employee" /></SelectTrigger><SelectContent>{employees.map((e) => <SelectItem key={e.id} value={String(e.id)}>{e.name} ({e.availablePercent}% free)</SelectItem>)}</SelectContent></Select>
                    <Input value={assignForm.roleName} onChange={(e) => setAssignForm((p) => ({ ...p, roleName: e.target.value }))} placeholder="Role" className="h-8 text-xs" />
                    <Input type="number" min="5" max="100" value={assignForm.allocationPercent} onChange={(e) => setAssignForm((p) => ({ ...p, allocationPercent: e.target.value }))} placeholder="Alloc %" className="h-8 text-xs" />
                    <Button type="button" size="sm" onClick={handleAssignEmployee}>Assign</Button>
                  </div>
                  <label className="mt-2 flex items-center gap-2 text-[11px] text-slate-500"><input type="checkbox" checked={assignForm.allowOverAllocation} onChange={(e) => setAssignForm((p) => ({ ...p, allowOverAllocation: e.target.checked }))} className="rounded" />Allow over-allocation</label>
                </div>
              </div>
            )}

            {/* DOCS TAB */}
            {detailTab === 'docs' && (
              <div className="space-y-3">
                {(selectedProject.documents || []).map((doc) => (
                  <div key={doc.id} className="flex items-center justify-between rounded-xl border border-slate-200 p-3">
                    <div>
                      <div className="font-semibold text-slate-900">{doc.title}</div>
                      <div className="text-[11px] text-slate-400">{doc.documentType}</div>
                      {(doc.fileUrl || doc.externalUrl) && <a href={doc.fileUrl || doc.externalUrl} target="_blank" rel="noreferrer" className="text-[11px] font-medium text-slate-700 underline decoration-slate-300 underline-offset-2">Open</a>}
                    </div>
                    <button type="button" onClick={async () => { await hrmProjectsApi.deleteDocument(doc.id); await refreshSelected(selectedProject.id); }} className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600"><FontAwesomeIcon icon={faTrash} className="h-3 w-3" /></button>
                  </div>
                ))}
                <div className="grid grid-cols-1 gap-2 rounded-xl border border-slate-200 p-3.5 sm:grid-cols-3">
                  <Input value={docForm.title} onChange={(e) => setDocForm((p) => ({ ...p, title: e.target.value }))} placeholder="Document title" className="h-8 text-xs" />
                  <Select value={docForm.documentType} onValueChange={(v) => setDocForm((p) => ({ ...p, documentType: v }))}><SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger><SelectContent>{['REQUIREMENTS', 'SRS', 'API_DOCS', 'ARCHITECTURE', 'DESIGN', 'TEST_REPORT', 'CLIENT_APPROVAL', 'OTHER'].map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent></Select>
                  <Input value={docForm.externalUrl} onChange={(e) => setDocForm((p) => ({ ...p, externalUrl: e.target.value }))} placeholder="Link URL" className="h-8 text-xs" />
                  <Input type="file" onChange={async (e) => { const file = e.target.files?.[0]; if (!file) return; const up = await hrmProjectsApi.uploadAttachment(file); setDocForm((p) => ({ ...p, fileUrl: up.url, fileName: up.fileName })); toast({ title: 'Uploaded', description: up.fileName }); }} className="h-8 text-xs sm:col-span-2" />
                  <Button type="button" size="sm" onClick={handleAddDocument}>Save Document</Button>
                </div>
              </div>
            )}

            {/* DEADLINES TAB */}
            {detailTab === 'deadlines' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-slate-200 bg-slate-50/60 p-3 sm:grid-cols-3">
                  <div><span className="text-[10px] font-semibold uppercase text-slate-400">Start</span><div className="mt-0.5 font-semibold text-slate-900">{formatDate(selectedProject.startDate)}</div></div>
                  <div><span className="text-[10px] font-semibold uppercase text-slate-400">Original End</span><div className="mt-0.5 font-semibold text-slate-900">{formatDate(selectedProject.originalExpectedEndDate || selectedProject.expectedEndDate)}</div></div>
                  <div><span className="text-[10px] font-semibold uppercase text-slate-400">Revised End</span><div className="mt-0.5 font-semibold text-slate-900">{formatDate(selectedProject.revisedEndDate)}</div></div>
                  <div><span className="text-[10px] font-semibold uppercase text-slate-400">Actual</span><div className="mt-0.5 font-semibold text-slate-900">{formatDate(selectedProject.actualEndDate)}</div></div>
                  <div><span className="text-[10px] font-semibold uppercase text-slate-400">Status</span><div className={`mt-0.5 font-bold ${selectedProject.deadlineMeta?.isOverdue ? 'text-rose-600' : 'text-emerald-700'}`}>{selectedProject.deadlineMeta?.alertLabel || '—'}</div></div>
                  {selectedProject.delayReason && <div className="col-span-2 sm:col-span-3 text-rose-600"><strong>Delay:</strong> {selectedProject.delayReason}</div>}
                </div>

                <div className="rounded-xl border border-slate-200 p-3.5 space-y-2">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Extend Deadline</div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <Input type="date" value={extendForm.newEndDate} onChange={(e) => setExtendForm((p) => ({ ...p, newEndDate: e.target.value }))} className="h-8 text-xs" />
                    <Input value={extendForm.reason} onChange={(e) => setExtendForm((p) => ({ ...p, reason: e.target.value }))} placeholder="Reason for extension..." className="h-8 text-xs sm:col-span-2" />
                  </div>
                  <Button type="button" size="sm" onClick={async () => {
                    if (!extendForm.newEndDate || !extendForm.reason.trim()) { toast({ title: 'Date and reason required', variant: 'destructive' }); return; }
                    try { await hrmProjectsApi.extendProjectDeadline(selectedProject.id, extendForm); setExtendForm({ newEndDate: '', reason: '' }); toast({ title: 'Deadline extended' }); await refreshSelected(selectedProject.id); }
                    catch (err) { toast({ title: 'Failed', description: hrmError(err), variant: 'destructive' }); }
                  }}>Save Extension</Button>
                </div>

                <div className="rounded-xl border border-slate-200 p-3.5">
                  <div className="mb-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Extension History ({selectedProject.deadlineExtensions?.length || 0})</div>
                  {(selectedProject.deadlineExtensions || []).length === 0 ? <div className="text-[11px] text-slate-400">No extensions.</div> : (
                    <div className="space-y-2">{selectedProject.deadlineExtensions.map((ext) => (
                      <div key={ext.id} className="border-b border-slate-100 pb-2">
                        <div className="font-medium text-slate-900">{formatDate(ext.previousEndDate)} → {formatDate(ext.newEndDate)}</div>
                        <div className="text-[11px] text-slate-500">{ext.reason}</div>
                        <div className="text-[10px] text-slate-400">By {ext.extendedByLabel} · {formatDate(ext.createdAt)}</div>
                      </div>
                    ))}</div>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 p-3.5">
                  <div className="mb-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Reminders ({selectedProject.reminderLogs?.length || 0})</div>
                  {(selectedProject.reminderLogs || []).length === 0 ? <div className="text-[11px] text-slate-400">No reminders sent.</div> : (
                    <div className="space-y-1.5">{selectedProject.reminderLogs.map((r) => (
                      <div key={r.id} className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                        <span>{r.reminderType} ({r.recipientsCount} recipients)</span>
                        <span className="text-[10px] text-slate-400">{r.status} · {formatDate(r.sentAt || r.createdAt)}</span>
                      </div>
                    ))}</div>
                  )}
                </div>
              </div>
            )}

            {/* ISSUES TAB */}
            {detailTab === 'issues' && (
              <div className="space-y-2.5">
                {issuesLoading ? (
                  <div className="py-10 text-center text-[11px] text-slate-400">Loading issues...</div>
                ) : projectIssues.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-[11px] text-slate-400">No issues reported.</div>
                ) : projectIssues.map((issue) => (
                  <div key={issue.id} className="rounded-xl border border-slate-200 p-3.5 space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-600">{issue.issueKey || `ISS-${issue.id}`}</span>
                          <span className="font-semibold text-slate-900">{issue.title}</span>
                        </div>
                        <div className="mt-1 flex flex-wrap gap-2 text-[11px] text-slate-500">
                          <span>{String(issue.issueType || 'BUG').replace(/_/g, ' ')}</span><span className="text-slate-300">·</span>
                          <span>Sev: {issue.severity || 'MEDIUM'}</span><span className="text-slate-300">·</span>
                          <span>Pri: {issue.priority || 'MEDIUM'}</span>
                        </div>
                      </div>
                      <Select value={issue.status || 'OPEN'} onValueChange={async (val) => { try { await hrmProjectsApi.updateIssue(issue.id, { status: val }); toast({ title: `Issue ${val.replace(/_/g, ' ')}` }); await loadProjectIssues(selectedProject.id); } catch (err) { toast({ title: 'Failed', description: hrmError(err), variant: 'destructive' }); } }}>
                        <SelectTrigger className="h-7 w-40 text-[11px]"><SelectValue /></SelectTrigger>
                        <SelectContent>{['OPEN', 'IN_PROGRESS', 'FIXED', 'READY_FOR_TESTING', 'REOPENED', 'CLOSED'].map((s) => <SelectItem key={s} value={s}>{s.replace(/_/g, ' ')}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                    {issue.description && <p className="text-[11px] text-slate-500 line-clamp-2">{issue.description}</p>}
                    <div className="flex flex-wrap items-center justify-between text-[10px] text-slate-400">
                      <span>By {issue.reportedBy?.firstName ? `${issue.reportedBy.firstName} ${issue.reportedBy.lastName || ''}`.trim() : 'Developer'}{issue.assignedTo?.firstName ? ` · → ${issue.assignedTo.firstName} ${issue.assignedTo.lastName || ''}`.trim() : ''}</span>
                      <span>{formatDate(issue.createdAt)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </FormDrawer>

      <ProjectResourceAssignDrawer
        open={assignDrawerOpen}
        onOpenChange={setAssignDrawerOpen}
        project={assignDrawerProject}
        initialTab={assignDrawerTab}
        onUpdated={async (projectId) => {
          await loadAll();
          if (selectedProject?.id === projectId) {
            await refreshSelected(projectId);
          }
        }}
      />
    </div>
  );
}
