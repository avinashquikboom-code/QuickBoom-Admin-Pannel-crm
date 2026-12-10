'use client';

import * as React from 'react';
import {
  faExclamationTriangle,
  faEye,
  faMagnifyingGlass,
  faPenToSquare,
  faPeopleGroup,
  faPlus,
  faTrash,
  faUserPlus,
  faUsers,
  faChartBar,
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
import { hrmError, loadTeams, removeTeam } from '@/modules/hrm/hrm-api';
import { HrmNotice } from '@/modules/hrm/HrmNotice';
import { hrmProjectsApi } from '@/modules/hrm/projects-api';
import {
  ProjectTeamDetailDrawer,
  ProjectTeamFormDrawer,
} from '@/modules/hrm/projects/ProjectTeamManagementDrawer';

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
  const [activeTab, setActiveTab] = React.useState('employees');
  const [teams, setTeams] = React.useState([]);
  const [teamSearch, setTeamSearch] = React.useState('');
  const [teamStatusFilter, setTeamStatusFilter] = React.useState('ALL');
  const [teamProjectFilter, setTeamProjectFilter] = React.useState('ALL');
  const [teamFormOpen, setTeamFormOpen] = React.useState(false);
  const [editingTeam, setEditingTeam] = React.useState(null);
  const [teamDetailOpen, setTeamDetailOpen] = React.useState(false);
  const [detailTeamId, setDetailTeamId] = React.useState(null);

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
      const [empRes, projRes, teamRes] = await Promise.all([
        hrmProjectsApi.getAvailableEmployees({
          search: search.trim() || undefined,
          skill: skillFilter.trim() || undefined,
        }),
        hrmProjectsApi.listProjects({ limit: 50 }),
        loadTeams({ limit: 100, status: 'ALL' }),
      ]);
      setEmployees(Array.isArray(empRes) ? empRes : []);
      setProjects(projRes?.items || []);
      setTeams(Array.isArray(teamRes?.items) ? teamRes.items : []);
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

  const totalEmployees = employees.length;
  const overAllocated = employees.filter((e) => e.isOverAllocated).length;
  const fullyAvailable = employees.filter((e) => (e.totalAllocationPercent || 0) === 0).length;
  const avgAllocation = totalEmployees
    ? Math.round(employees.reduce((s, e) => s + (e.totalAllocationPercent || 0), 0) / totalEmployees)
    : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Project Resources"
        description="Search available employees by skills, designation, and current project allocation to prevent over-allocation."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setEditingTeam(null);
                setTeamFormOpen(true);
              }}
            >
              <FontAwesomeIcon icon={faPeopleGroup} className="mr-1.5 h-3.5 w-3.5" />
              Create Team
            </Button>
            <Button
              size="sm"
              className="bg-slate-900 text-white hover:bg-slate-800"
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
          </div>
        }
      />

      <HrmNotice error={error} onRetry={loadAll} />

      {/* Stats Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Total Employees', value: totalEmployees, icon: faUsers, color: 'text-slate-900' },
          { label: 'Fully Available', value: fullyAvailable, icon: faChartBar, color: 'text-emerald-700' },
          { label: 'Over-Allocated', value: overAllocated, icon: faExclamationTriangle, color: 'text-rose-600' },
          { label: 'Avg Allocation', value: `${avgAllocation}%`, icon: faChartBar, color: 'text-blue-600' },
        ].map((s) => (
          <div key={s.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2">
              <FontAwesomeIcon icon={s.icon} className={`h-3.5 w-3.5 ${s.color}`} />
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{s.label}</span>
            </div>
            <div className={`mt-1 text-xl font-bold ${s.color}`}>{s.value}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex w-fit gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
        <button
          type="button"
          onClick={() => setActiveTab('employees')}
          className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
            activeTab === 'employees'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Development Employees ({employees.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('teams')}
          className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
            activeTab === 'teams'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Teams ({teams.length})
        </button>
      </div>

      {activeTab === 'employees' ? (
        <>
          {/* Filters */}
          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2">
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

          {/* Employee Table */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50/80">
            <tr>
              <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Employee</th>
              <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Designation & Teams</th>
              <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Skills</th>
              <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Active Projects</th>
              <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Allocation</th>
              <th className="px-4 py-3 text-right text-[10px] font-semibold uppercase tracking-wider text-slate-400">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-500">Loading employees...</td></tr>
            ) : employees.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-500">No active Development Department employees match your filters.</td></tr>
            ) : (
              employees.map((emp) => (
                <tr key={emp.id} className="hover:bg-slate-50/70 transition-colors">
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
                        <span key={s.id} className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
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
                              className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                              title="Edit allocation or project"
                            >
                              <FontAwesomeIcon icon={faPenToSquare} className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveAssignment(a)}
                              className="rounded p-0.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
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
                      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-200">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${emp.isOverAllocated ? 'bg-rose-600' : 'bg-slate-900'}`}
                          style={{ width: `${Math.min(100, emp.totalAllocationPercent || 0)}%` }}
                        />
                      </div>
                      <span className={`text-xs font-semibold ${emp.isOverAllocated ? 'text-rose-600' : 'text-slate-700'}`}>
                        {emp.totalAllocationPercent || 0}%
                      </span>
                      {emp.isOverAllocated && (
                        <FontAwesomeIcon icon={faExclamationTriangle} className="h-3.5 w-3.5 text-rose-600" title="Over-allocated (>100%)" />
                      )}
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5">{emp.availablePercent}% available</div>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button size="sm" variant="outline" className="h-7 px-2.5 text-[11px]" onClick={() => openAssign(emp)}>
                      <FontAwesomeIcon icon={faUserPlus} className="mr-1 h-3 w-3" />
                      Assign
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
        </>
      ) : (() => {
        const filteredTeams = teams.filter((t) => {
          if (teamStatusFilter === 'ACTIVE' && !t.isActive) return false;
          if (teamStatusFilter === 'INACTIVE' && t.isActive) return false;
          if (
            teamProjectFilter !== 'ALL' &&
            !(t.assignedProjects || []).some((p) => String(p.id) === teamProjectFilter)
          ) {
            return false;
          }
          const q = teamSearch.trim().toLowerCase();
          if (!q) return true;
          const nameMatch = String(t.name || '').toLowerCase().includes(q);
          const leadMatch = String(t.leader?.name || '').toLowerCase().includes(q);
          const memberMatch = (t.members || []).some((m) =>
            String(m.employee?.name || '').toLowerCase().includes(q),
          );
          const projMatch = (t.assignedProjects || []).some((p) =>
            String(p.name || '').toLowerCase().includes(q),
          );
          return nameMatch || leadMatch || memberMatch || projMatch;
        });

        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-3">
              <div className="relative">
                <FontAwesomeIcon icon={faMagnifyingGlass} className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <Input
                  value={teamSearch}
                  onChange={(e) => setTeamSearch(e.target.value)}
                  placeholder="Search team name, member, or project..."
                  className="h-9 pl-8 text-xs"
                />
              </div>
              <Select value={teamProjectFilter} onValueChange={setTeamProjectFilter}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder="All Projects" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Projects</SelectItem>
                  {projects.map((p) => (
                    <SelectItem key={p.id} value={String(p.id)}>
                      {p.name} ({p.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={teamStatusFilter} onValueChange={setTeamStatusFilter}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder="All Statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Statuses</SelectItem>
                  <SelectItem value="ACTIVE">Active</SelectItem>
                  <SelectItem value="INACTIVE">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50/80">
                  <tr>
                    <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Team Name</th>
                    <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Team Lead</th>
                    <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Total Employees</th>
                    <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Team Members</th>
                    <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Assigned Projects</th>
                    <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Status</th>
                    <th className="px-4 py-3 text-right text-[10px] font-semibold uppercase tracking-wider text-slate-400">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-500">Loading teams...</td></tr>
                  ) : filteredTeams.length === 0 ? (
                    <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-500">No teams match your filters.</td></tr>
                  ) : (
                    filteredTeams.map((t) => (
                      <tr key={t.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => {
                              setDetailTeamId(t.id);
                              setTeamDetailOpen(true);
                            }}
                            className="text-left font-semibold text-slate-900 hover:text-emerald-700"
                          >
                            {t.name}
                          </button>
                          {t.cleanDescription && (
                            <div className="text-[11px] text-slate-500 line-clamp-1">{t.cleanDescription}</div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-slate-700">{t.leader?.name || 'Unassigned'}</td>
                        <td className="px-4 py-3 font-semibold text-slate-800">{t.memberCount ?? t.members?.length ?? 0}</td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1">
                            {(t.members || []).slice(0, 3).map((m) => (
                              <span key={m.id} className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-700">
                                {m.employee?.name || `Emp #${m.employeeId}`}
                              </span>
                            ))}
                            {(t.members || []).length > 3 && (
                              <span className="text-[10px] text-slate-400">+{t.members.length - 3}</span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1">
                            {(t.assignedProjects || []).length === 0 ? (
                              <span className="text-slate-400">—</span>
                            ) : (
                              t.assignedProjects.map((p) => (
                                <span key={p.id} className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                                  {p.name}
                                </span>
                              ))
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${t.isActive ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-slate-200 bg-slate-100 text-slate-500'}`}>
                            {t.isActive ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setDetailTeamId(t.id);
                                setTeamDetailOpen(true);
                              }}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                              title="View team details"
                            >
                              <FontAwesomeIcon icon={faEye} className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingTeam(t);
                                setTeamFormOpen(true);
                              }}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                              title="Edit team"
                            >
                              <FontAwesomeIcon icon={faPenToSquare} className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                if (!window.confirm(`Deactivate team "${t.name}"? Existing project task history will be preserved.`)) return;
                                try {
                                  await removeTeam(t.id, false);
                                  toast({ title: 'Team deactivated' });
                                  await loadAll();
                                } catch (err) {
                                  toast({ title: 'Failed', description: hrmError(err), variant: 'destructive' });
                                }
                              }}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              title="Deactivate team"
                            >
                              <FontAwesomeIcon icon={faTrash} className="h-3.5 w-3.5" />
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
        );
      })()}

      <FormDrawer
        open={assignOpen}
        onOpenChange={setAssignOpen}
        title={editingAssignment ? `Update Assignment — ${targetEmp?.name || 'Employee'}` : `Assign ${targetEmp?.name || 'Employee'}`}
        description={`Current allocation: ${targetEmp?.totalAllocationPercent || 0}% (${targetEmp?.availablePercent ?? 100}% available)`}
        onSubmit={handleAssignSubmit}
        submitLabel={editingAssignment ? 'Save Assignment' : 'Assign to Project'}
      >
        {targetEmp && (
          <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs">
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

      <ProjectTeamFormDrawer
        open={teamFormOpen}
        onOpenChange={setTeamFormOpen}
        editingTeam={editingTeam}
        employees={employees}
        onSaved={loadAll}
      />

      <ProjectTeamDetailDrawer
        open={teamDetailOpen}
        onOpenChange={setTeamDetailOpen}
        teamId={detailTeamId}
        employees={employees}
        projects={projects}
        onEditTeam={(t) => {
          setEditingTeam(t);
          setTeamFormOpen(true);
        }}
        onUpdated={loadAll}
      />
    </div>
  );
}
