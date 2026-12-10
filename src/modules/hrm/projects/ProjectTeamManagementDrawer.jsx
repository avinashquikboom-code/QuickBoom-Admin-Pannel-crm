'use client';

import * as React from 'react';
import {
  faCheck,
  faFolderOpen,
  faMagnifyingGlass,
  faPen,
  faPlus,
  faTrash,
  faUserTie,
  faUsers,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@/components/icons/FontAwesomeIcon';
import { FormDrawer, DrawerFormField } from '@/components/common/drawers/FormDrawer';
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
import { toast } from '@/hooks/use-toast';
import {
  addTeamMember,
  getTeam,
  hrmError,
  removeTeamMember,
  saveTeam,
} from '@/modules/hrm/hrm-api';
import { hrmProjectsApi } from '@/modules/hrm/projects-api';

function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'TM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function Avatar({ src, name, size = 'h-8 w-8' }) {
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
      className={`${size} flex shrink-0 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-[10px] font-bold text-emerald-700`}
    >
      {getInitials(name)}
    </div>
  );
}

export function ProjectTeamFormDrawer({
  open,
  onOpenChange,
  editingTeam = null,
  employees = [],
  onSaved,
}) {
  const [saving, setSaving] = React.useState(false);
  const [empSearch, setEmpSearch] = React.useState('');
  const [form, setForm] = React.useState({
    name: '',
    description: '',
    leaderId: '',
    memberIds: [],
    isActive: true,
  });

  React.useEffect(() => {
    if (!open) return;
    setEmpSearch('');
    if (editingTeam) {
      const existingMemberIds = (editingTeam.members || [])
        .map((m) => Number(m.employeeId || m.employee?.id))
        .filter((id) => id > 0);
      const leaderId = editingTeam.leaderId ? Number(editingTeam.leaderId) : null;
      if (leaderId && !existingMemberIds.includes(leaderId)) {
        existingMemberIds.push(leaderId);
      }
      setForm({
        name: editingTeam.name || '',
        description: editingTeam.cleanDescription ?? editingTeam.description ?? '',
        leaderId: leaderId ? String(leaderId) : '',
        memberIds: Array.from(new Set(existingMemberIds)),
        isActive: editingTeam.isActive !== false,
      });
    } else {
      setForm({
        name: '',
        description: '',
        leaderId: '',
        memberIds: [],
        isActive: true,
      });
    }
  }, [open, editingTeam]);

  const filteredEmployees = React.useMemo(() => {
    const q = empSearch.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter((e) => {
      const name = String(e.name || '').toLowerCase();
      const code = String(e.employeeCode || '').toLowerCase();
      const desig = String(e.designation?.name || '').toLowerCase();
      const email = String(e.email || '').toLowerCase();
      return name.includes(q) || code.includes(q) || desig.includes(q) || email.includes(q);
    });
  }, [employees, empSearch]);

  const handleLeaderChange = (val) => {
    const numId = val && val !== 'NONE' ? Number(val) : null;
    setForm((prev) => {
      const nextMembers = new Set(prev.memberIds);
      if (numId) nextMembers.add(numId);
      return {
        ...prev,
        leaderId: numId ? String(numId) : '',
        memberIds: Array.from(nextMembers),
      };
    });
  };

  const toggleMember = (empId) => {
    const numId = Number(empId);
    if (form.leaderId && Number(form.leaderId) === numId) {
      toast({
        title: 'Team Lead must remain a member',
        description: 'Change the Team Lead first before removing them from members.',
      });
      return;
    }
    setForm((prev) => ({
      ...prev,
      memberIds: prev.memberIds.includes(numId)
        ? prev.memberIds.filter((id) => id !== numId)
        : [...prev.memberIds, numId],
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast({ title: 'Team name is required', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      await saveTeam(
        {
          name: form.name.trim(),
          description: form.description.trim() || undefined,
          leaderId: form.leaderId ? Number(form.leaderId) : undefined,
          memberIds: form.memberIds,
          isActive: form.isActive,
          devOnly: true,
        },
        editingTeam?.id,
      );
      toast({ title: editingTeam ? 'Team updated' : 'Team created' });
      onOpenChange(false);
      if (onSaved) await onSaved();
    } catch (err) {
      toast({
        title: 'Failed to save team',
        description: hrmError(err),
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const selectedMembers = employees.filter((e) => form.memberIds.includes(e.id));

  return (
    <FormDrawer
      open={open}
      onOpenChange={onOpenChange}
      title={editingTeam ? `Edit Team · ${editingTeam.name}` : 'Create Development Team'}
      description="Create and manage teams using active Development Department employees."
      widthClass="w-full sm:max-w-2xl"
      onSubmit={handleSubmit}
      submitLabel={saving ? 'Saving...' : editingTeam ? 'Save Changes' : 'Create Team'}
      submitDisabled={saving}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <DrawerFormField label="Team Name" required>
            <Input
              required
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="e.g. Mobile Flutter Squad"
              className="text-xs"
            />
          </DrawerFormField>
          <DrawerFormField label="Team Status">
            <Select
              value={form.isActive ? 'ACTIVE' : 'INACTIVE'}
              onValueChange={(v) => setForm((p) => ({ ...p, isActive: v === 'ACTIVE' }))}
            >
              <SelectTrigger className="h-9 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ACTIVE">Active</SelectItem>
                <SelectItem value="INACTIVE">Inactive</SelectItem>
              </SelectContent>
            </Select>
          </DrawerFormField>
        </div>

        <DrawerFormField label="Team Description">
          <Textarea
            rows={2}
            value={form.description}
            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            placeholder="Describe this team's scope, stack, or responsibilities..."
            className="text-xs"
          />
        </DrawerFormField>

        <DrawerFormField label="Team Lead (automatically included as a team member)">
          <Select value={form.leaderId || 'NONE'} onValueChange={handleLeaderChange}>
            <SelectTrigger className="h-9 text-xs">
              <SelectValue placeholder="Select Team Lead" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="NONE">Unassigned</SelectItem>
              {employees.map((emp) => (
                <SelectItem key={emp.id} value={String(emp.id)}>
                  {emp.name} ({emp.employeeCode || `EMP-${emp.id}`}) · {emp.designation?.name || 'Dev'}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </DrawerFormField>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-slate-700">
              Team Members ({form.memberIds.length} selected)
            </label>
            <span className="text-[11px] text-slate-400">Active Development Department only</span>
          </div>

          {selectedMembers.length > 0 && (
            <div className="flex flex-wrap gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/40 p-2.5">
              {selectedMembers.map((m) => {
                const isLead = form.leaderId && Number(form.leaderId) === m.id;
                return (
                  <span
                    key={m.id}
                    className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-800"
                  >
                    {m.name}
                    {isLead && (
                      <span className="rounded bg-emerald-100 px-1 text-[9px] font-bold text-emerald-700">
                        LEAD
                      </span>
                    )}
                    {!isLead && (
                      <button
                        type="button"
                        onClick={() => toggleMember(m.id)}
                        className="text-slate-400 hover:text-rose-600"
                      >
                        <FontAwesomeIcon icon={faXmark} className="h-3 w-3" />
                      </button>
                    )}
                  </span>
                );
              })}
            </div>
          )}

          <div className="relative">
            <FontAwesomeIcon
              icon={faMagnifyingGlass}
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
            />
            <Input
              value={empSearch}
              onChange={(e) => setEmpSearch(e.target.value)}
              placeholder="Search Development employees by name, ID, designation..."
              className="pl-9 text-xs"
            />
          </div>

          <div className="max-h-64 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 p-2">
            {filteredEmployees.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400">
                No active Development Department employees found.
              </div>
            ) : (
              filteredEmployees.map((emp) => {
                const selected = form.memberIds.includes(emp.id);
                const isLead = form.leaderId && Number(form.leaderId) === emp.id;
                return (
                  <div
                    key={emp.id}
                    onClick={() => toggleMember(emp.id)}
                    className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg border p-2 transition ${
                      selected
                        ? 'border-emerald-400 bg-emerald-50/40'
                        : 'border-transparent hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[9px] ${
                          selected
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {selected && <FontAwesomeIcon icon={faCheck} className="h-2.5 w-2.5" />}
                      </div>
                      <Avatar src={emp.profileImage} name={emp.name} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-semibold text-slate-900">
                            {emp.name}
                          </span>
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
                            {emp.employeeCode || `EMP-${emp.id}`}
                          </span>
                          {isLead && (
                            <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700">
                              Team Lead
                            </span>
                          )}
                        </div>
                        <div className="truncate text-[11px] text-slate-500">
                          {emp.designation?.name || 'Developer'} · {emp.department?.name || 'Development'}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </FormDrawer>
  );
}

export function ProjectTeamDetailDrawer({
  open,
  onOpenChange,
  teamId,
  employees = [],
  projects = [],
  onEditTeam,
  onUpdated,
}) {
  const [loading, setLoading] = React.useState(false);
  const [team, setTeam] = React.useState(null);
  const [addEmpId, setAddEmpId] = React.useState('');
  const [assignProjectId, setAssignProjectId] = React.useState('');
  const [busy, setBusy] = React.useState(false);

  const loadDetail = React.useCallback(async () => {
    if (!open || !teamId) return;
    setLoading(true);
    try {
      const res = await getTeam(teamId);
      setTeam(res);
    } catch (err) {
      toast({ title: 'Failed to load team', description: hrmError(err), variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [open, teamId]);

  React.useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const memberIds = new Set((team?.members || []).map((m) => m.employeeId));
  const addableEmployees = employees.filter((e) => !memberIds.has(e.id));

  const assignedProjectIds = new Set((team?.assignedProjects || []).map((p) => p.id));
  const assignableProjects = projects.filter((p) => !assignedProjectIds.has(p.id));

  const handleAddMember = async () => {
    if (!addEmpId || !team?.id) return;
    setBusy(true);
    try {
      await addTeamMember(team.id, { employeeId: Number(addEmpId), devOnly: true });
      toast({ title: 'Employee added to team' });
      setAddEmpId('');
      await loadDetail();
      if (onUpdated) await onUpdated();
    } catch (err) {
      toast({ title: 'Failed', description: hrmError(err), variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveMember = async (member) => {
    if (!team?.id || !member?.employeeId) return;
    if (team.leaderId === member.employeeId) {
      toast({
        title: 'Cannot remove Team Lead',
        description: 'Edit the team to change Team Lead first.',
        variant: 'destructive',
      });
      return;
    }
    const name = member.employee?.name || 'employee';
    if (!window.confirm(`Remove ${name} from ${team.name}? Any project task history will be preserved.`)) {
      return;
    }
    setBusy(true);
    try {
      await removeTeamMember(team.id, member.employeeId);
      toast({ title: 'Member removed from team' });
      await loadDetail();
      if (onUpdated) await onUpdated();
    } catch (err) {
      toast({ title: 'Failed', description: hrmError(err), variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  const handleAssignProject = async () => {
    if (!assignProjectId || !team?.id) return;
    setBusy(true);
    try {
      const res = await hrmProjectsApi.assignTeamsToProject(Number(assignProjectId), {
        teamIds: [team.id],
      });
      toast({
        title: 'Team assigned to project',
        description: `${res?.syncedEmployeeCount || 0} member(s) synced to project resources.`,
      });
      setAssignProjectId('');
      await loadDetail();
      if (onUpdated) await onUpdated();
    } catch (err) {
      toast({ title: 'Assignment failed', description: hrmError(err), variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormDrawer
      open={open}
      onOpenChange={onOpenChange}
      title={team ? team.name : 'Team Details'}
      description={team?.cleanDescription || team?.description || 'View team members, lead, and assigned projects.'}
      widthClass="w-full sm:max-w-2xl"
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              if (team && onEditTeam) {
                onOpenChange(false);
                onEditTeam(team);
              }
            }}
            disabled={!team}
          >
            <FontAwesomeIcon icon={faPen} className="mr-1.5 h-3 w-3" />
            Edit Team
          </Button>
          <Button type="button" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </div>
      }
    >
      {loading || !team ? (
        <div className="space-y-3">
          <div className="h-20 animate-pulse rounded-xl bg-slate-100" />
          <div className="h-32 animate-pulse rounded-xl bg-slate-100" />
        </div>
      ) : (
        <div className="space-y-5 text-xs">
          {/* Summary */}
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:grid-cols-3">
            <div>
              <div className="text-[10px] font-semibold uppercase text-slate-400">Team Lead</div>
              <div className="mt-1 flex items-center gap-2 font-semibold text-slate-900">
                <FontAwesomeIcon icon={faUserTie} className="h-3.5 w-3.5 text-emerald-600" />
                {team.leader?.name || 'Unassigned'}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase text-slate-400">Members</div>
              <div className="mt-1 flex items-center gap-2 font-semibold text-slate-900">
                <FontAwesomeIcon icon={faUsers} className="h-3.5 w-3.5 text-blue-600" />
                {team.members?.length || 0} member(s)
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase text-slate-400">Created / Status</div>
              <div className="mt-1 flex items-center gap-2">
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                    team.isActive
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-slate-200 bg-slate-100 text-slate-500'
                  }`}
                >
                  {team.isActive ? 'ACTIVE' : 'INACTIVE'}
                </span>
                <span className="text-[11px] text-slate-500">
                  {team.createdAt ? new Date(team.createdAt).toLocaleDateString('en-IN') : '—'}
                </span>
              </div>
            </div>
          </div>

          {/* Assigned Projects */}
          <div className="space-y-2.5">
            <div className="font-semibold text-slate-900">
              Assigned Projects ({team.assignedProjects?.length || 0})
            </div>
            <div className="flex flex-wrap gap-2">
              <Select value={assignProjectId} onValueChange={setAssignProjectId}>
                <SelectTrigger className="h-8 flex-1 text-xs">
                  <SelectValue placeholder="Assign this team to a project..." />
                </SelectTrigger>
                <SelectContent>
                  {assignableProjects.map((p) => (
                    <SelectItem key={p.id} value={String(p.id)}>
                      {p.name} ({p.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                type="button"
                size="sm"
                disabled={!assignProjectId || busy}
                onClick={handleAssignProject}
              >
                <FontAwesomeIcon icon={faPlus} className="mr-1 h-3 w-3" />
                Assign Project
              </Button>
            </div>
            {(team.assignedProjects || []).length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 py-4 text-center text-[11px] text-slate-400">
                Not assigned to any project yet.
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {team.assignedProjects.map((p) => (
                  <span
                    key={p.id}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-800"
                  >
                    <FontAwesomeIcon icon={faFolderOpen} className="h-3 w-3 text-emerald-600" />
                    {p.name} ({p.code})
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Team Members */}
          <div className="space-y-2.5">
            <div className="font-semibold text-slate-900">
              Team Members ({team.members?.length || 0})
            </div>
            <div className="flex flex-wrap gap-2">
              <Select value={addEmpId} onValueChange={setAddEmpId}>
                <SelectTrigger className="h-8 flex-1 text-xs">
                  <SelectValue placeholder="Add Development employee to team..." />
                </SelectTrigger>
                <SelectContent>
                  {addableEmployees.map((e) => (
                    <SelectItem key={e.id} value={String(e.id)}>
                      {e.name} ({e.employeeCode || `EMP-${e.id}`}) · {e.designation?.name || 'Dev'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                type="button"
                size="sm"
                disabled={!addEmpId || busy}
                onClick={handleAddMember}
              >
                <FontAwesomeIcon icon={faPlus} className="mr-1 h-3 w-3" />
                Add Member
              </Button>
            </div>
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {(team.members || []).length === 0 ? (
                <div className="py-6 text-center text-slate-400">No members in this team yet.</div>
              ) : (
                team.members.map((m) => (
                  <div key={m.id} className="flex items-center justify-between gap-3 p-2.5">
                    <div className="flex items-center gap-2.5">
                      <Avatar src={m.employee?.profileImage} name={m.employee?.name} />
                      <div>
                        <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                          {m.employee?.name}
                          {team.leaderId === m.employeeId && (
                            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[9px] font-bold text-emerald-700">
                              TEAM LEAD
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {m.employee?.employeeCode || `EMP-${m.employeeId}`} · {m.employee?.designation?.name || 'Developer'}
                        </div>
                      </div>
                    </div>
                    {team.leaderId !== m.employeeId && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleRemoveMember(m)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Remove from team"
                      >
                        <FontAwesomeIcon icon={faTrash} className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </FormDrawer>
  );
}
