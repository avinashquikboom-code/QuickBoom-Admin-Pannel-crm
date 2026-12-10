'use client';

import * as React from 'react';
import {
  faClock,
  faColumns,
  faComment,
  faEye,
  faList,
  faPlus,
  faUserPlus,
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
import { hrmError } from '@/modules/hrm/hrm-api';
import { HrmNotice } from '@/modules/hrm/HrmNotice';
import { hrmProjectsApi } from '@/modules/hrm/projects-api';

const TASK_STATUSES = [
  'TODO',
  'ASSIGNED',
  'IN_PROGRESS',
  'IN_REVIEW',
  'CODE_REVIEW',
  'TESTING',
  'BLOCKED',
  'COMPLETED',
  'CANCELLED',
];

const TASK_TYPES = [
  'FRONTEND_DEVELOPMENT',
  'BACKEND_DEVELOPMENT',
  'FLUTTER_DEVELOPMENT',
  'UI_UX_DESIGN',
  'API_INTEGRATION',
  'DATABASE',
  'BUG_FIX',
  'TESTING',
  'DEPLOYMENT',
  'DOCUMENTATION',
];

const STATUS_BADGE = {
  TODO: 'bg-slate-100 text-slate-700',
  ASSIGNED: 'bg-indigo-50 text-indigo-700',
  IN_PROGRESS: 'bg-blue-50 text-blue-700',
  CODE_REVIEW: 'bg-purple-50 text-purple-700',
  TESTING: 'bg-amber-50 text-amber-700',
  BLOCKED: 'bg-rose-50 text-rose-700',
  COMPLETED: 'bg-emerald-50 text-emerald-700',
  CANCELLED: 'bg-zinc-100 text-zinc-500',
};

export default function DeveloperTasksPage() {
  const [viewMode, setViewMode] = React.useState('list');
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [tasks, setTasks] = React.useState([]);
  const [projects, setProjects] = React.useState([]);
  const [employees, setEmployees] = React.useState([]);
  const [technologies, setTechnologies] = React.useState([]);

  const [projectFilter, setProjectFilter] = React.useState('ALL');
  const [statusFilter, setStatusFilter] = React.useState('ALL');
  const [searchFilter, setSearchFilter] = React.useState('');

  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [taskForm, setTaskForm] = React.useState({
    projectId: '',
    title: '',
    description: '',
    assignedEmployeeId: '',
    technologyId: '',
    taskType: 'BACKEND_DEVELOPMENT',
    priority: 'MEDIUM',
    dueDate: '',
    estimatedHours: '',
    status: 'TODO',
  });

  const [detailOpen, setDetailOpen] = React.useState(false);
  const [selectedTask, setSelectedTask] = React.useState(null);
  const [commentText, setCommentText] = React.useState('');
  const [logHours, setLogHours] = React.useState({ hours: '', workDate: new Date().toISOString().slice(0, 10), description: '' });

  // Assign / Reassign Modal Drawer
  const [assignModalTask, setAssignModalTask] = React.useState(null);
  const [assignSearch, setAssignSearch] = React.useState('');
  const [assignTargetEmp, setAssignTargetEmp] = React.useState(null);
  const [assignSubmitting, setAssignSubmitting] = React.useState(false);
  const [assignAddingToProject, setAssignAddingToProject] = React.useState(false);

  const loadAll = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { limit: 100 };
      if (projectFilter !== 'ALL') params.projectId = Number(projectFilter);
      if (statusFilter !== 'ALL') params.status = statusFilter;
      if (searchFilter.trim()) params.search = searchFilter.trim();

      const [tRes, pRes, eRes, techRes] = await Promise.all([
        hrmProjectsApi.listTasks(params),
        hrmProjectsApi.listProjects({ limit: 50 }),
        hrmProjectsApi.getAvailableEmployees(),
        hrmProjectsApi.listTechnologies(),
      ]);
      setTasks(tRes?.items || []);
      setProjects(pRes?.items || []);
      setEmployees(Array.isArray(eRes) ? eRes : []);
      setTechnologies(Array.isArray(techRes) ? techRes : []);
    } catch (err) {
      setError(hrmError(err));
    } finally {
      setLoading(false);
    }
  }, [projectFilter, statusFilter, searchFilter]);

  React.useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openCreate = () => {
    setTaskForm({
      projectId: projects[0]?.id ? String(projects[0].id) : '',
      title: '',
      description: '',
      assignedEmployeeId: '',
      technologyId: '',
      taskType: 'BACKEND_DEVELOPMENT',
      priority: 'MEDIUM',
      dueDate: '',
      estimatedHours: '',
      status: 'TODO',
    });
    setDrawerOpen(true);
  };

  const openTaskDetail = async (task) => {
    setSelectedTask(task);
    setDetailOpen(true);
    try {
      const full = await hrmProjectsApi.getTask(task.id);
      setSelectedTask(full);
    } catch {
      // keep summary
    }
  };

  const handleCreateTask = async (e) => {
    e.preventDefault();
    if (!taskForm.projectId) return;
    setSaving(true);
    try {
      await hrmProjectsApi.createTask({
        projectId: Number(taskForm.projectId),
        title: taskForm.title.trim(),
        description: taskForm.description.trim() || undefined,
        assignedEmployeeId: taskForm.assignedEmployeeId ? Number(taskForm.assignedEmployeeId) : undefined,
        technologyId: taskForm.technologyId ? Number(taskForm.technologyId) : undefined,
        taskType: taskForm.taskType,
        priority: taskForm.priority,
        dueDate: taskForm.dueDate || undefined,
        estimatedHours: taskForm.estimatedHours ? Number(taskForm.estimatedHours) : undefined,
        status: taskForm.status,
      });
      toast({ title: 'Developer task created' });
      setDrawerOpen(false);
      await loadAll();
    } catch (err) {
      toast({ title: 'Create failed', description: hrmError(err), variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (task, status) => {
    try {
      const updated = await hrmProjectsApi.updateTask(task.id, { status });
      if (selectedTask?.id === task.id) setSelectedTask(updated);
      toast({ title: `Task moved to ${status.replace('_', ' ')}` });
      await loadAll();
    } catch (err) {
      toast({ title: 'Update failed', description: hrmError(err), variant: 'destructive' });
    }
  };

  const handleAddComment = async () => {
    if (!commentText.trim() || !selectedTask) return;
    try {
      await hrmProjectsApi.addTaskComment(selectedTask.id, { comment: commentText.trim() });
      setCommentText('');
      const full = await hrmProjectsApi.getTask(selectedTask.id);
      setSelectedTask(full);
    } catch (err) {
      toast({ title: 'Failed', description: hrmError(err), variant: 'destructive' });
    }
  };

  const handleLogHours = async () => {
    if (!logHours.hours || !selectedTask) return;
    try {
      await hrmProjectsApi.logTaskHours(selectedTask.id, {
        hours: Number(logHours.hours),
        workDate: logHours.workDate,
        description: logHours.description.trim() || undefined,
      });
      setLogHours({ hours: '', workDate: new Date().toISOString().slice(0, 10), description: '' });
      const full = await hrmProjectsApi.getTask(selectedTask.id);
      setSelectedTask(full);
      toast({ title: 'Working hours logged' });
      await loadAll();
    } catch (err) {
      toast({ title: 'Failed', description: hrmError(err), variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Developer Tasks"
        description="Assign and track project tasks across Frontend, Backend, Flutter, QA, and DevOps."
        actions={
          <div className="flex gap-2">
            <Button variant={viewMode === 'list' ? 'default' : 'outline'} size="sm" onClick={() => setViewMode('list')}>
              <FontAwesomeIcon icon={faList} className="mr-1.5 h-3.5 w-3.5" />
              List
            </Button>
            <Button variant={viewMode === 'kanban' ? 'default' : 'outline'} size="sm" onClick={() => setViewMode('kanban')}>
              <FontAwesomeIcon icon={faColumns} className="mr-1.5 h-3.5 w-3.5" />
              Kanban
            </Button>
            <Button size="sm" className="bg-emerald-600 text-white hover:bg-emerald-700" onClick={openCreate}>
              <FontAwesomeIcon icon={faPlus} className="mr-1.5 h-3.5 w-3.5" />
              New Task
            </Button>
          </div>
        }
      />

      <HrmNotice error={error} onRetry={loadAll} />

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <Input
          value={searchFilter}
          onChange={(e) => setSearchFilter(e.target.value)}
          placeholder="Search tasks by title or description..."
          className="h-9 w-64 text-xs"
        />
        <Select value={projectFilter} onValueChange={setProjectFilter}>
          <SelectTrigger className="h-9 w-56 text-xs"><SelectValue placeholder="All Projects" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Projects</SelectItem>
            {projects.map((p) => <SelectItem key={p.id} value={String(p.id)}>{p.name} ({p.code})</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="h-9 w-48 text-xs"><SelectValue placeholder="All Statuses" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Statuses</SelectItem>
            {TASK_STATUSES.map((s) => <SelectItem key={s} value={s}>{s.replace('_', ' ')}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {viewMode === 'list' ? (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">Task & Project</th>
                <th className="px-4 py-3">Type / Tech</th>
                <th className="px-4 py-3">Developer</th>
                <th className="px-4 py-3">Hours</th>
                <th className="px-4 py-3">Completion</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-500">Loading tasks...</td></tr>
              ) : tasks.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-500">No tasks found.</td></tr>
              ) : (
                tasks.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-slate-900">{t.title}</span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                            t.source === 'DEV_APP'
                              ? 'bg-indigo-50 text-indigo-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {t.source === 'DEV_APP' ? 'Dev App' : 'Admin'}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500">{t.project?.name} ({t.project?.code})</div>
                    </td>
                    <td className="px-4 py-3">
                      <div>{t.taskType.replace(/_/g, ' ')}</div>
                      {t.technology && <span className="text-[11px] text-emerald-700">{t.technology.name}</span>}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {t.assignedEmployee ? (
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="font-medium text-slate-900">
                              {t.assignedEmployee.firstName} {t.assignedEmployee.lastName}
                            </div>
                            {t.assignedEmployee.designation?.name && (
                              <div className="text-[11px] text-slate-500">
                                {t.assignedEmployee.designation.name}
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setAssignModalTask(t);
                              setAssignSearch('');
                              setAssignTargetEmp(null);
                            }}
                            className="rounded border border-slate-200 px-2 py-0.5 text-[10px] font-medium text-slate-600 hover:border-emerald-300 hover:text-emerald-700"
                          >
                            Reassign
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setAssignModalTask(t);
                            setAssignSearch('');
                            setAssignTargetEmp(null);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100"
                        >
                          <FontAwesomeIcon icon={faUserPlus} className="h-3 w-3" />
                          Unassigned · Assign
                        </button>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {t.actualHours || 0}h / {t.estimatedHours ?? '—'}h
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-700">{t.completionPercent || 0}%</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_BADGE[t.status] || ''}`}>
                        {t.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button variant="ghost" size="sm" onClick={() => openTaskDetail(t)}>
                        <FontAwesomeIcon icon={faEye} className="h-3.5 w-3.5 text-emerald-700" />
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          {['TODO', 'IN_PROGRESS', 'CODE_REVIEW', 'COMPLETED'].map((col) => (
            <div key={col} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="mb-3 flex items-center justify-between text-xs font-semibold text-slate-800">
                <span>{col.replace('_', ' ')}</span>
                <span className="rounded bg-white px-2 py-0.5 text-[11px]">
                  {tasks.filter((t) => t.status === col).length}
                </span>
              </div>
              <div className="space-y-2.5">
                {tasks
                  .filter((t) => t.status === col)
                  .map((t) => (
                    <div
                      key={t.id}
                      onClick={() => openTaskDetail(t)}
                      className="cursor-pointer rounded-lg border border-slate-200 bg-white p-3 text-xs shadow-sm hover:border-emerald-300"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-semibold text-slate-900">{t.title}</span>
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium ${
                            t.source === 'DEV_APP'
                              ? 'bg-indigo-50 text-indigo-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {t.source === 'DEV_APP' ? 'Dev App' : 'Admin'}
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] text-slate-500">{t.project?.code} · {t.technology?.name || t.taskType}</div>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-slate-600">
                        <span>{t.assignedEmployee ? `${t.assignedEmployee.firstName}` : 'Unassigned'}</span>
                        <span className="font-semibold text-emerald-700">{t.completionPercent || 0}%</span>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* CREATE TASK DRAWER */}
      <FormDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        title="Create Developer Task"
        description="Assign a task to a developer with technology stack and estimated hours."
        onSubmit={handleCreateTask}
        submitLabel={saving ? 'Creating...' : 'Create Task'}
        size="complex"
      >
        <DrawerFormField label="Project" required>
          <Select value={taskForm.projectId} onValueChange={(v) => setTaskForm((p) => ({ ...p, projectId: v }))}>
            <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Select project" /></SelectTrigger>
            <SelectContent>
              {projects.map((p) => <SelectItem key={p.id} value={String(p.id)}>{p.name} ({p.code})</SelectItem>)}
            </SelectContent>
          </Select>
        </DrawerFormField>
        <DrawerFormField label="Task Title" required>
          <Input required value={taskForm.title} onChange={(e) => setTaskForm((p) => ({ ...p, title: e.target.value }))} placeholder="e.g. Build Login UI" className="h-9 text-xs" />
        </DrawerFormField>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <DrawerFormField label="Assigned Developer">
            <Select value={taskForm.assignedEmployeeId || 'NONE'} onValueChange={(v) => setTaskForm((p) => ({ ...p, assignedEmployeeId: v === 'NONE' ? '' : v }))}>
              <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Unassigned" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="NONE">Unassigned</SelectItem>
                {employees.map((e) => <SelectItem key={e.id} value={String(e.id)}>{e.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </DrawerFormField>
          <DrawerFormField label="Technology">
            <Select value={taskForm.technologyId || 'NONE'} onValueChange={(v) => setTaskForm((p) => ({ ...p, technologyId: v === 'NONE' ? '' : v }))}>
              <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Select tech" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="NONE">None</SelectItem>
                {technologies.map((t) => <SelectItem key={t.id} value={String(t.id)}>{t.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </DrawerFormField>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <DrawerFormField label="Task Type">
            <Select value={taskForm.taskType} onValueChange={(v) => setTaskForm((p) => ({ ...p, taskType: v }))}>
              <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                {TASK_TYPES.map((t) => <SelectItem key={t} value={t}>{t.replace(/_/g, ' ')}</SelectItem>)}
              </SelectContent>
            </Select>
          </DrawerFormField>
          <DrawerFormField label="Due Date">
            <Input type="date" value={taskForm.dueDate} onChange={(e) => setTaskForm((p) => ({ ...p, dueDate: e.target.value }))} className="h-9 text-xs" />
          </DrawerFormField>
          <DrawerFormField label="Est. Hours">
            <Input type="number" step="0.5" value={taskForm.estimatedHours} onChange={(e) => setTaskForm((p) => ({ ...p, estimatedHours: e.target.value }))} className="h-9 text-xs" />
          </DrawerFormField>
        </div>
        <DrawerFormField label="Description">
          <Textarea rows={3} value={taskForm.description} onChange={(e) => setTaskForm((p) => ({ ...p, description: e.target.value }))} className="text-xs" />
        </DrawerFormField>
      </FormDrawer>

      {/* TASK DETAIL DRAWER */}
      <FormDrawer
        open={detailOpen}
        onOpenChange={setDetailOpen}
        title={selectedTask?.title || 'Task Details'}
        description={selectedTask ? `${selectedTask.project?.name || ''} · ${selectedTask.taskType?.replace(/_/g, ' ')}` : ''}
        onSubmit={(e) => { e.preventDefault(); setDetailOpen(false); }}
        submitLabel="Close"
        size="complex"
      >
        {selectedTask && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div>
                <div className="text-[11px] text-slate-500">Status</div>
                <Select value={selectedTask.status} onValueChange={(v) => handleStatusChange(selectedTask, v)}>
                  <SelectTrigger className="mt-1 h-8 w-44 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {TASK_STATUSES.map((s) => <SelectItem key={s} value={s}>{s.replace('_', ' ')}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Assigned Developer</div>
                <Select
                  value={selectedTask.assignedEmployeeId ? String(selectedTask.assignedEmployeeId) : 'NONE'}
                  onValueChange={async (v) => {
                    try {
                      const updated = await hrmProjectsApi.updateTask(selectedTask.id, {
                        assignedEmployeeId: v === 'NONE' ? null : Number(v),
                      });
                      setSelectedTask(updated);
                      toast({ title: 'Task assignee updated' });
                      await loadAll();
                    } catch (err) {
                      toast({ title: 'Update failed', description: hrmError(err), variant: 'destructive' });
                    }
                  }}
                >
                  <SelectTrigger className="mt-1 h-8 w-48 text-xs"><SelectValue placeholder="Unassigned" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">Unassigned</SelectItem>
                    {employees.map((e) => <SelectItem key={e.id} value={String(e.id)}>{e.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Source · Logged / Est.</div>
                <div className="mt-1 font-semibold text-slate-900">
                  {selectedTask.source === 'DEV_APP' ? 'Development App' : 'Admin Panel'} · {selectedTask.actualHours || 0}h / {selectedTask.estimatedHours ?? '—'}h
                </div>
              </div>
            </div>

            {Array.isArray(selectedTask.assignmentHistory) && selectedTask.assignmentHistory.length > 0 && (
              <div className="rounded-lg border border-slate-200 p-3">
                <div className="mb-2 font-semibold text-slate-800">
                  Assignment & Transfer History ({selectedTask.assignmentHistory.length})
                </div>
                <div className="max-h-40 space-y-2 overflow-y-auto">
                  {selectedTask.assignmentHistory.map((h) => (
                    <div key={h.id} className="rounded bg-slate-50 p-2 text-[11px]">
                      <div className="flex items-center justify-between font-semibold text-slate-800">
                        <span>{h.action || 'TRANSFERRED'}</span>
                        <span className="text-slate-500">{h.createdAt ? new Date(h.createdAt).toLocaleString('en-IN') : ''}</span>
                      </div>
                      <div className="text-slate-700">
                        {h.previousAssignee ? `${h.previousAssignee.firstName} ${h.previousAssignee.lastName}` : 'Unassigned'} →{' '}
                        {h.newAssignee ? `${h.newAssignee.firstName} ${h.newAssignee.lastName}` : 'Unassigned'}
                        {h.transferredBy ? ` (by ${h.transferredBy.firstName} ${h.transferredBy.lastName})` : ''}
                      </div>
                      {h.reason && <div className="text-slate-500">Reason: {h.reason}</div>}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedTask.description && (
              <div className="rounded-lg border border-slate-200 p-3 text-slate-700">
                {selectedTask.description}
              </div>
            )}

            {/* Log Hours */}
            <div className="rounded-lg border border-slate-200 p-3">
              <div className="mb-2 flex items-center gap-1.5 font-semibold text-slate-800">
                <FontAwesomeIcon icon={faClock} className="h-3.5 w-3.5 text-emerald-700" />
                Log Working Hours
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                <Input type="number" step="0.5" min="0.5" max="24" placeholder="Hours" value={logHours.hours} onChange={(e) => setLogHours((p) => ({ ...p, hours: e.target.value }))} className="h-8 text-xs" />
                <Input type="date" value={logHours.workDate} onChange={(e) => setLogHours((p) => ({ ...p, workDate: e.target.value }))} className="h-8 text-xs" />
                <Input placeholder="Work summary" value={logHours.description} onChange={(e) => setLogHours((p) => ({ ...p, description: e.target.value }))} className="h-8 text-xs" />
                <Button type="button" size="sm" onClick={handleLogHours}>Log</Button>
              </div>
            </div>

            {/* Comments */}
            <div className="rounded-lg border border-slate-200 p-3">
              <div className="mb-2 flex items-center gap-1.5 font-semibold text-slate-800">
                <FontAwesomeIcon icon={faComment} className="h-3.5 w-3.5 text-emerald-700" />
                Comments ({selectedTask.comments?.length || 0})
              </div>
              <div className="mb-2 max-h-40 space-y-2 overflow-y-auto">
                {(selectedTask.comments || []).map((c) => (
                  <div key={c.id} className="rounded bg-slate-50 p-2">
                    <div className="font-semibold text-slate-800">{c.authorName}</div>
                    <div className="text-slate-700">{c.comment}</div>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <Input value={commentText} onChange={(e) => setCommentText(e.target.value)} placeholder="Write a comment..." className="h-8 text-xs" />
                <Button type="button" size="sm" onClick={handleAddComment}>Post</Button>
              </div>
            </div>
          </div>
        )}
      </FormDrawer>

      {/* ASSIGN / REASSIGN DEVELOPER DRAWER */}
      <FormDrawer
        open={Boolean(assignModalTask)}
        onOpenChange={(open) => {
          if (!open && !assignSubmitting) {
            setAssignModalTask(null);
            setAssignTargetEmp(null);
          }
        }}
        title={assignModalTask?.assignedEmployee ? 'Reassign Task' : 'Assign Task to Developer'}
        description={
          assignModalTask
            ? `${assignModalTask.title} · ${assignModalTask.project?.name || 'No Project'}`
            : ''
        }
        onSubmit={async (e) => {
          e.preventDefault();
          if (!assignModalTask || !assignTargetEmp || assignSubmitting) return;
          setAssignSubmitting(true);
          try {
            const updated = await hrmProjectsApi.updateTask(assignModalTask.id, {
              assignedEmployeeId: assignTargetEmp.id,
              requireProjectMembership: Boolean(assignModalTask.projectId),
            });
            toast({
              title: 'Task assigned successfully',
              description: `Assigned "${assignModalTask.title}" to ${assignTargetEmp.name}.`,
            });
            setTasks((prev) =>
              prev.map((row) => (row.id === assignModalTask.id ? { ...row, ...updated } : row)),
            );
            if (selectedTask?.id === assignModalTask.id) {
              setSelectedTask(updated);
            }
            setAssignModalTask(null);
            setAssignTargetEmp(null);
            await loadAll();
          } catch (err) {
            toast({
              title: 'Assignment blocked',
              description: hrmError(err),
              variant: 'destructive',
            });
          } finally {
            setAssignSubmitting(false);
          }
        }}
        submitLabel={assignSubmitting ? 'Assigning...' : 'Confirm Assignment'}
      >
        {assignModalTask && (() => {
          const q = assignSearch.trim().toLowerCase();
          const filteredEmps = employees.filter((emp) => {
            if (!q) return true;
            const skillMatch = (emp.skills || []).some((s) =>
              String(s.skillName || '').toLowerCase().includes(q),
            );
            return (
              String(emp.name || '').toLowerCase().includes(q) ||
              String(emp.employeeCode || '').toLowerCase().includes(q) ||
              String(emp.designation?.name || '').toLowerCase().includes(q) ||
              skillMatch
            );
          });

          const isEmpInProject = (emp) => {
            if (!assignModalTask.projectId) return true;
            return (emp.activeAssignments || []).some(
              (a) => Number(a.projectId) === Number(assignModalTask.projectId),
            );
          };

          return (
            <div className="space-y-4 text-xs">
              <Input
                value={assignSearch}
                onChange={(e) => setAssignSearch(e.target.value)}
                placeholder="Search active Development employees by name, ID, designation, or skill..."
                className="h-9 text-xs"
              />

              <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {filteredEmps.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-200 py-8 text-center text-slate-500">
                    No active Development Department employees match your search.
                  </div>
                ) : (
                  filteredEmps.map((emp) => {
                    const selected = assignTargetEmp?.id === emp.id;
                    const inProject = isEmpInProject(emp);
                    return (
                      <div
                        key={emp.id}
                        onClick={() => setAssignTargetEmp(emp)}
                        className={`cursor-pointer rounded-xl border p-3 transition-colors ${
                          selected
                            ? 'border-emerald-600 bg-emerald-50/70'
                            : 'border-slate-200 bg-white hover:border-emerald-300'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-semibold text-slate-900">
                              {emp.name}{' '}
                              <span className="font-normal text-slate-500">
                                ({emp.employeeCode})
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-600">
                              {emp.designation?.name || 'Developer'} · {emp.department?.name || 'Development'}
                            </div>
                          </div>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              inProject
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {inProject ? 'Project Member' : 'Not in Project'}
                          </span>
                        </div>
                        {(emp.skills || []).length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {emp.skills.slice(0, 5).map((s) => (
                              <span
                                key={s.id}
                                className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600"
                              >
                                {s.skillName}
                              </span>
                            ))}
                          </div>
                        )}
                        {!inProject && selected && assignModalTask.projectId && (
                          <div className="mt-2 flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-800">
                            <span>Must be added to Project Resources before task assignment.</span>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={assignAddingToProject}
                              onClick={async (ev) => {
                                ev.stopPropagation();
                                setAssignAddingToProject(true);
                                try {
                                  await hrmProjectsApi.assignEmployee(assignModalTask.projectId, {
                                    employeeId: emp.id,
                                    roleName: emp.designation?.name || 'Developer',
                                    allocationPercent: Math.min(50, Math.max(10, emp.availablePercent || 25)),
                                    startDate: new Date().toISOString().slice(0, 10),
                                    allowOverAllocation: true,
                                  });
                                  toast({ title: `${emp.name} added to Project Resources` });
                                  await loadAll();
                                  setAssignTargetEmp((prev) =>
                                    prev
                                      ? {
                                          ...prev,
                                          activeAssignments: [
                                            ...(prev.activeAssignments || []),
                                            { projectId: assignModalTask.projectId },
                                          ],
                                        }
                                      : prev,
                                  );
                                } catch (err) {
                                  toast({
                                    title: 'Could not add to project',
                                    description: hrmError(err),
                                    variant: 'destructive',
                                  });
                                } finally {
                                  setAssignAddingToProject(false);
                                }
                              }}
                            >
                              {assignAddingToProject ? 'Adding...' : '+ Add to Project'}
                            </Button>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {assignTargetEmp && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 space-y-1">
                  <div className="font-semibold text-slate-900">Assignment Confirmation</div>
                  <div><span className="text-slate-500">Task:</span> <strong>{assignModalTask.title}</strong></div>
                  <div><span className="text-slate-500">Project:</span> <strong>{assignModalTask.project?.name || '—'}</strong></div>
                  <div>
                    <span className="text-slate-500">Current Assignee:</span>{' '}
                    <strong>
                      {assignModalTask.assignedEmployee
                        ? `${assignModalTask.assignedEmployee.firstName} ${assignModalTask.assignedEmployee.lastName}`
                        : 'Unassigned'}
                    </strong>
                  </div>
                  <div><span className="text-slate-500">New Assignee:</span> <strong className="text-emerald-700">{assignTargetEmp.name}</strong></div>
                  <div><span className="text-slate-500">Assigned By:</span> <strong>Logged-in Admin</strong></div>
                </div>
              )}
            </div>
          );
        })()}
      </FormDrawer>
    </div>
  );
}
