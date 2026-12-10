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
  faArrowsRotate,
  faSearch,
  faFilter,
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
  TODO: 'bg-slate-100 text-slate-700 border-slate-200',
  ASSIGNED: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  IN_PROGRESS: 'bg-blue-50 text-blue-700 border-blue-200',
  IN_REVIEW: 'bg-violet-50 text-violet-700 border-violet-200',
  CODE_REVIEW: 'bg-purple-50 text-purple-700 border-purple-200',
  TESTING: 'bg-amber-50 text-amber-700 border-amber-200',
  BLOCKED: 'bg-rose-50 text-rose-700 border-rose-200',
  COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  CANCELLED: 'bg-zinc-100 text-zinc-500 border-zinc-200',
};

const PRIORITY_BADGE = {
  LOW: 'bg-slate-50 text-slate-600',
  MEDIUM: 'bg-blue-50 text-blue-700',
  HIGH: 'bg-orange-50 text-orange-700',
  CRITICAL: 'bg-rose-50 text-rose-700',
};

const KANBAN_COLS = [
  { key: 'TODO', label: 'To Do', dot: 'bg-slate-400' },
  { key: 'IN_PROGRESS', label: 'In Progress', dot: 'bg-blue-500' },
  { key: 'CODE_REVIEW', label: 'Code Review', dot: 'bg-purple-500' },
  { key: 'COMPLETED', label: 'Completed', dot: 'bg-emerald-500' },
];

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

  const taskCounts = React.useMemo(() => {
    const c = { total: tasks.length, todo: 0, inProgress: 0, review: 0, completed: 0, blocked: 0 };
    tasks.forEach((t) => {
      if (t.status === 'TODO' || t.status === 'ASSIGNED') c.todo++;
      else if (t.status === 'IN_PROGRESS') c.inProgress++;
      else if (t.status === 'CODE_REVIEW' || t.status === 'IN_REVIEW' || t.status === 'TESTING') c.review++;
      else if (t.status === 'COMPLETED') c.completed++;
      else if (t.status === 'BLOCKED') c.blocked++;
    });
    return c;
  }, [tasks]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Tasks"
        description="Track and manage developer tasks across all projects."
        actions={
          <div className="flex items-center gap-2">
            <div className="flex overflow-hidden rounded-lg border border-slate-200">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold transition ${
                  viewMode === 'list' ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <FontAwesomeIcon icon={faList} className="h-3 w-3" />
                List
              </button>
              <button
                type="button"
                onClick={() => setViewMode('kanban')}
                className={`flex items-center gap-1.5 border-l border-slate-200 px-3 py-1.5 text-[11px] font-semibold transition ${
                  viewMode === 'kanban' ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <FontAwesomeIcon icon={faColumns} className="h-3 w-3" />
                Board
              </button>
            </div>
            <Button variant="outline" size="sm" onClick={loadAll} disabled={loading}>
              <FontAwesomeIcon icon={faArrowsRotate} className={`mr-1.5 h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button size="sm" onClick={openCreate}>
              <FontAwesomeIcon icon={faPlus} className="mr-1.5 h-3.5 w-3.5" />
              New Task
            </Button>
          </div>
        }
      />

      <HrmNotice error={error} onRetry={loadAll} />

      {/* Stats Strip */}
      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
        {[
          { label: 'Total', value: taskCounts.total, color: 'text-slate-900' },
          { label: 'To Do', value: taskCounts.todo, color: 'text-slate-600' },
          { label: 'In Progress', value: taskCounts.inProgress, color: 'text-blue-700' },
          { label: 'Review', value: taskCounts.review, color: 'text-purple-700' },
          { label: 'Completed', value: taskCounts.completed, color: 'text-emerald-700' },
          { label: 'Blocked', value: taskCounts.blocked, color: 'text-rose-700' },
        ].map((s) => (
          <div key={s.label} className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-sm">
            <div className={`text-lg font-bold ${s.color}`}>{s.value}</div>
            <div className="text-[10px] font-medium text-slate-500">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="relative flex-1">
          <FontAwesomeIcon icon={faSearch} className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <Input
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            placeholder="Search tasks..."
            className="h-9 pl-9 text-xs"
          />
        </div>
        <Select value={projectFilter} onValueChange={setProjectFilter}>
          <SelectTrigger className="h-9 w-52 text-xs">
            <FontAwesomeIcon icon={faFilter} className="mr-1.5 h-3 w-3 text-slate-400" />
            <SelectValue placeholder="All Projects" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Projects</SelectItem>
            {projects.map((p) => <SelectItem key={p.id} value={String(p.id)}>{p.name} ({p.code})</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="h-9 w-44 text-xs"><SelectValue placeholder="All Statuses" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Statuses</SelectItem>
            {TASK_STATUSES.map((s) => <SelectItem key={s} value={s}>{s.replace(/_/g, ' ')}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* LIST VIEW */}
      {viewMode === 'list' ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/80">
                <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Task</th>
                <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Type / Tech</th>
                <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Developer</th>
                <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Hours</th>
                <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Progress</th>
                <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Status</th>
                <th className="px-4 py-3 text-right text-[10px] font-semibold uppercase tracking-wider text-slate-500">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-16 text-center">
                    <div className="inline-flex items-center gap-2 text-xs text-slate-400">
                      <FontAwesomeIcon icon={faArrowsRotate} className="h-3.5 w-3.5 animate-spin" />
                      Loading tasks...
                    </div>
                  </td>
                </tr>
              ) : tasks.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-16 text-center text-xs text-slate-400">
                    No tasks match your filters.
                  </td>
                </tr>
              ) : (
                tasks.map((t) => (
                  <tr key={t.id} className="group transition-colors hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">{t.title}</span>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${
                            t.source === 'DEV_APP'
                              ? 'bg-indigo-50 text-indigo-600'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {t.source === 'DEV_APP' ? 'Dev' : 'Admin'}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">{t.project?.name} ({t.project?.code})</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-slate-700">{t.taskType.replace(/_/g, ' ')}</div>
                      {t.technology && <span className="text-[11px] font-medium text-emerald-600">{t.technology.name}</span>}
                    </td>
                    <td className="px-4 py-3">
                      {t.assignedEmployee ? (
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="font-medium text-slate-900">
                              {t.assignedEmployee.firstName} {t.assignedEmployee.lastName}
                            </div>
                            {t.assignedEmployee.designation?.name && (
                              <div className="text-[11px] text-slate-500">{t.assignedEmployee.designation.name}</div>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => { setAssignModalTask(t); setAssignSearch(''); setAssignTargetEmp(null); }}
                            className="rounded-lg border border-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-500 opacity-0 transition-all hover:border-slate-300 hover:text-slate-700 group-hover:opacity-100"
                          >
                            Reassign
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => { setAssignModalTask(t); setAssignSearch(''); setAssignTargetEmp(null); }}
                          className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-slate-500 transition-colors hover:border-slate-900 hover:text-slate-900"
                        >
                          <FontAwesomeIcon icon={faUserPlus} className="h-3 w-3" />
                          Assign
                        </button>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-semibold text-slate-700">{t.actualHours || 0}h</span>
                      <span className="text-slate-400"> / {t.estimatedHours ?? '—'}h</span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-slate-900 transition-all duration-500"
                            style={{ width: `${Math.min(100, t.completionPercent || 0)}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-bold text-slate-700">{t.completionPercent || 0}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${STATUS_BADGE[t.status] || ''}`}>
                        {t.status.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openTaskDetail(t)}
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-400 transition-colors hover:border-slate-300 hover:text-slate-700"
                      >
                        <FontAwesomeIcon icon={faEye} className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        /* KANBAN VIEW */
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          {KANBAN_COLS.map((col) => {
            const colTasks = tasks.filter((t) => t.status === col.key);
            return (
              <div key={col.key} className="rounded-2xl border border-slate-200 bg-slate-50/60 p-3">
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                    <span className={`h-2 w-2 rounded-full ${col.dot}`} />
                    {col.label}
                  </div>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-slate-600 shadow-sm">
                    {colTasks.length}
                  </span>
                </div>
                <div className="space-y-2">
                  {colTasks.map((t) => (
                    <div
                      key={t.id}
                      onClick={() => openTaskDetail(t)}
                      className="cursor-pointer rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-sm transition-all hover:border-slate-300 hover:shadow-md"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-semibold text-slate-900 leading-snug">{t.title}</span>
                        <span
                          className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                            t.source === 'DEV_APP'
                              ? 'bg-indigo-50 text-indigo-600'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {t.source === 'DEV_APP' ? 'Dev' : 'Adm'}
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] text-slate-500">
                        {t.project?.code} · {t.technology?.name || t.taskType.replace(/_/g, ' ')}
                      </div>
                      {t.priority && (
                        <span className={`mt-1.5 inline-flex rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${PRIORITY_BADGE[t.priority] || ''}`}>
                          {t.priority}
                        </span>
                      )}
                      <div className="mt-2.5 flex items-center justify-between">
                        <span className="text-[11px] text-slate-500">
                          {t.assignedEmployee ? t.assignedEmployee.firstName : 'Unassigned'}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <div className="h-1 w-10 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-slate-900"
                              style={{ width: `${Math.min(100, t.completionPercent || 0)}%` }}
                            />
                          </div>
                          <span className="text-[10px] font-bold text-slate-700">{t.completionPercent || 0}%</span>
                        </div>
                      </div>
                    </div>
                  ))}
                  {colTasks.length === 0 && (
                    <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-[11px] text-slate-400">
                      No tasks
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* CREATE TASK DRAWER */}
      <FormDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        title="Create Task"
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
            {/* Status + Assignment Bar */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Status</div>
                  <Select value={selectedTask.status} onValueChange={(v) => handleStatusChange(selectedTask, v)}>
                    <SelectTrigger className="mt-1.5 h-8 w-full text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {TASK_STATUSES.map((s) => <SelectItem key={s} value={s}>{s.replace(/_/g, ' ')}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Developer</div>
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
                    <SelectTrigger className="mt-1.5 h-8 w-full text-xs"><SelectValue placeholder="Unassigned" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="NONE">Unassigned</SelectItem>
                      {employees.map((e) => <SelectItem key={e.id} value={String(e.id)}>{e.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Hours Logged</div>
                  <div className="mt-2.5 flex items-baseline gap-1">
                    <span className="text-lg font-bold text-slate-900">{selectedTask.actualHours || 0}h</span>
                    <span className="text-slate-400">/ {selectedTask.estimatedHours ?? '—'}h est.</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Assignment History */}
            {Array.isArray(selectedTask.assignmentHistory) && selectedTask.assignmentHistory.length > 0 && (
              <div className="rounded-xl border border-slate-200 p-4">
                <div className="mb-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Assignment History ({selectedTask.assignmentHistory.length})
                </div>
                <div className="max-h-40 space-y-2 overflow-y-auto">
                  {selectedTask.assignmentHistory.map((h) => (
                    <div key={h.id} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-[11px]">
                      <div>
                        <span className="font-semibold text-slate-700">{h.action || 'TRANSFERRED'}</span>
                        <span className="ml-2 text-slate-500">
                          {h.previousAssignee ? `${h.previousAssignee.firstName} ${h.previousAssignee.lastName}` : 'Unassigned'}{' '}
                          → {h.newAssignee ? `${h.newAssignee.firstName} ${h.newAssignee.lastName}` : 'Unassigned'}
                        </span>
                        {h.reason && <div className="mt-0.5 text-slate-400">Reason: {h.reason}</div>}
                      </div>
                      <span className="shrink-0 text-[10px] text-slate-400">
                        {h.createdAt ? new Date(h.createdAt).toLocaleDateString('en-IN') : ''}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedTask.description && (
              <div className="rounded-xl border border-slate-200 p-4 text-slate-600 leading-relaxed">
                {selectedTask.description}
              </div>
            )}

            {/* Log Hours */}
            <div className="rounded-xl border border-slate-200 p-4">
              <div className="mb-3 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                <FontAwesomeIcon icon={faClock} className="h-3 w-3" />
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
            <div className="rounded-xl border border-slate-200 p-4">
              <div className="mb-3 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                <FontAwesomeIcon icon={faComment} className="h-3 w-3" />
                Comments ({selectedTask.comments?.length || 0})
              </div>
              <div className="mb-3 max-h-44 space-y-2 overflow-y-auto">
                {(selectedTask.comments || []).map((c) => (
                  <div key={c.id} className="rounded-lg bg-slate-50 p-3">
                    <div className="font-semibold text-slate-700">{c.authorName}</div>
                    <div className="mt-0.5 text-slate-600">{c.comment}</div>
                  </div>
                ))}
                {(!selectedTask.comments || selectedTask.comments.length === 0) && (
                  <div className="py-4 text-center text-[11px] text-slate-400">No comments yet.</div>
                )}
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
        title={assignModalTask?.assignedEmployee ? 'Reassign Task' : 'Assign Developer'}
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
              <div className="relative">
                <FontAwesomeIcon icon={faSearch} className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <Input
                  value={assignSearch}
                  onChange={(e) => setAssignSearch(e.target.value)}
                  placeholder="Search by name, ID, designation, or skill..."
                  className="h-9 pl-9 text-xs"
                />
              </div>

              <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {filteredEmps.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-[11px] text-slate-400">
                    No active Development employees match.
                  </div>
                ) : (
                  filteredEmps.map((emp) => {
                    const selected = assignTargetEmp?.id === emp.id;
                    const inProject = isEmpInProject(emp);
                    return (
                      <div
                        key={emp.id}
                        onClick={() => setAssignTargetEmp(emp)}
                        className={`cursor-pointer rounded-xl border p-3 transition-all ${
                          selected
                            ? 'border-slate-900 bg-slate-50 shadow-sm'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-semibold text-slate-900">
                              {emp.name}{' '}
                              <span className="font-normal text-slate-400">({emp.employeeCode})</span>
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {emp.designation?.name || 'Developer'} · {emp.department?.name || 'Development'}
                            </div>
                          </div>
                          <span
                            className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                              inProject
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                : 'border-amber-200 bg-amber-50 text-amber-700'
                            }`}
                          >
                            {inProject ? 'Member' : 'Not in Project'}
                          </span>
                        </div>
                        {(emp.skills || []).length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {emp.skills.slice(0, 5).map((s) => (
                              <span key={s.id} className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-500">
                                {s.skillName}
                              </span>
                            ))}
                          </div>
                        )}
                        {!inProject && selected && assignModalTask.projectId && (
                          <div className="mt-2.5 flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
                            <span>Must be added to Project Resources first.</span>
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
                <div className="rounded-xl border border-slate-900 bg-slate-50 p-4 space-y-1.5">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Assignment Preview</div>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px]">
                    <div><span className="text-slate-400">Task:</span> <strong className="text-slate-900">{assignModalTask.title}</strong></div>
                    <div><span className="text-slate-400">Project:</span> <strong className="text-slate-900">{assignModalTask.project?.name || '—'}</strong></div>
                    <div>
                      <span className="text-slate-400">From:</span>{' '}
                      <strong className="text-slate-900">
                        {assignModalTask.assignedEmployee
                          ? `${assignModalTask.assignedEmployee.firstName} ${assignModalTask.assignedEmployee.lastName}`
                          : 'Unassigned'}
                      </strong>
                    </div>
                    <div><span className="text-slate-400">To:</span> <strong className="text-slate-900">{assignTargetEmp.name}</strong></div>
                  </div>
                </div>
              )}
            </div>
          );
        })()}
      </FormDrawer>
    </div>
  );
}
