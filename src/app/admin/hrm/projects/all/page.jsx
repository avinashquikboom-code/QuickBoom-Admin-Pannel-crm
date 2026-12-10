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
  LOW: 'text-slate-600',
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

  // Create / Edit Project Drawer
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [editing, setEditing] = React.useState(null);
  const [saving, setSaving] = React.useState(false);
  const [form, setForm] = React.useState({
    name: '',
    code: '',
    clientName: '',
    description: '',
    projectType: 'Software Development',
    priority: 'MEDIUM',
    status: 'PLANNING',
    startDate: '',
    expectedEndDate: '',
    actualEndDate: '',
    projectManagerId: '',
    estimatedBudget: '',
    actualCost: '',
    repositoryUrl: '',
    documentationUrl: '',
    notes: '',
  });

  // Project Detail Drawer
  const [detailOpen, setDetailOpen] = React.useState(false);
  const [detailTab, setDetailTab] = React.useState('overview');
  const [selectedProject, setSelectedProject] = React.useState(null);
  const [financials, setFinancials] = React.useState(null);
  const [expFilter, setExpFilter] = React.useState({ dateFrom: '', dateTo: '', status: 'ALL' });

  // Sub-forms inside Detail Drawer
  const [newTechId, setNewTechId] = React.useState('');
  const [newTechProf, setNewTechProf] = React.useState('INTERMEDIATE');
  const [customTechName, setCustomTechName] = React.useState('');
  const [customTechCat, setCustomTechCat] = React.useState('BACKEND');

  const [reqForm, setReqForm] = React.useState({
    roleName: '',
    requiredCount: '1',
    allocationPercent: '100',
    experienceLevel: 'Mid-Level',
    requiredSkills: '',
  });

  const [assignForm, setAssignForm] = React.useState({
    employeeId: '',
    roleName: '',
    allocationPercent: '50',
    startDate: toInputDate(new Date()),
    allowOverAllocation: false,
  });

  const [docForm, setDocForm] = React.useState({
    title: '',
    documentType: 'SRS',
    externalUrl: '',
    fileUrl: '',
    fileName: '',
  });
  const [extendForm, setExtendForm] = React.useState({
    newEndDate: '',
    reason: '',
  });
  const [projectIssues, setProjectIssues] = React.useState([]);
  const [issuesLoading, setIssuesLoading] = React.useState(false);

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

  React.useEffect(() => {
    loadAll();
  }, [loadAll]);

  const refreshSelected = async (projectId) => {
    const full = await hrmProjectsApi.getProject(projectId);
    setSelectedProject(full);
    await loadAll();
  };

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: '',
      code: '',
      clientName: '',
      description: '',
      projectType: 'Software Development',
      priority: 'MEDIUM',
      status: 'PLANNING',
      startDate: toInputDate(new Date()),
      expectedEndDate: '',
      actualEndDate: '',
      projectManagerId: '',
      estimatedBudget: '',
      actualCost: '',
      repositoryUrl: '',
      documentationUrl: '',
      notes: '',
    });
    setDrawerOpen(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    setForm({
      name: p.name || '',
      code: p.code || '',
      clientName: p.clientName || '',
      description: p.description || '',
      projectType: p.projectType || 'Software Development',
      priority: p.priority || 'MEDIUM',
      status: p.status || 'PLANNING',
      startDate: toInputDate(p.startDate),
      expectedEndDate: toInputDate(p.expectedEndDate),
      actualEndDate: toInputDate(p.actualEndDate),
      projectManagerId: p.projectManagerId ? String(p.projectManagerId) : '',
      estimatedBudget: String(p.estimatedBudget ?? ''),
      actualCost: String(p.actualCost ?? ''),
      repositoryUrl: p.repositoryUrl || '',
      documentationUrl: p.documentationUrl || '',
      notes: p.notes || '',
    });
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
    } catch {
      setFinancials(null);
    }
  }, [expFilter]);

  const loadProjectIssues = React.useCallback(async (projectId) => {
    setIssuesLoading(true);
    try {
      const res = await hrmProjectsApi.listIssues({ projectId, limit: 50 });
      setProjectIssues(res?.items || (Array.isArray(res) ? res : []));
    } catch {
      setProjectIssues([]);
    } finally {
      setIssuesLoading(false);
    }
  }, []);

  const openDetail = async (p) => {
    setSelectedProject(p);
    setDetailTab('overview');
    setDetailOpen(true);
    try {
      const [full] = await Promise.all([
        hrmProjectsApi.getProject(p.id),
        loadProjectFinancials(p.id),
        loadProjectIssues(p.id),
      ]);
      setSelectedProject(full);
    } catch {
      // keep summary
    }
  };

  const handleSaveProject = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        code: form.code.trim().toUpperCase(),
        clientName: form.clientName.trim() || undefined,
        description: form.description.trim() || undefined,
        projectType: form.projectType.trim() || undefined,
        priority: form.priority,
        status: form.status,
        startDate: form.startDate || undefined,
        expectedEndDate: form.expectedEndDate || undefined,
        actualEndDate: form.actualEndDate || undefined,
        projectManagerId: form.projectManagerId ? Number(form.projectManagerId) : undefined,
        estimatedBudget: form.estimatedBudget ? Number(form.estimatedBudget) : 0,
        actualCost: form.actualCost ? Number(form.actualCost) : 0,
        repositoryUrl: form.repositoryUrl.trim() || undefined,
        documentationUrl: form.documentationUrl.trim() || undefined,
        notes: form.notes.trim() || undefined,
      };
      if (editing) {
        await hrmProjectsApi.updateProject(editing.id, payload);
        toast({ title: 'Project updated' });
      } else {
        await hrmProjectsApi.createProject(payload);
        toast({ title: 'Project created' });
      }
      setDrawerOpen(false);
      await loadAll();
    } catch (err) {
      toast({ title: 'Save failed', description: hrmError(err), variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const handleArchiveToggle = async (p) => {
    try {
      await hrmProjectsApi.updateProject(p.id, { isArchived: !p.isArchived });
      toast({ title: p.isArchived ? 'Project unarchived' : 'Project archived' });
      await loadAll();
    } catch (err) {
      toast({ title: 'Action failed', description: hrmError(err), variant: 'destructive' });
    }
  };

  const handleAddTech = async () => {
    if (!newTechId || !selectedProject) return;
    try {
      await hrmProjectsApi.addProjectTechnology(selectedProject.id, {
        technologyId: Number(newTechId),
        requiredProficiency: newTechProf,
      });
      toast({ title: 'Technology added to stack' });
      await refreshSelected(selectedProject.id);
    } catch (err) {
      toast({ title: 'Failed', description: hrmError(err), variant: 'destructive' });
    }
  };

  const handleCreateCustomTech = async () => {
    if (!customTechName.trim() || !selectedProject) return;
    try {
      const created = await hrmProjectsApi.createTechnology({
        name: customTechName.trim(),
        category: customTechCat,
      });
      await hrmProjectsApi.addProjectTechnology(selectedProject.id, {
        technologyId: created.id,
        requiredProficiency: 'INTERMEDIATE',
      });
      setCustomTechName('');
      toast({ title: `Added ${created.name}` });
      await refreshSelected(selectedProject.id);
    } catch (err) {
      toast({ title: 'Failed', description: hrmError(err), variant: 'destructive' });
    }
  };

  const handleAddRequirement = async () => {
    if (!reqForm.roleName.trim() || !selectedProject) return;
    try {
      await hrmProjectsApi.addResourceRequirement(selectedProject.id, {
        roleName: reqForm.roleName.trim(),
        requiredCount: Number(reqForm.requiredCount || 1),
        allocationPercent: Number(reqForm.allocationPercent || 100),
        experienceLevel: reqForm.experienceLevel.trim() || undefined,
        requiredSkills: reqForm.requiredSkills
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      });
      setReqForm({ roleName: '', requiredCount: '1', allocationPercent: '100', experienceLevel: 'Mid-Level', requiredSkills: '' });
      toast({ title: 'Resource requirement added' });
      await refreshSelected(selectedProject.id);
    } catch (err) {
      toast({ title: 'Failed', description: hrmError(err), variant: 'destructive' });
    }
  };

  const handleAssignEmployee = async () => {
    if (!assignForm.employeeId || !assignForm.roleName.trim() || !selectedProject) return;
    try {
      const res = await hrmProjectsApi.assignEmployee(selectedProject.id, {
        employeeId: Number(assignForm.employeeId),
        roleName: assignForm.roleName.trim(),
        allocationPercent: Number(assignForm.allocationPercent || 50),
        startDate: assignForm.startDate,
        allowOverAllocation: assignForm.allowOverAllocation,
      });
      toast({
        title: 'Employee assigned',
        description: res?.overAllocationWarning || undefined,
      });
      await refreshSelected(selectedProject.id);
    } catch (err) {
      toast({ title: 'Assignment blocked', description: hrmError(err), variant: 'destructive' });
    }
  };

  const handleAddDocument = async () => {
    if (!docForm.title.trim() || !selectedProject) return;
    try {
      await hrmProjectsApi.createDocument(selectedProject.id, docForm);
      setDocForm({ title: '', documentType: 'SRS', externalUrl: '', fileUrl: '', fileName: '' });
      toast({ title: 'Document saved' });
      await refreshSelected(selectedProject.id);
    } catch (err) {
      toast({ title: 'Failed', description: hrmError(err), variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="All Projects"
        description="Create and manage projects, budgets, technology stacks, resource plans, documents, and linked office expenses."
        actions={
          <Button size="sm" className="bg-emerald-600 text-white hover:bg-emerald-700" onClick={openCreate}>
            <FontAwesomeIcon icon={faPlus} className="mr-1.5 h-3.5 w-3.5" />
            New Project
          </Button>
        }
      />

      <HrmNotice error={error} onRetry={loadAll} />

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="relative min-w-[220px] flex-1">
          <FontAwesomeIcon icon={faMagnifyingGlass} className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by project name, code, client..."
            className="h-9 pl-8 text-xs"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="h-9 w-44 text-xs">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Statuses</SelectItem>
            {Object.keys(STATUS_COLORS).map((st) => (
              <SelectItem key={st} value={st}>{st.replace('_', ' ')}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <label className="flex items-center gap-2 text-xs text-slate-600">
          <input
            type="checkbox"
            checked={includeArchived}
            onChange={(e) => setIncludeArchived(e.target.checked)}
          />
          Show Archived
        </label>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
            <tr>
              <th className="px-4 py-3">Project</th>
              <th className="px-4 py-3">Client / Manager</th>
              <th className="px-4 py-3">Tech Stack</th>
              <th className="px-4 py-3">Timeline</th>
              <th className="px-4 py-3">Progress</th>
              <th className="px-4 py-3 text-right">Budget / Cost</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={8} className="px-4 py-10 text-center text-slate-500">Loading projects...</td></tr>
            ) : projects.length === 0 ? (
              <tr><td colSpan={8} className="px-4 py-10 text-center text-slate-500">No projects found.</td></tr>
            ) : (
              projects.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{p.name}</div>
                    <div className="text-[11px] text-slate-500">
                      {p.code} · <span className={PRIORITY_COLORS[p.priority] || ''}>{p.priority}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-slate-800">{p.clientName || 'Internal'}</div>
                    <div className="text-[11px] text-slate-500">
                      PM: {p.projectManager ? `${p.projectManager.firstName} ${p.projectManager.lastName}` : '—'}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {(p.technologies || []).slice(0, 3).map((pt) => (
                        <span key={pt.id} className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700">
                          {pt.technology?.name}
                        </span>
                      ))}
                      {(p.technologies || []).length > 3 && (
                        <span className="text-[10px] text-slate-500">+{p.technologies.length - 3}</span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    <div>Start: {formatDate(p.startDate)}</div>
                    <div className="text-[11px] text-slate-500">Due: {formatDate(p.expectedEndDate)}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-20 overflow-hidden rounded-full bg-slate-200">
                        <div className="h-full bg-emerald-600" style={{ width: `${p.progressPercent || 0}%` }} />
                      </div>
                      <span className="font-semibold text-slate-700">{p.progressPercent || 0}%</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="font-semibold text-slate-900">{formatCurrency(p.estimatedBudget || 0)}</div>
                    <div className="text-[11px] text-slate-500">Actual: {formatCurrency(p.actualCost || 0)}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${STATUS_COLORS[p.status] || ''}`}>
                      {p.status.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-1">
                      <Button variant="ghost" size="sm" title="Workspace" onClick={() => openDetail(p)}>
                        <FontAwesomeIcon icon={faEye} className="h-3.5 w-3.5 text-emerald-700" />
                      </Button>
                      <Button variant="ghost" size="sm" title="Edit" onClick={() => openEdit(p)}>
                        <FontAwesomeIcon icon={faPen} className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="ghost" size="sm" title="Archive" onClick={() => handleArchiveToggle(p)}>
                        <FontAwesomeIcon icon={faBoxArchive} className="h-3.5 w-3.5 text-slate-500" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* CREATE / EDIT PROJECT DRAWER */}
      <FormDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        title={editing ? `Edit Project: ${editing.name}` : 'Create New Project'}
        description="Configure project metadata, timelines, manager, budget, and repository URLs."
        onSubmit={handleSaveProject}
        submitLabel={saving ? 'Saving...' : editing ? 'Save Project' : 'Create Project'}
        size="complex"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <DrawerFormField label="Project Name" required>
            <Input required value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} className="h-9 text-xs" />
          </DrawerFormField>
          <DrawerFormField label="Project Code (Unique)" required>
            <Input required value={form.code} onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))} placeholder="e.g. QB-SUITE" className="h-9 text-xs" />
          </DrawerFormField>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <DrawerFormField label="Client / Customer">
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
              <SelectContent>
                {['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((x) => <SelectItem key={x} value={x}>{x}</SelectItem>)}
              </SelectContent>
            </Select>
          </DrawerFormField>
          <DrawerFormField label="Status">
            <Select value={form.status} onValueChange={(v) => setForm((p) => ({ ...p, status: v }))}>
              <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.keys(STATUS_COLORS).map((x) => <SelectItem key={x} value={x}>{x.replace('_', ' ')}</SelectItem>)}
              </SelectContent>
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
          <DrawerFormField label="Start Date">
            <Input type="date" value={form.startDate} onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value }))} className="h-9 text-xs" />
          </DrawerFormField>
          <DrawerFormField label="Expected End Date">
            <Input type="date" value={form.expectedEndDate} onChange={(e) => setForm((p) => ({ ...p, expectedEndDate: e.target.value }))} className="h-9 text-xs" />
          </DrawerFormField>
          <DrawerFormField label="Actual End Date">
            <Input type="date" value={form.actualEndDate} onChange={(e) => setForm((p) => ({ ...p, actualEndDate: e.target.value }))} className="h-9 text-xs" />
          </DrawerFormField>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <DrawerFormField label="Estimated Budget (INR)">
            <Input type="number" step="0.01" value={form.estimatedBudget} onChange={(e) => setForm((p) => ({ ...p, estimatedBudget: e.target.value }))} className="h-9 text-xs" />
          </DrawerFormField>
          <DrawerFormField label="Actual Cost Override (optional)">
            <Input type="number" step="0.01" value={form.actualCost} onChange={(e) => setForm((p) => ({ ...p, actualCost: e.target.value }))} className="h-9 text-xs" />
          </DrawerFormField>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <DrawerFormField label="Repository URL">
            <Input value={form.repositoryUrl} onChange={(e) => setForm((p) => ({ ...p, repositoryUrl: e.target.value }))} placeholder="https://github.com/..." className="h-9 text-xs" />
          </DrawerFormField>
          <DrawerFormField label="Documentation URL">
            <Input value={form.documentationUrl} onChange={(e) => setForm((p) => ({ ...p, documentationUrl: e.target.value }))} placeholder="https://..." className="h-9 text-xs" />
          </DrawerFormField>
        </div>

        <DrawerFormField label="Description">
          <Textarea rows={3} value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} className="text-xs" />
        </DrawerFormField>
        <DrawerFormField label="Notes">
          <Textarea rows={2} value={form.notes} onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))} className="text-xs" />
        </DrawerFormField>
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
            <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-2">
              {[
                { id: 'overview', label: 'Financial Overview' },
                { id: 'expenses', label: 'Expenses & Allocations' },
                { id: 'deadlines', label: 'Deadlines & History' },
                { id: 'tech', label: `Tech Stack (${selectedProject.technologies?.length || 0})` },
                { id: 'resources', label: `Resources (${selectedProject.assignments?.length || 0})` },
                { id: 'docs', label: `Documents (${selectedProject.documents?.length || 0})` },
                { id: 'issues', label: `Issues & Bugs (${projectIssues.length})` },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setDetailTab(t.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                    detailTab === t.id ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {detailTab === 'overview' && (() => {
              const fin = financials?.summary || {
                estimatedBudget: selectedProject.estimatedBudget || 0,
                directProjectExpenses: selectedProject.expenseSummary?.directProjectExpenses || 0,
                allocatedCommonExpenses: selectedProject.expenseSummary?.allocatedCommonExpenses || 0,
                totalProjectExpenses: selectedProject.expenseSummary?.totalExpenses || selectedProject.actualCost || 0,
                remainingBudget: selectedProject.remainingBudget ?? 0,
                budgetUtilizationPercent: selectedProject.estimatedBudget > 0
                  ? Math.round(((selectedProject.actualCost || 0) / selectedProject.estimatedBudget) * 10000) / 100
                  : 0,
                actualPaidCost: selectedProject.expenseSummary?.paidExpenses || 0,
                approvedUnpaidCost: selectedProject.expenseSummary?.approvedUnpaidExpenses || 0,
                pendingApprovalAmount: selectedProject.expenseSummary?.pendingExpenses || 0,
              };
              const utilPct = Math.min(100, Math.max(0, fin.budgetUtilizationPercent || 0));
              return (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3 rounded-xl border border-emerald-200 bg-gradient-to-br from-emerald-50/80 to-white p-3.5 sm:grid-cols-3">
                    <div>
                      <div className="text-[10px] font-semibold uppercase text-slate-500">Estimated Budget</div>
                      <div className="mt-0.5 text-sm font-bold text-slate-900">
                        <AnimatedCounter value={fin.estimatedBudget} currency />
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-semibold uppercase text-slate-500">Direct Expenses</div>
                      <div className="mt-0.5 text-sm font-bold text-emerald-700">
                        <AnimatedCounter value={fin.directProjectExpenses} currency />
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-semibold uppercase text-slate-500">Common Allocation</div>
                      <div className="mt-0.5 text-sm font-bold text-blue-700">
                        <AnimatedCounter value={fin.allocatedCommonExpenses} currency />
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-semibold uppercase text-slate-500">Total Expenses</div>
                      <div className="mt-0.5 text-sm font-bold text-slate-900">
                        <AnimatedCounter value={fin.totalProjectExpenses} currency />
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-semibold uppercase text-slate-500">Remaining Budget</div>
                      <div className={`mt-0.5 text-sm font-bold ${fin.remainingBudget < 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                        <AnimatedCounter value={fin.remainingBudget} currency />
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-semibold uppercase text-slate-500">Budget Used</div>
                      <div className="mt-0.5 text-sm font-bold text-slate-900">
                        <AnimatedCounter value={fin.budgetUtilizationPercent} decimals={1} suffix="%" />
                      </div>
                    </div>
                  </div>

                  {/* Animated Budget Utilization Bar */}
                  <div className="rounded-xl border border-slate-200 p-3">
                    <div className="mb-1.5 flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-slate-700">Budget Utilization</span>
                      <span className="font-bold text-emerald-700">{fin.budgetUtilizationPercent}%</span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className={`h-full rounded-full transition-all duration-700 ease-out ${
                          fin.budgetUtilizationPercent > 100 ? 'bg-rose-600' : 'bg-emerald-600'
                        }`}
                        style={{ width: `${utilPct}%` }}
                      />
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-100 pt-2.5 text-[11px]">
                      <div>
                        <span className="text-slate-500">Paid:</span>{' '}
                        <strong className="text-emerald-700"><AnimatedCounter value={fin.actualPaidCost} currency /></strong>
                      </div>
                      <div>
                        <span className="text-slate-500">Approved Unpaid:</span>{' '}
                        <strong className="text-blue-700"><AnimatedCounter value={fin.approvedUnpaidCost} currency /></strong>
                      </div>
                      <div>
                        <span className="text-slate-500">Pending:</span>{' '}
                        <strong className="text-amber-700"><AnimatedCounter value={fin.pendingApprovalAmount} currency /></strong>
                      </div>
                    </div>
                  </div>

                  {/* Animated Direct vs Common Monthly Chart */}
                  {financials?.monthlyExpenseTrend?.length > 0 && (
                    <div className="rounded-xl border border-slate-200 p-3">
                      <div className="mb-2 font-semibold text-slate-800">Direct vs Common Expense Trend</div>
                      <div className="h-44 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={financials.monthlyExpenseTrend}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                            <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                            <YAxis tick={{ fontSize: 10 }} />
                            <Tooltip formatter={(val) => formatCurrency(val)} />
                            <Legend wrapperStyle={{ fontSize: 10 }} />
                            <Bar dataKey="direct" name="Direct" fill="#059669" radius={[3, 3, 0, 0]} isAnimationActive animationDuration={800} />
                            <Bar dataKey="common" name="Common" fill="#3b82f6" radius={[3, 3, 0, 0]} isAnimationActive animationDuration={800} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  )}

                  {(selectedProject.repositoryUrl || selectedProject.documentationUrl) && (
                    <div className="flex flex-wrap gap-3">
                      {selectedProject.repositoryUrl && (
                        <a href={selectedProject.repositoryUrl} target="_blank" rel="noreferrer" className="text-emerald-700 underline">
                          Open Repository
                        </a>
                      )}
                      {selectedProject.documentationUrl && (
                        <a href={selectedProject.documentationUrl} target="_blank" rel="noreferrer" className="text-emerald-700 underline">
                          Open Documentation
                        </a>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}

            {detailTab === 'expenses' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-2">
                    <Input
                      type="date"
                      value={expFilter.dateFrom}
                      onChange={(e) => {
                        const next = { ...expFilter, dateFrom: e.target.value };
                        setExpFilter(next);
                        loadProjectFinancials(selectedProject.id, next);
                      }}
                      className="h-8 w-36 text-xs"
                    />
                    <Input
                      type="date"
                      value={expFilter.dateTo}
                      onChange={(e) => {
                        const next = { ...expFilter, dateTo: e.target.value };
                        setExpFilter(next);
                        loadProjectFinancials(selectedProject.id, next);
                      }}
                      className="h-8 w-36 text-xs"
                    />
                    <Select
                      value={expFilter.status}
                      onValueChange={(v) => {
                        const next = { ...expFilter, status: v };
                        setExpFilter(next);
                        loadProjectFinancials(selectedProject.id, next);
                      }}
                    >
                      <SelectTrigger className="h-8 w-36 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ALL">All Statuses</SelectItem>
                        <SelectItem value="PENDING_APPROVAL">Pending</SelectItem>
                        <SelectItem value="APPROVED">Approved</SelectItem>
                        <SelectItem value="PAID">Paid</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <Link href="/admin/hrm/office-expenses">
                    <Button type="button" size="sm" variant="outline" className="h-8 text-xs">
                      Manage in Office Expenses
                    </Button>
                  </Link>
                </div>

                <div className="rounded-xl border border-slate-200 p-3">
                  <div className="mb-2 font-semibold text-slate-800">
                    Direct Project Expenses ({financials?.directExpenses?.length || 0})
                  </div>
                  {(financials?.directExpenses || []).length === 0 ? (
                    <div className="py-3 text-slate-500">No direct expenses linked to this project.</div>
                  ) : (
                    <div className="space-y-1.5">
                      {financials.directExpenses.map((e) => (
                        <div key={e.id} className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                          <div>
                            <div className="font-medium text-slate-900">{e.title}</div>
                            <div className="text-[10px] text-slate-500">
                              {e.category?.name} · {e.expenseType} · {e.status} · {formatDate(e.expenseDate)}
                            </div>
                          </div>
                          <div className="font-semibold text-emerald-700">{formatCurrency(e.paidAmount ?? e.amount)}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 p-3">
                  <div className="mb-2 font-semibold text-slate-800">
                    Common Expense Allocations ({financials?.commonAllocations?.length || 0})
                  </div>
                  {(financials?.commonAllocations || []).length === 0 ? (
                    <div className="py-3 text-slate-500">No common expenses allocated to this project.</div>
                  ) : (
                    <div className="space-y-1.5">
                      {financials.commonAllocations.map((a) => (
                        <div key={a.id} className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                          <div>
                            <div className="font-medium text-slate-900">{a.expense?.title}</div>
                            <div className="text-[10px] text-slate-500">
                              {a.expense?.allocationMethod} · {a.allocationPercent ?? 0}% of {formatCurrency(a.expense?.amount || 0)} · {a.expense?.status}
                            </div>
                          </div>
                          <div className="font-semibold text-blue-700">{formatCurrency(a.allocatedAmount)}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {detailTab === 'tech' && (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  {(selectedProject.technologies || []).map((pt) => (
                    <span key={pt.id} className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-emerald-800">
                      <FontAwesomeIcon icon={faCode} className="h-3 w-3" />
                      {pt.technology?.name} ({pt.technology?.category})
                      <button
                        type="button"
                        onClick={async () => {
                          await hrmProjectsApi.removeProjectTechnology(selectedProject.id, pt.technologyId);
                          await refreshSelected(selectedProject.id);
                        }}
                        className="text-rose-600 hover:text-rose-800"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
                <div className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 p-3 sm:grid-cols-3">
                  <Select value={newTechId} onValueChange={setNewTechId}>
                    <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select technology" /></SelectTrigger>
                    <SelectContent>
                      {technologies.map((t) => <SelectItem key={t.id} value={String(t.id)}>{t.name} ({t.category})</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <Select value={newTechProf} onValueChange={setNewTechProf}>
                    <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {['BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'EXPERT'].map((l) => <SelectItem key={l} value={l}>{l}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <Button type="button" size="sm" onClick={handleAddTech}>Add Technology</Button>
                </div>
                <div className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 p-3 sm:grid-cols-3">
                  <Input value={customTechName} onChange={(e) => setCustomTechName(e.target.value)} placeholder="New technology name..." className="h-8 text-xs" />
                  <Select value={customTechCat} onValueChange={setCustomTechCat}>
                    <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {['FRONTEND', 'BACKEND', 'MOBILE', 'DATABASE', 'DEVOPS', 'CLOUD', 'TESTING', 'INTEGRATIONS'].map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <Button type="button" variant="outline" size="sm" onClick={handleCreateCustomTech}>Create & Add</Button>
                </div>
              </div>
            )}

            {detailTab === 'resources' && (
              <div className="space-y-4">
                <div className="rounded-lg border border-slate-200 p-3">
                  <div className="mb-2 font-semibold text-slate-800">Resource Plan & Shortages</div>
                  {(selectedProject.resourceRequirements || []).map((req) => (
                    <div key={req.id} className="mb-2 flex items-center justify-between rounded bg-slate-50 px-3 py-2">
                      <div>
                        <div className="font-medium text-slate-900">{req.roleName}</div>
                        <div className="text-[11px] text-slate-500">
                          Required: {req.requiredCount} · Assigned: {req.assignedCount ?? 0}
                          {req.shortage > 0 && (
                            <span className="ml-2 font-semibold text-rose-600">
                              ({req.shortage} position remaining)
                            </span>
                          )}
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={async () => {
                          await hrmProjectsApi.deleteResourceRequirement(req.id);
                          await refreshSelected(selectedProject.id);
                        }}
                      >
                        <FontAwesomeIcon icon={faTrash} className="h-3 w-3 text-rose-600" />
                      </Button>
                    </div>
                  ))}
                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-4">
                    <Input value={reqForm.roleName} onChange={(e) => setReqForm((p) => ({ ...p, roleName: e.target.value }))} placeholder="Role (e.g. Flutter Dev)" className="h-8 text-xs" />
                    <Input type="number" min="1" value={reqForm.requiredCount} onChange={(e) => setReqForm((p) => ({ ...p, requiredCount: e.target.value }))} placeholder="Count" className="h-8 text-xs" />
                    <Input value={reqForm.requiredSkills} onChange={(e) => setReqForm((p) => ({ ...p, requiredSkills: e.target.value }))} placeholder="Skills (comma sep)" className="h-8 text-xs" />
                    <Button type="button" size="sm" onClick={handleAddRequirement}>Add Role</Button>
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200 p-3">
                  <div className="mb-2 font-semibold text-slate-800">Assigned Employees</div>
                  {(selectedProject.assignments || []).map((a) => (
                    <div key={a.id} className="mb-2 flex items-center justify-between rounded bg-emerald-50/50 px-3 py-2">
                      <div>
                        <div className="font-medium text-slate-900">
                          {a.employee?.firstName} {a.employee?.lastName} — {a.roleName}
                        </div>
                        <div className="text-[11px] text-slate-600">Allocation: {a.allocationPercent}%</div>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={async () => {
                          await hrmProjectsApi.removeAssignment(a.id);
                          await refreshSelected(selectedProject.id);
                        }}
                      >
                        Remove
                      </Button>
                    </div>
                  ))}
                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-4">
                    <Select value={assignForm.employeeId} onValueChange={(v) => setAssignForm((p) => ({ ...p, employeeId: v }))}>
                      <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Employee" /></SelectTrigger>
                      <SelectContent>
                        {employees.map((e) => (
                          <SelectItem key={e.id} value={String(e.id)}>
                            {e.name} ({e.availablePercent}% free)
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Input value={assignForm.roleName} onChange={(e) => setAssignForm((p) => ({ ...p, roleName: e.target.value }))} placeholder="Role" className="h-8 text-xs" />
                    <Input type="number" min="5" max="100" value={assignForm.allocationPercent} onChange={(e) => setAssignForm((p) => ({ ...p, allocationPercent: e.target.value }))} placeholder="Alloc %" className="h-8 text-xs" />
                    <Button type="button" size="sm" onClick={handleAssignEmployee}>Assign</Button>
                  </div>
                  <label className="mt-2 flex items-center gap-2 text-[11px] text-slate-600">
                    <input
                      type="checkbox"
                      checked={assignForm.allowOverAllocation}
                      onChange={(e) => setAssignForm((p) => ({ ...p, allowOverAllocation: e.target.checked }))}
                    />
                    Allow over-allocation (&gt;100%) with warning
                  </label>
                </div>
              </div>
            )}

            {detailTab === 'docs' && (
              <div className="space-y-3">
                {(selectedProject.documents || []).map((doc) => (
                  <div key={doc.id} className="flex items-center justify-between rounded border border-slate-200 p-2.5">
                    <div>
                      <div className="font-medium text-slate-900">{doc.title}</div>
                      <div className="text-[11px] text-slate-500">{doc.documentType}</div>
                      {(doc.fileUrl || doc.externalUrl) && (
                        <a href={doc.fileUrl || doc.externalUrl} target="_blank" rel="noreferrer" className="text-emerald-700 underline">
                          Open Document
                        </a>
                      )}
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={async () => {
                        await hrmProjectsApi.deleteDocument(doc.id);
                        await refreshSelected(selectedProject.id);
                      }}
                    >
                      <FontAwesomeIcon icon={faTrash} className="h-3 w-3 text-rose-600" />
                    </Button>
                  </div>
                ))}
                <div className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 p-3 sm:grid-cols-3">
                  <Input value={docForm.title} onChange={(e) => setDocForm((p) => ({ ...p, title: e.target.value }))} placeholder="Document title" className="h-8 text-xs" />
                  <Select value={docForm.documentType} onValueChange={(v) => setDocForm((p) => ({ ...p, documentType: v }))}>
                    <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {['REQUIREMENTS', 'SRS', 'API_DOCS', 'ARCHITECTURE', 'DESIGN', 'TEST_REPORT', 'CLIENT_APPROVAL', 'OTHER'].map((d) => (
                        <SelectItem key={d} value={d}>{d}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input value={docForm.externalUrl} onChange={(e) => setDocForm((p) => ({ ...p, externalUrl: e.target.value }))} placeholder="Link URL (or upload below)" className="h-8 text-xs" />
                  <Input
                    type="file"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const up = await hrmProjectsApi.uploadAttachment(file);
                      setDocForm((p) => ({ ...p, fileUrl: up.url, fileName: up.fileName }));
                      toast({ title: 'Uploaded', description: up.fileName });
                    }}
                    className="h-8 text-xs sm:col-span-2"
                  />
                  <Button type="button" size="sm" onClick={handleAddDocument}>Save Document</Button>
                </div>
              </div>
            )}

            {detailTab === 'deadlines' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-3">
                  <div><span className="text-slate-500">Start Date:</span> <strong>{formatDate(selectedProject.startDate)}</strong></div>
                  <div><span className="text-slate-500">Original End Date:</span> <strong>{formatDate(selectedProject.originalExpectedEndDate || selectedProject.expectedEndDate)}</strong></div>
                  <div><span className="text-slate-500">Revised End Date:</span> <strong>{formatDate(selectedProject.revisedEndDate)}</strong></div>
                  <div><span className="text-slate-500">Actual Completion:</span> <strong>{formatDate(selectedProject.actualEndDate)}</strong></div>
                  <div>
                    <span className="text-slate-500">Days Remaining:</span>{' '}
                    <strong className={selectedProject.deadlineMeta?.isOverdue ? 'text-rose-600' : 'text-emerald-700'}>
                      {selectedProject.deadlineMeta?.alertLabel || '—'}
                    </strong>
                  </div>
                  {selectedProject.delayReason && (
                    <div className="col-span-2 sm:col-span-3 text-rose-700">
                      <strong>Delay Reason:</strong> {selectedProject.delayReason}
                    </div>
                  )}
                </div>

                {/* Extend Deadline Form */}
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3 space-y-2">
                  <div className="font-semibold text-slate-800">Extend Project Deadline</div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <Input
                      type="date"
                      value={extendForm.newEndDate}
                      onChange={(e) => setExtendForm((p) => ({ ...p, newEndDate: e.target.value }))}
                      className="h-8 text-xs"
                    />
                    <Input
                      value={extendForm.reason}
                      onChange={(e) => setExtendForm((p) => ({ ...p, reason: e.target.value }))}
                      placeholder="Mandatory reason for extension..."
                      className="h-8 text-xs sm:col-span-2"
                    />
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={async () => {
                      if (!extendForm.newEndDate || !extendForm.reason.trim()) {
                        toast({ title: 'New date and reason are required', variant: 'destructive' });
                        return;
                      }
                      try {
                        await hrmProjectsApi.extendProjectDeadline(selectedProject.id, extendForm);
                        setExtendForm({ newEndDate: '', reason: '' });
                        toast({ title: 'Project deadline extended' });
                        await refreshSelected(selectedProject.id);
                      } catch (err) {
                        toast({ title: 'Extension failed', description: hrmError(err), variant: 'destructive' });
                      }
                    }}
                  >
                    Save Extended Deadline
                  </Button>
                </div>

                {/* Extension History */}
                <div className="rounded-xl border border-slate-200 p-3">
                  <div className="mb-2 font-semibold text-slate-800">
                    Deadline Extension History ({selectedProject.deadlineExtensions?.length || 0})
                  </div>
                  {(selectedProject.deadlineExtensions || []).length === 0 ? (
                    <div className="text-slate-500">No deadline extensions recorded.</div>
                  ) : (
                    <div className="space-y-1.5">
                      {selectedProject.deadlineExtensions.map((ext) => (
                        <div key={ext.id} className="border-b border-slate-100 pb-1.5">
                          <div className="font-medium text-slate-900">
                            {formatDate(ext.previousEndDate)} → {formatDate(ext.newEndDate)}
                          </div>
                          <div className="text-[11px] text-slate-600">{ext.reason}</div>
                          <div className="text-[10px] text-slate-400">By {ext.extendedByLabel} · {formatDate(ext.createdAt)}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Reminder History */}
                <div className="rounded-xl border border-slate-200 p-3">
                  <div className="mb-2 font-semibold text-slate-800">
                    Reminder History ({selectedProject.reminderLogs?.length || 0})
                  </div>
                  {(selectedProject.reminderLogs || []).length === 0 ? (
                    <div className="text-slate-500">No automated reminders sent yet.</div>
                  ) : (
                    <div className="space-y-1.5">
                      {selectedProject.reminderLogs.map((r) => (
                        <div key={r.id} className="flex items-center justify-between border-b border-slate-100 pb-1">
                          <span>{r.reminderType} ({r.recipientsCount} recipients)</span>
                          <span className="text-[11px] text-slate-500">{r.status} · {formatDate(r.sentAt || r.createdAt)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {detailTab === 'issues' && (
              <div className="space-y-3">
                {issuesLoading ? (
                  <div className="py-8 text-center text-xs text-slate-500">Loading project issues...</div>
                ) : projectIssues.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500">
                    No issues or bugs reported for this project yet.
                  </div>
                ) : (
                  projectIssues.map((issue) => (
                    <div key={issue.id} className="rounded-xl border border-slate-200 bg-white p-3 space-y-2">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                              {issue.issueKey || `ISS-${issue.id}`}
                            </span>
                            <span className="font-semibold text-slate-900">{issue.title}</span>
                          </div>
                          <div className="mt-1 flex flex-wrap gap-2 text-[11px] text-slate-500">
                            <span>Type: {String(issue.issueType || 'BUG').replace(/_/g, ' ')}</span>
                            <span>·</span>
                            <span>Severity: {issue.severity || 'MEDIUM'}</span>
                            <span>·</span>
                            <span>Priority: {issue.priority || 'MEDIUM'}</span>
                          </div>
                        </div>
                        <Select
                          value={issue.status || 'OPEN'}
                          onValueChange={async (val) => {
                            try {
                              await hrmProjectsApi.updateIssue(issue.id, { status: val });
                              toast({ title: `Issue marked ${val.replace(/_/g, ' ')}` });
                              await loadProjectIssues(selectedProject.id);
                            } catch (err) {
                              toast({ title: 'Update failed', description: hrmError(err), variant: 'destructive' });
                            }
                          }}
                        >
                          <SelectTrigger className="h-7 w-40 text-[11px]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {['OPEN', 'IN_PROGRESS', 'FIXED', 'READY_FOR_TESTING', 'REOPENED', 'CLOSED'].map((s) => (
                              <SelectItem key={s} value={s}>{s.replace(/_/g, ' ')}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      {issue.description && (
                        <p className="text-[11px] text-slate-600 line-clamp-2">{issue.description}</p>
                      )}
                      <div className="flex flex-wrap items-center justify-between text-[10px] text-slate-400">
                        <span>
                          Reported by {issue.reportedBy?.firstName ? `${issue.reportedBy.firstName} ${issue.reportedBy.lastName || ''}`.trim() : 'Developer'}
                          {issue.assignedTo?.firstName ? ` · Assigned to ${issue.assignedTo.firstName} ${issue.assignedTo.lastName || ''}`.trim() : ''}
                        </span>
                        <span>{formatDate(issue.createdAt)}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </FormDrawer>
    </div>
  );
}
