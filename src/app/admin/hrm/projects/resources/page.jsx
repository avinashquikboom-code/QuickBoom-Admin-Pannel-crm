'use client';

import * as React from 'react';
import {
  faExclamationTriangle,
  faMagnifyingGlass,
  faPenToSquare,
  faPlus,
  faTrash,
  faUserPlus,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@/components/icons/FontAwesomeIcon';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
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

const PROJECT_ROLES = [
  'Project Manager',
  'Technical Lead',
  'Senior Developer',
  'Developer',
  'Flutter Developer',
  'Android Developer',
  'iOS Developer',
  'Frontend Developer',
  'Backend Developer',
  'Full Stack Developer',
  'QA Engineer',
  'DevOps Engineer',
];

export default function ProjectResourcesPage() {
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [employees, setEmployees] = React.useState([]);
  const [projects, setProjects] = React.useState([]);
  const [search, setSearch] = React.useState('');
  const [skillFilter, setSkillFilter] = React.useState('');

  // Assign Drawer
  const [assignOpen, setAssignOpen] = React.useState(false);
  const [targetEmp, setTargetEmp] = React.useState(null);
  const [editingAssignment, setEditingAssignment] = React.useState(null);
  const [assignForm, setAssignForm] = React.useState({
    projectId: '',
    roleName: 'Developer',
    allocationPercent: '50',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: '',
    notes: '',
    allowOverAllocation: false,
  });

  // Add Skill Drawer
  const [skillOpen, setSkillOpen] = React.useState(false);
  const [skillForm, setSkillForm] = React.useState({
    employeeId: '',
    skillName: '',
    category: 'BACKEND',
    proficiency: 'INTERMEDIATE',
  });

  const loadAll = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [empRes, projRes] = await Promise.all([
        hrmProjectsApi.getAvailableEmployees({
          search: search.trim() || undefined,
          skill: skillFilter.trim() || undefined,
        }),
        hrmProjectsApi.listProjects({ limit: 50 }),
      ]);
      setEmployees(Array.isArray(empRes) ? empRes : []);
      setProjects(projRes?.items || []);
    } catch (err) {
      setError(hrmError(err));
    } finally {
      setLoading(false);
    }
  }, [search, skillFilter]);

  React.useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openAssign = (emp) => {
    setTargetEmp(emp);
    setEditingAssignment(null);
    const matchedRole = PROJECT_ROLES.find(
      (r) => r.toLowerCase() === String(emp.designation?.name || '').toLowerCase(),
    );
    setAssignForm({
      projectId: projects[0]?.id ? String(projects[0].id) : '',
      roleName: matchedRole || emp.designation?.name || 'Developer',
      allocationPercent: String(Math.min(100, Math.max(25, emp.availablePercent || 50))),
      startDate: new Date().toISOString().slice(0, 10),
      endDate: '',
      notes: '',
      allowOverAllocation: false,
    });
    setAssignOpen(true);
  };

  const openEditAssignment = (emp, assignment) => {
    setTargetEmp(emp);
    setEditingAssignment(assignment);
    setAssignForm({
      projectId: String(assignment.projectId),
      roleName: assignment.roleName || 'Developer',
      allocationPercent: String(assignment.allocationPercent || 50),
      startDate: assignment.startDate ? String(assignment.startDate).slice(0, 10) : new Date().toISOString().slice(0, 10),
      endDate: assignment.endDate ? String(assignment.endDate).slice(0, 10) : '',
      notes: assignment.notes || '',
      allowOverAllocation: false,
    });
    setAssignOpen(true);
  };

  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    if (!targetEmp || !assignForm.projectId) return;
    try {
      if (editingAssignment) {
        await hrmProjectsApi.updateAssignment(editingAssignment.id, {
          projectId: Number(assignForm.projectId),
          roleName: assignForm.roleName.trim(),
          allocationPercent: Number(assignForm.allocationPercent),
          startDate: assignForm.startDate,
          endDate: assignForm.endDate || undefined,
          notes: assignForm.notes.trim() || undefined,
          allowOverAllocation: assignForm.allowOverAllocation,
        });
        toast({ title: 'Project assignment updated' });
      } else {
        const res = await hrmProjectsApi.assignEmployee(Number(assignForm.projectId), {
          employeeId: targetEmp.id,
          roleName: assignForm.roleName.trim(),
          allocationPercent: Number(assignForm.allocationPercent),
          startDate: assignForm.startDate,
          endDate: assignForm.endDate || undefined,
          notes: assignForm.notes.trim() || undefined,
          allowOverAllocation: assignForm.allowOverAllocation,
        });
        toast({
          title: 'Employee assigned to project',
          description: res?.overAllocationWarning || undefined,
        });
      }
      setAssignOpen(false);
      await loadAll();
    } catch (err) {
      toast({ title: 'Assignment blocked', description: hrmError(err), variant: 'destructive' });
    }
  };

  const handleRemoveAssignment = async (assignment) => {
    if (!window.confirm(`Remove this employee from ${assignment.projectCode || assignment.projectName}? Historical assignment records will be preserved.`)) {
      return;
    }
    try {
      await hrmProjectsApi.removeAssignment(assignment.id);
      toast({ title: 'Employee removed from project' });
      await loadAll();
    } catch (err) {
      toast({ title: 'Removal failed', description: hrmError(err), variant: 'destructive' });
    }
  };

  const handleSkillSubmit = async (e) => {
    e.preventDefault();
    try {
      await hrmProjectsApi.upsertEmployeeSkill({
        employeeId: Number(skillForm.employeeId),
        skillName: skillForm.skillName.trim(),
        category: skillForm.category,
        proficiency: skillForm.proficiency,
      });
      toast({ title: 'Employee skill saved' });
      setSkillOpen(false);
      await loadAll();
    } catch (err) {
      toast({ title: 'Failed', description: hrmError(err), variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Project Resources"
        description="Search available employees by skills, designation, and current project allocation to prevent over-allocation."
        actions={
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setSkillForm({
                employeeId: employees[0]?.id ? String(employees[0].id) : '',
                skillName: '',
                category: 'BACKEND',
                proficiency: 'INTERMEDIATE',
              });
              setSkillOpen(true);
            }}
          >
            <FontAwesomeIcon icon={faPlus} className="mr-1.5 h-3.5 w-3.5" />
            Add Employee Skill
          </Button>
        }
      />

      <HrmNotice error={error} onRetry={loadAll} />

      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2">
        <div className="relative">
          <FontAwesomeIcon icon={faMagnifyingGlass} className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search employee name, code, email..."
            className="h-9 pl-8 text-xs"
          />
        </div>
        <Input
          value={skillFilter}
          onChange={(e) => setSkillFilter(e.target.value)}
          placeholder="Filter by skill / technology (e.g. Flutter, Node.js, React)..."
          className="h-9 text-xs"
        />
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
            <tr>
              <th className="px-4 py-3">Employee</th>
              <th className="px-4 py-3">Designation & Teams</th>
              <th className="px-4 py-3">Skills</th>
              <th className="px-4 py-3">Active Projects</th>
              <th className="px-4 py-3">Allocation</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-500">Loading employees...</td></tr>
            ) : employees.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-500">No active Development Department employees match your filters.</td></tr>
            ) : (
              employees.map((emp) => (
                <tr key={emp.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{emp.name}</div>
                    <div className="text-[11px] text-slate-500">{emp.employeeCode} · {emp.email}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-slate-800">{emp.designation?.name || '—'}</div>
                    <div className="text-[11px] text-slate-500">
                      {emp.teams?.map((t) => t.name).join(', ') || 'No team'}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {(emp.skills || []).map((s) => (
                        <span key={s.id} className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                          {s.skillName} ({s.proficiency})
                        </span>
                      ))}
                      {(emp.skills || []).length === 0 && <span className="text-slate-400">—</span>}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="space-y-1">
                      {(emp.activeAssignments || []).map((a) => (
                        <div key={a.id} className="flex items-center justify-between gap-2 text-[11px] text-slate-700">
                          <span>
                            <strong>{a.projectCode || a.projectName}</strong> · {a.roleName} ({a.allocationPercent}%)
                          </span>
                          <span className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => openEditAssignment(emp, a)}
                              className="rounded p-0.5 text-slate-500 hover:bg-slate-100 hover:text-emerald-700"
                              title="Edit allocation or project"
                            >
                              <FontAwesomeIcon icon={faPenToSquare} className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveAssignment(a)}
                              className="rounded p-0.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                              title="Remove from project"
                            >
                              <FontAwesomeIcon icon={faTrash} className="h-3 w-3" />
                            </button>
                          </span>
                        </div>
                      ))}
                      {(emp.activeAssignments || []).length === 0 && (
                        <span className="text-emerald-700 font-medium">Available (0%)</span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-200">
                        <div
                          className={`h-full ${emp.isOverAllocated ? 'bg-rose-600' : 'bg-emerald-600'}`}
                          style={{ width: `${Math.min(100, emp.totalAllocationPercent || 0)}%` }}
                        />
                      </div>
                      <span className={`font-semibold ${emp.isOverAllocated ? 'text-rose-600' : 'text-slate-700'}`}>
                        {emp.totalAllocationPercent || 0}%
                      </span>
                      {emp.isOverAllocated && (
                        <FontAwesomeIcon icon={faExclamationTriangle} className="h-3.5 w-3.5 text-rose-600" title="Over-allocated (>100%)" />
                      )}
                    </div>
                    <div className="text-[10px] text-slate-500">{emp.availablePercent}% available</div>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button size="sm" variant="outline" className="h-7 px-2.5 text-[11px]" onClick={() => openAssign(emp)}>
                      <FontAwesomeIcon icon={faUserPlus} className="mr-1 h-3 w-3 text-emerald-700" />
                      Assign
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* ASSIGN / UPDATE EMPLOYEE DRAWER */}
      <FormDrawer
        open={assignOpen}
        onOpenChange={setAssignOpen}
        title={editingAssignment ? `Update Assignment — ${targetEmp?.name || 'Employee'}` : `Assign ${targetEmp?.name || 'Employee'}`}
        description={`Current allocation: ${targetEmp?.totalAllocationPercent || 0}% (${targetEmp?.availablePercent ?? 100}% available)`}
        onSubmit={handleAssignSubmit}
        submitLabel={editingAssignment ? 'Save Assignment' : 'Assign to Project'}
      >
        {targetEmp && (
          <div className="grid grid-cols-2 gap-2 rounded-lg border border-emerald-100 bg-emerald-50/50 p-3 text-xs">
            <div><span className="text-slate-500">Employee:</span> <strong>{targetEmp.name}</strong></div>
            <div><span className="text-slate-500">Employee ID:</span> <strong>{targetEmp.employeeCode || targetEmp.id}</strong></div>
            <div><span className="text-slate-500">Department:</span> <strong>{targetEmp.department?.name || 'Development'}</strong></div>
            <div><span className="text-slate-500">Designation:</span> <strong>{targetEmp.designation?.name || '—'}</strong></div>
          </div>
        )}
        <DrawerFormField label="Select Project" required>
          <Select value={assignForm.projectId} onValueChange={(v) => setAssignForm((p) => ({ ...p, projectId: v }))}>
            <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Select project" /></SelectTrigger>
            <SelectContent>
              {projects.map((p) => <SelectItem key={p.id} value={String(p.id)}>{p.name} ({p.code})</SelectItem>)}
            </SelectContent>
          </Select>
        </DrawerFormField>
        <DrawerFormField label="Project Role" required>
          <Select
            value={PROJECT_ROLES.includes(assignForm.roleName) ? assignForm.roleName : '__custom__'}
            onValueChange={(v) => {
              if (v !== '__custom__') setAssignForm((p) => ({ ...p, roleName: v }));
            }}
          >
            <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Select project role" /></SelectTrigger>
            <SelectContent>
              {PROJECT_ROLES.map((r) => (
                <SelectItem key={r} value={r}>{r}</SelectItem>
              ))}
              {!PROJECT_ROLES.includes(assignForm.roleName) && assignForm.roleName && (
                <SelectItem value="__custom__">{assignForm.roleName}</SelectItem>
              )}
            </SelectContent>
          </Select>
        </DrawerFormField>
        <div className="grid grid-cols-3 gap-3">
          <DrawerFormField label="Allocation %" required>
            <Input required type="number" min="5" max="100" value={assignForm.allocationPercent} onChange={(e) => setAssignForm((p) => ({ ...p, allocationPercent: e.target.value }))} className="h-9 text-xs" />
          </DrawerFormField>
          <DrawerFormField label="Start Date" required>
            <Input required type="date" value={assignForm.startDate} onChange={(e) => setAssignForm((p) => ({ ...p, startDate: e.target.value }))} className="h-9 text-xs" />
          </DrawerFormField>
          <DrawerFormField label="End Date">
            <Input type="date" value={assignForm.endDate} onChange={(e) => setAssignForm((p) => ({ ...p, endDate: e.target.value }))} className="h-9 text-xs" />
          </DrawerFormField>
        </div>
        <DrawerFormField label="Responsibilities / Notes">
          <Input
            value={assignForm.notes}
            onChange={(e) => setAssignForm((p) => ({ ...p, notes: e.target.value }))}
            placeholder="Key deliverables, modules, or responsibilities..."
            className="h-9 text-xs"
          />
        </DrawerFormField>
        <label className="flex items-center gap-2 text-xs text-slate-700">
          <input
            type="checkbox"
            checked={assignForm.allowOverAllocation}
            onChange={(e) => setAssignForm((p) => ({ ...p, allowOverAllocation: e.target.checked }))}
          />
          Allow over-allocation (&gt;100%) with warning
        </label>
      </FormDrawer>

      {/* ADD SKILL DRAWER */}
      <FormDrawer
        open={skillOpen}
        onOpenChange={setSkillOpen}
        title="Add / Update Employee Skill"
        description="Track developer skills and proficiency levels on existing Employee records."
        onSubmit={handleSkillSubmit}
        submitLabel="Save Skill"
      >
        <DrawerFormField label="Employee" required>
          <Select value={skillForm.employeeId} onValueChange={(v) => setSkillForm((p) => ({ ...p, employeeId: v }))}>
            <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Select employee" /></SelectTrigger>
            <SelectContent>
              {employees.map((e) => <SelectItem key={e.id} value={String(e.id)}>{e.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </DrawerFormField>
        <DrawerFormField label="Skill / Technology Name" required>
          <Input required value={skillForm.skillName} onChange={(e) => setSkillForm((p) => ({ ...p, skillName: e.target.value }))} placeholder="e.g. Flutter, NestJS, PostgreSQL" className="h-9 text-xs" />
        </DrawerFormField>
        <div className="grid grid-cols-2 gap-3">
          <DrawerFormField label="Category">
            <Select value={skillForm.category} onValueChange={(v) => setSkillForm((p) => ({ ...p, category: v }))}>
              <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                {['FRONTEND', 'BACKEND', 'MOBILE', 'DATABASE', 'DEVOPS', 'CLOUD', 'TESTING', 'INTEGRATIONS'].map((c) => (
                  <SelectItem key={c} value={c}>{c}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </DrawerFormField>
          <DrawerFormField label="Proficiency">
            <Select value={skillForm.proficiency} onValueChange={(v) => setSkillForm((p) => ({ ...p, proficiency: v }))}>
              <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                {['BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'EXPERT'].map((l) => (
                  <SelectItem key={l} value={l}>{l}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </DrawerFormField>
        </div>
      </FormDrawer>
    </div>
  );
}
