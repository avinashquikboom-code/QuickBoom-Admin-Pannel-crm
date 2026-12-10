'use client';

import * as React from 'react';
import {
  faCheck,
  faMagnifyingGlass,
  faPeopleGroup,
  faTrash,
  faUserPlus,
  faUsers,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@/components/icons/FontAwesomeIcon';
import { FormDrawer } from '@/components/common/drawers/FormDrawer';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { toast } from '@/hooks/use-toast';
import { hrmError } from '@/modules/hrm/hrm-api';
import { hrmProjectsApi } from '@/modules/hrm/projects-api';

function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'EV';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function Avatar({ src, name, size = 'h-9 w-9' }) {
  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className={`${size} shrink-0 rounded-full border border-slate-200 object-cover`}
      />
    );
  }
  return (
    <div
      className={`${size} flex shrink-0 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-xs font-bold text-emerald-700`}
    >
      {getInitials(name)}
    </div>
  );
}

export function ProjectResourceAssignDrawer({
  open,
  onOpenChange,
  project,
  initialTab = 'employees',
  onUpdated,
}) {
  const [activeTab, setActiveTab] = React.useState(initialTab);
  const [loading, setLoading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState('');

  const [employees, setEmployees] = React.useState([]);
  const [teams, setTeams] = React.useState([]);
  const [assignedEmployees, setAssignedEmployees] = React.useState([]);
  const [assignedTeams, setAssignedTeams] = React.useState([]);

  const [empSearch, setEmpSearch] = React.useState('');
  const [teamSearch, setTeamSearch] = React.useState('');

  const [selectedEmployeeIds, setSelectedEmployeeIds] = React.useState([]);
  const [selectedTeamIds, setSelectedTeamIds] = React.useState([]);

  const [roleOverride, setRoleOverride] = React.useState('');
  const [allocationPercent, setAllocationPercent] = React.useState('50');
  const [startDate, setStartDate] = React.useState(() => new Date().toISOString().slice(0, 10));

  React.useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
      setSelectedEmployeeIds([]);
      setSelectedTeamIds([]);
      setEmpSearch('');
      setTeamSearch('');
      setError('');
    }
  }, [open, initialTab, project?.id]);

  const loadData = React.useCallback(async () => {
    if (!open || !project?.id) return;
    setLoading(true);
    setError('');
    try {
      const [empRes, teamRes, projAssignRes, projTeamsRes] = await Promise.all([
        hrmProjectsApi.getAvailableEmployees(),
        hrmProjectsApi.getAvailableTeams({ limit: 100 }),
        hrmProjectsApi.listProjectAssignments(project.id, false),
        hrmProjectsApi.listProjectTeams(project.id, false),
      ]);
      setEmployees(Array.isArray(empRes) ? empRes : []);
      setTeams(Array.isArray(teamRes?.items) ? teamRes.items : []);
      setAssignedEmployees(Array.isArray(projAssignRes) ? projAssignRes : []);
      setAssignedTeams(Array.isArray(projTeamsRes) ? projTeamsRes : []);
    } catch (err) {
      setError(hrmError(err));
    } finally {
      setLoading(false);
    }
  }, [open, project?.id]);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  const assignedEmpMap = React.useMemo(() => {
    const map = new Map();
    for (const a of assignedEmployees) {
      if (a.isActive) map.set(a.employeeId, a);
    }
    return map;
  }, [assignedEmployees]);

  const assignedTeamMap = React.useMemo(() => {
    const map = new Map();
    for (const pt of assignedTeams) {
      if (pt.isActive) map.set(pt.teamId, pt);
    }
    return map;
  }, [assignedTeams]);

  const filteredEmployees = React.useMemo(() => {
    const q = empSearch.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter((e) => {
      const name = String(e.name || '').toLowerCase();
      const code = String(e.employeeCode || '').toLowerCase();
      const email = String(e.email || '').toLowerCase();
      const desig = String(e.designation?.name || '').toLowerCase();
      return name.includes(q) || code.includes(q) || email.includes(q) || desig.includes(q);
    });
  }, [employees, empSearch]);

  const filteredTeams = React.useMemo(() => {
    const q = teamSearch.trim().toLowerCase();
    if (!q) return teams;
    return teams.filter((t) => {
      const name = String(t.name || '').toLowerCase();
      const lead = String(t.leader?.name || '').toLowerCase();
      const desc = String(t.description || '').toLowerCase();
      return name.includes(q) || lead.includes(q) || desc.includes(q);
    });
  }, [teams, teamSearch]);

  const toggleEmployee = (empId) => {
    if (assignedEmpMap.has(empId)) return;
    setSelectedEmployeeIds((prev) =>
      prev.includes(empId) ? prev.filter((id) => id !== empId) : [...prev, empId],
    );
  };

  const toggleTeam = (teamId) => {
    if (assignedTeamMap.has(teamId)) return;
    setSelectedTeamIds((prev) =>
      prev.includes(teamId) ? prev.filter((id) => id !== teamId) : [...prev, teamId],
    );
  };

  const handleSave = async () => {
    if (!project?.id) return;
    setSaving(true);
    try {
      if (activeTab === 'employees') {
        if (selectedEmployeeIds.length === 0) {
          toast({
            title: 'Select at least one employee',
            variant: 'destructive',
          });
          setSaving(false);
          return;
        }
        const res = await hrmProjectsApi.bulkAssignEmployees(project.id, {
          employeeIds: selectedEmployeeIds,
          roleName: roleOverride.trim() || undefined,
          allocationPercent: Number(allocationPercent || 50),
          startDate,
        });
        toast({
          title: `${res?.assignedCount || 0} employee(s) assigned`,
          description:
            res?.skippedCount > 0
              ? `${res.skippedCount} already assigned employee(s) were skipped.`
              : undefined,
        });
        setSelectedEmployeeIds([]);
      } else {
        if (selectedTeamIds.length === 0) {
          toast({
            title: 'Select at least one team',
            variant: 'destructive',
          });
          setSaving(false);
          return;
        }
        const res = await hrmProjectsApi.assignTeamsToProject(project.id, {
          teamIds: selectedTeamIds,
        });
        toast({
          title: `${res?.assignedCount || 0} team(s) assigned`,
          description: `${res?.syncedEmployeeCount || 0} eligible Development member(s) synced to project resources.`,
        });
        setSelectedTeamIds([]);
      }
      await loadData();
      if (onUpdated) await onUpdated(project.id);
    } catch (err) {
      toast({
        title: 'Assignment failed',
        description: hrmError(err),
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveEmployee = async (assignment) => {
    if (!assignment?.id) return;
    const empName = `${assignment.employee?.firstName || ''} ${assignment.employee?.lastName || ''}`.trim() || 'employee';
    if (!window.confirm(`Remove ${empName} from ${project?.name}? Existing tasks and task history will be preserved.`)) {
      return;
    }
    try {
      const res = await hrmProjectsApi.removeAssignment(assignment.id);
      toast({
        title: 'Employee removed from project',
        description:
          res?.preservedOpenTaskCount > 0
            ? `${res.preservedOpenTaskCount} existing open task(s) remain preserved in task history.`
            : undefined,
      });
      await loadData();
      if (onUpdated) await onUpdated(project.id);
    } catch (err) {
      toast({ title: 'Remove failed', description: hrmError(err), variant: 'destructive' });
    }
  };

  const handleRemoveTeam = async (pt) => {
    if (!pt?.teamId || !project?.id) return;
    const teamName = pt.team?.name || 'team';
    if (!window.confirm(`Remove team "${teamName}" from ${project.name}? Team-only synced members without other team assignments will be unassigned safely.`)) {
      return;
    }
    try {
      const res = await hrmProjectsApi.removeTeamFromProject(project.id, pt.teamId);
      toast({
        title: 'Team removed from project',
        description: `${res?.deactivatedEmployeeCount || 0} team-only member assignment(s) updated.`,
      });
      await loadData();
      if (onUpdated) await onUpdated(project.id);
    } catch (err) {
      toast({ title: 'Remove failed', description: hrmError(err), variant: 'destructive' });
    }
  };

  const selectedEmployeesList = employees.filter((e) => selectedEmployeeIds.includes(e.id));
  const selectedTeamsList = teams.filter((t) => selectedTeamIds.includes(t.id));

  return (
    <FormDrawer
      open={open}
      onOpenChange={onOpenChange}
      title={project ? `Assign Resources · ${project.name}` : 'Assign Resources'}
      description="Assign active Development Department employees or existing teams to this project."
      widthClass="w-full sm:max-w-2xl"
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <div className="text-xs text-slate-500">
            {activeTab === 'employees'
              ? `${selectedEmployeeIds.length} employee(s) selected`
              : `${selectedTeamIds.length} team(s) selected`}
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              disabled={
                saving ||
                (activeTab === 'employees'
                  ? selectedEmployeeIds.length === 0
                  : selectedTeamIds.length === 0)
              }
              onClick={handleSave}
            >
              {saving
                ? 'Saving...'
                : activeTab === 'employees'
                  ? `Assign Employees (${selectedEmployeeIds.length})`
                  : `Assign Teams (${selectedTeamIds.length})`}
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Tabs */}
        <div className="flex gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
          <button
            type="button"
            onClick={() => setActiveTab('employees')}
            className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition ${
              activeTab === 'employees'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FontAwesomeIcon icon={faUserPlus} className="h-3.5 w-3.5" />
            Assign Employees ({assignedEmpMap.size})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('teams')}
            className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition ${
              activeTab === 'teams'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FontAwesomeIcon icon={faPeopleGroup} className="h-3.5 w-3.5" />
            Assign Teams ({assignedTeamMap.size})
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700">
            {error}
          </div>
        )}

        {activeTab === 'employees' ? (
          <div className="space-y-3">
            <div className="relative">
              <FontAwesomeIcon
                icon={faMagnifyingGlass}
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              />
              <Input
                value={empSearch}
                onChange={(e) => setEmpSearch(e.target.value)}
                placeholder="Search Development employees by name, ID, designation, or email..."
                className="pl-9 text-xs"
              />
            </div>

            {selectedEmployeesList.length > 0 && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-emerald-800">
                    Selected Employees ({selectedEmployeesList.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedEmployeeIds([])}
                    className="text-[11px] font-medium text-emerald-700 hover:underline"
                  >
                    Clear all
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedEmployeesList.map((e) => (
                    <span
                      key={e.id}
                      className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-800"
                    >
                      {e.name}
                      <button
                        type="button"
                        onClick={() => toggleEmployee(e.id)}
                        className="text-slate-400 hover:text-rose-600"
                      >
                        <FontAwesomeIcon icon={faXmark} className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-[10px] font-semibold uppercase text-slate-500">
                      Role Override (Optional)
                    </label>
                    <Input
                      value={roleOverride}
                      onChange={(e) => setRoleOverride(e.target.value)}
                      placeholder="Uses designation"
                      className="h-8 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] font-semibold uppercase text-slate-500">
                      Allocation %
                    </label>
                    <Input
                      type="number"
                      min="5"
                      max="100"
                      value={allocationPercent}
                      onChange={(e) => setAllocationPercent(e.target.value)}
                      className="h-8 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] font-semibold uppercase text-slate-500">
                      Start Date
                    </label>
                    <Input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="h-8 text-xs"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Employee List */}
            <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
              {loading ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-16 animate-pulse rounded-xl border border-slate-100 bg-slate-100"
                  />
                ))
              ) : filteredEmployees.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-xs text-slate-400">
                  No active Development Department employees match your search.
                </div>
              ) : (
                filteredEmployees.map((emp) => {
                  const existingAssign = assignedEmpMap.get(emp.id);
                  const isAssigned = Boolean(existingAssign);
                  const isSelected = selectedEmployeeIds.includes(emp.id);
                  return (
                    <div
                      key={emp.id}
                      onClick={() => !isAssigned && toggleEmployee(emp.id)}
                      className={`flex items-center justify-between gap-3 rounded-xl border p-3 transition ${
                        isAssigned
                          ? 'border-slate-200 bg-slate-50/80'
                          : isSelected
                            ? 'cursor-pointer border-emerald-500 bg-emerald-50/40'
                            : 'cursor-pointer border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border text-[10px] ${
                            isAssigned
                              ? 'border-slate-300 bg-slate-200 text-slate-500'
                              : isSelected
                                ? 'border-emerald-600 bg-emerald-600 text-white'
                                : 'border-slate-300 bg-white'
                          }`}
                        >
                          {(isSelected || isAssigned) && (
                            <FontAwesomeIcon icon={faCheck} className="h-2.5 w-2.5" />
                          )}
                        </div>
                        <Avatar src={emp.profileImage} name={emp.name} />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate text-xs font-semibold text-slate-900">
                              {emp.name}
                            </span>
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
                              {emp.employeeCode || `EMP-${emp.id}`}
                            </span>
                          </div>
                          <div className="truncate text-[11px] text-slate-500">
                            {emp.designation?.name || 'Developer'} · {emp.email || '—'}
                          </div>
                          {emp.activeAssignments?.length > 0 && (
                            <div className="mt-1 flex flex-wrap gap-1">
                              {emp.activeAssignments.slice(0, 2).map((a) => (
                                <span
                                  key={a.id}
                                  className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-600"
                                >
                                  {a.projectName} ({a.allocationPercent}%)
                                </span>
                              ))}
                              {emp.activeAssignments.length > 2 && (
                                <span className="text-[10px] text-slate-400">
                                  +{emp.activeAssignments.length - 2} more
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {isAssigned ? (
                          <div className="flex items-center gap-1.5">
                            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                              Assigned
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRemoveEmployee(existingAssign);
                              }}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              title="Remove from project"
                            >
                              <FontAwesomeIcon icon={faTrash} className="h-3 w-3" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] font-semibold text-slate-500">
                            {emp.availablePercent}% free
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="relative">
              <FontAwesomeIcon
                icon={faMagnifyingGlass}
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              />
              <Input
                value={teamSearch}
                onChange={(e) => setTeamSearch(e.target.value)}
                placeholder="Search teams by team name, lead, or description..."
                className="pl-9 text-xs"
              />
            </div>

            {selectedTeamsList.length > 0 && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-emerald-800">
                    Selected Teams ({selectedTeamsList.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedTeamIds([])}
                    className="text-[11px] font-medium text-emerald-700 hover:underline"
                  >
                    Clear all
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedTeamsList.map((t) => (
                    <span
                      key={t.id}
                      className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-800"
                    >
                      {t.name} ({t.eligibleDevMemberCount} Dev)
                      <button
                        type="button"
                        onClick={() => toggleTeam(t.id)}
                        className="text-slate-400 hover:text-rose-600"
                      >
                        <FontAwesomeIcon icon={faXmark} className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
              {loading ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-16 animate-pulse rounded-xl border border-slate-100 bg-slate-100"
                  />
                ))
              ) : filteredTeams.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-xs text-slate-400">
                  No active teams found.
                </div>
              ) : (
                filteredTeams.map((team) => {
                  const existingTeam = assignedTeamMap.get(team.id);
                  const isAssigned = Boolean(existingTeam);
                  const isSelected = selectedTeamIds.includes(team.id);
                  return (
                    <div
                      key={team.id}
                      onClick={() => !isAssigned && toggleTeam(team.id)}
                      className={`flex items-center justify-between gap-3 rounded-xl border p-3 transition ${
                        isAssigned
                          ? 'border-slate-200 bg-slate-50/80'
                          : isSelected
                            ? 'cursor-pointer border-emerald-500 bg-emerald-50/40'
                            : 'cursor-pointer border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border text-[10px] ${
                            isAssigned
                              ? 'border-slate-300 bg-slate-200 text-slate-500'
                              : isSelected
                                ? 'border-emerald-600 bg-emerald-600 text-white'
                                : 'border-slate-300 bg-white'
                          }`}
                        >
                          {(isSelected || isAssigned) && (
                            <FontAwesomeIcon icon={faCheck} className="h-2.5 w-2.5" />
                          )}
                        </div>
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                          <FontAwesomeIcon icon={faUsers} className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-slate-900">
                            {team.name}
                          </div>
                          <div className="truncate text-[11px] text-slate-500">
                            Lead: {team.leader?.name || 'Unassigned'} · {team.memberCount} member(s) ({team.eligibleDevMemberCount} Development)
                          </div>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {isAssigned ? (
                          <>
                            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                              Assigned
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRemoveTeam(existingTeam);
                              }}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              title="Remove team from project"
                            >
                              <FontAwesomeIcon icon={faTrash} className="h-3 w-3" />
                            </button>
                          </>
                        ) : (
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                            {team.memberCount} members
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </FormDrawer>
  );
}
