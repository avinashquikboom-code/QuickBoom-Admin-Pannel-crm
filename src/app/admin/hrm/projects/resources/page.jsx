'use client';

import * as React from 'react';
import {
  faExclamationTriangle,
  faMagnifyingGlass,
  faPlus,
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
  const [assignForm, setAssignForm] = React.useState({
    projectId: '',
    roleName: '',
    allocationPercent: '50',
    startDate: new Date().toISOString().slice(0, 10),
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
    setAssignForm({
      projectId: projects[0]?.id ? String(projects[0].id) : '',
      roleName: emp.designation?.name || 'Developer',
      allocationPercent: String(Math.min(100, Math.max(25, emp.availablePercent || 50))),
      startDate: new Date().toISOString().slice(0, 10),
      allowOverAllocation: false,
    });
    setAssignOpen(true);
  };

  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    if (!targetEmp || !assignForm.projectId) return;
    try {
      const res = await hrmProjectsApi.assignEmployee(Number(assignForm.projectId), {
        employeeId: targetEmp.id,
        roleName: assignForm.roleName.trim(),
        allocationPercent: Number(assignForm.allocationPercent),
        startDate: assignForm.startDate,
        allowOverAllocation: assignForm.allowOverAllocation,
      });
      toast({
        title: 'Employee assigned to project',
        description: res?.overAllocationWarning || undefined,
      });
      setAssignOpen(false);
      await loadAll();
    } catch (err) {
      toast({ title: 'Over-allocation blocked', description: hrmError(err), variant: 'destructive' });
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

      {error && <HrmNotice tone="error" title="Error loading resources" message={error} />}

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
              <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-500">No matching employees found.</td></tr>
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
                    {(emp.activeAssignments || []).map((a) => (
                      <div key={a.id} className="text-[11px] text-slate-700">
                        <strong>{a.projectCode || a.projectName}</strong> · {a.roleName} ({a.allocationPercent}%)
                      </div>
                    ))}
                    {(emp.activeAssignments || []).length === 0 && (
                      <span className="text-emerald-700 font-medium">Available (0%)</span>
                    )}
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

      {/* ASSIGN EMPLOYEE DRAWER */}
      <FormDrawer
        open={assignOpen}
        onOpenChange={setAssignOpen}
        title={`Assign ${targetEmp?.name || 'Employee'}`}
        description={`Current allocation: ${targetEmp?.totalAllocationPercent || 0}% (${targetEmp?.availablePercent ?? 100}% available)`}
        onSubmit={handleAssignSubmit}
        submitLabel="Assign to Project"
      >
        <DrawerFormField label="Project" required>
          <Select value={assignForm.projectId} onValueChange={(v) => setAssignForm((p) => ({ ...p, projectId: v }))}>
            <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Select project" /></SelectTrigger>
            <SelectContent>
              {projects.map((p) => <SelectItem key={p.id} value={String(p.id)}>{p.name} ({p.code})</SelectItem>)}
            </SelectContent>
          </Select>
        </DrawerFormField>
        <DrawerFormField label="Role in Project" required>
          <Input required value={assignForm.roleName} onChange={(e) => setAssignForm((p) => ({ ...p, roleName: e.target.value }))} className="h-9 text-xs" />
        </DrawerFormField>
        <div className="grid grid-cols-2 gap-3">
          <DrawerFormField label="Allocation %" required>
            <Input required type="number" min="5" max="100" value={assignForm.allocationPercent} onChange={(e) => setAssignForm((p) => ({ ...p, allocationPercent: e.target.value }))} className="h-9 text-xs" />
          </DrawerFormField>
          <DrawerFormField label="Start Date" required>
            <Input required type="date" value={assignForm.startDate} onChange={(e) => setAssignForm((p) => ({ ...p, startDate: e.target.value }))} className="h-9 text-xs" />
          </DrawerFormField>
        </div>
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
