'use client';

import * as React from 'react';
import {
  faCheck,
  faFolderOpen,
  faMagnifyingGlass,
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
import { getTeam, hrmError, saveTeam } from '@/modules/hrm/hrm-api';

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
  const [error, setError] = React.useState('');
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
    setError('');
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
    e?.preventDefault?.();
    if (!form.name.trim()) {
      setError('Team name is required.');
      toast({ title: 'Team name is required', variant: 'destructive' });
      return;
    }
    setSaving(true);
    setError('');
    try {
      await saveTeam(
        {
          name: form.name.trim(),
          description: form.description.trim(),
          leaderId: form.leaderId ? Number(form.leaderId) : null,
          memberIds: form.memberIds,
          isActive: form.isActive,
          devOnly: true,
        },
        editingTeam?.id,
      );
      toast({ title: editingTeam ? 'Team updated' : 'Team created' });
      if (onSaved) await onSaved();
      onOpenChange(false);
    } catch (err) {
      const msg = hrmError(err);
      setError(msg);
      toast({
        title: 'Failed to save team',
        description: msg,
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
      size="md"
      onSubmit={handleSubmit}
      loading={saving}
      disabled={saving}
      submitLabel={editingTeam ? 'Save Changes' : 'Create Team'}
    >
      <div className="space-y-4">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700">
            {error}
          </div>
        )}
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
  onUpdated,
}) {
  const [loading, setLoading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState('');
  const [team, setTeam] = React.useState(null);

  // Pending editable state committed on Save Changes
  const [name, setName] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [isActive, setIsActive] = React.useState(true);
  const [leaderId, setLeaderId] = React.useState('');
  const [memberIds, setMemberIds] = React.useState([]);
  const [projectIds, setProjectIds] = React.useState([]);

  const [addEmpId, setAddEmpId] = React.useState('');
  const [assignProjectId, setAssignProjectId] = React.useState('');

  const loadDetail = React.useCallback(async () => {
    if (!open || !teamId) return;
    setLoading(true);
    setError('');
    try {
      const res = await getTeam(teamId);
      setTeam(res);
      const initialMembers = (res?.members || [])
        .map((m) => Number(m.employeeId || m.employee?.id))
        .filter((id) => id > 0);
      const initialLeader = res?.leaderId ? Number(res.leaderId) : null;
      if (initialLeader && !initialMembers.includes(initialLeader)) {
        initialMembers.push(initialLeader);
      }
      setName(res?.name || '');
      setDescription(res?.cleanDescription ?? res?.description ?? '');
      setIsActive(res?.isActive !== false);
      setLeaderId(initialLeader ? String(initialLeader) : '');
      setMemberIds(Array.from(new Set(initialMembers)));
      setProjectIds(
        Array.from(
          new Set((res?.assignedProjects || []).map((p) => Number(p.id)).filter((id) => id > 0)),
        ),
      );
      setAddEmpId('');
      setAssignProjectId('');
    } catch (err) {
      const msg = hrmError(err);
      setError(msg);
      toast({ title: 'Failed to load team', description: msg, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [open, teamId]);

  React.useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const employeeById = React.useMemo(() => {
    const map = new Map();
    for (const e of employees) map.set(Number(e.id), e);
    for (const m of team?.members || []) {
      if (m.employee && !map.has(Number(m.employeeId))) {
        map.set(Number(m.employeeId), m.employee);
      }
    }
    return map;
  }, [employees, team?.members]);

  const projectById = React.useMemo(() => {
    const map = new Map();
    for (const p of projects) map.set(Number(p.id), p);
    for (const p of team?.assignedProjects || []) {
      if (p && !map.has(Number(p.id))) map.set(Number(p.id), p);
    }
    return map;
  }, [projects, team?.assignedProjects]);

  const memberIdSet = new Set(memberIds);
  const addableEmployees = employees.filter((e) => !memberIdSet.has(e.id));

  const projectIdSet = new Set(projectIds);
  const assignableProjects = projects.filter((p) => !projectIdSet.has(p.id));

  const handleLeaderChange = (val) => {
    const numId = val && val !== 'NONE' ? Number(val) : null;
    setLeaderId(numId ? String(numId) : '');
    if (numId && !memberIds.includes(numId)) {
      setMemberIds((prev) => Array.from(new Set([...prev, numId])));
    }
  };

  const handleAddMember = () => {
    if (!addEmpId) return;
    const numId = Number(addEmpId);
    if (memberIds.includes(numId)) {
      toast({ title: 'Employee is already in this team', variant: 'destructive' });
      return;
    }
    setMemberIds((prev) => [...prev, numId]);
    setAddEmpId('');
  };

  const handleRemoveMember = (empId) => {
    const numId = Number(empId);
    if (leaderId && Number(leaderId) === numId) {
      toast({
        title: 'Cannot remove Team Lead',
        description: 'Select another eligible member as Team Lead first before removing this employee.',
        variant: 'destructive',
      });
      return;
    }
    setMemberIds((prev) => prev.filter((id) => id !== numId));
  };

  const handleAssignProject = () => {
    if (!assignProjectId) return;
    const numId = Number(assignProjectId);
    if (projectIds.includes(numId)) {
      toast({ title: 'Project is already assigned to this team', variant: 'destructive' });
      return;
    }
    setProjectIds((prev) => [...prev, numId]);
    setAssignProjectId('');
  };

  const handleRemoveProject = (projId) => {
    const numId = Number(projId);
    setProjectIds((prev) => prev.filter((id) => id !== numId));
  };

  const handleSaveChanges = async (e) => {
    e?.preventDefault?.();
    if (!team?.id) return;
    if (!name.trim()) {
      setError('Team Name is required.');
      toast({ title: 'Team Name is required', variant: 'destructive' });
      return;
    }
    const effectiveLeader = leaderId ? Number(leaderId) : null;
    if (effectiveLeader && !memberIds.includes(effectiveLeader)) {
      setError('Selected Team Lead must be a member of the team.');
      toast({ title: 'Selected Team Lead must be a member of the team', variant: 'destructive' });
      return;
    }

    setSaving(true);
    setError('');
    try {
      await saveTeam(
        {
          name: name.trim(),
          description: description.trim(),
          leaderId: effectiveLeader,
          memberIds: Array.from(new Set(memberIds)),
          projectIds: Array.from(new Set(projectIds)),
          isActive,
          devOnly: true,
        },
        team.id,
      );
      toast({ title: 'Team changes saved successfully' });
      if (onUpdated) await onUpdated();
      onOpenChange(false);
    } catch (err) {
      const msg = hrmError(err);
      setError(msg);
      toast({
        title: 'Failed to save team changes',
        description: msg,
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const currentLead = leaderId ? employeeById.get(Number(leaderId)) : null;

  return (
    <FormDrawer
      open={open}
      onOpenChange={onOpenChange}
      title={team ? `Team Details · ${team.name}` : 'Team Details'}
      description="Edit team info, lead, members, and assigned projects. Click Save Changes to persist."
      size="md"
      onSubmit={handleSaveChanges}
      loading={saving}
      disabled={loading || saving || !team}
      submitLabel="Save Changes"
    >
      {loading || !team ? (
        <div className="space-y-3">
          <div className="h-20 animate-pulse rounded-xl bg-slate-100" />
          <div className="h-32 animate-pulse rounded-xl bg-slate-100" />
        </div>
      ) : (
        <div className="space-y-5 text-xs">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700">
              {error}
            </div>
          )}

          {/* Summary Strip */}
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:grid-cols-3">
            <div>
              <div className="text-[10px] font-semibold uppercase text-slate-400">Team Lead</div>
              <div className="mt-1 flex items-center gap-2 font-semibold text-slate-900">
                <FontAwesomeIcon icon={faUserTie} className="h-3.5 w-3.5 text-emerald-600" />
                {currentLead?.name || 'Unassigned'}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase text-slate-400">Pending Members</div>
              <div className="mt-1 flex items-center gap-2 font-semibold text-slate-900">
                <FontAwesomeIcon icon={faUsers} className="h-3.5 w-3.5 text-blue-600" />
                {memberIds.length} member(s)
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase text-slate-400">Created / Projects</div>
              <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-600">
                <span>{team.createdAt ? new Date(team.createdAt).toLocaleDateString('en-IN') : '—'}</span>
                <span>·</span>
                <span className="font-semibold text-slate-900">{projectIds.length} project(s)</span>
              </div>
            </div>
          </div>

          {/* Editable Team Info */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <DrawerFormField label="Team Name" required>
              <Input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Team name"
                className="h-9 text-xs"
              />
            </DrawerFormField>
            <DrawerFormField label="Team Status">
              <Select
                value={isActive ? 'ACTIVE' : 'INACTIVE'}
                onValueChange={(v) => setIsActive(v === 'ACTIVE')}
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
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Team description..."
              className="text-xs"
            />
          </DrawerFormField>

          <DrawerFormField label="Team Lead (must be a team member)">
            <Select value={leaderId || 'NONE'} onValueChange={handleLeaderChange}>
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

          {/* Assigned Projects */}
          <div className="space-y-2.5">
            <div className="font-semibold text-slate-900">
              Assigned Projects ({projectIds.length})
            </div>
            <div className="flex flex-wrap gap-2">
              <Select value={assignProjectId} onValueChange={setAssignProjectId}>
                <SelectTrigger className="h-8 flex-1 text-xs">
                  <SelectValue placeholder="Select a project to assign..." />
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
                disabled={!assignProjectId || saving}
                onClick={handleAssignProject}
              >
                <FontAwesomeIcon icon={faPlus} className="mr-1 h-3 w-3" />
                Assign Project
              </Button>
            </div>
            {projectIds.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 py-4 text-center text-[11px] text-slate-400">
                Not assigned to any project yet.
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {projectIds.map((pid) => {
                  const p = projectById.get(pid);
                  return (
                    <span
                      key={pid}
                      className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50/50 px-2.5 py-1 text-[11px] font-medium text-slate-800"
                    >
                      <FontAwesomeIcon icon={faFolderOpen} className="h-3 w-3 text-emerald-600" />
                      {p ? `${p.name} (${p.code})` : `Project #${pid}`}
                      <button
                        type="button"
                        onClick={() => handleRemoveProject(pid)}
                        className="text-slate-400 hover:text-rose-600"
                        title="Remove project assignment"
                      >
                        <FontAwesomeIcon icon={faXmark} className="h-3 w-3" />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}
          </div>

          {/* Team Members */}
          <div className="space-y-2.5">
            <div className="font-semibold text-slate-900">
              Team Members ({memberIds.length})
            </div>
            <div className="flex flex-wrap gap-2">
              <Select value={addEmpId} onValueChange={setAddEmpId}>
                <SelectTrigger className="h-8 flex-1 text-xs">
                  <SelectValue placeholder="Select Development employee to add..." />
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
                disabled={!addEmpId || saving}
                onClick={handleAddMember}
              >
                <FontAwesomeIcon icon={faPlus} className="mr-1 h-3 w-3" />
                Add Member
              </Button>
            </div>
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {memberIds.length === 0 ? (
                <div className="py-6 text-center text-slate-400">No members in this team yet.</div>
              ) : (
                memberIds.map((empId) => {
                  const emp = employeeById.get(empId);
                  const isLead = leaderId && Number(leaderId) === empId;
                  return (
                    <div key={empId} className="flex items-center justify-between gap-3 p-2.5">
                      <div className="flex items-center gap-2.5">
                        <Avatar src={emp?.profileImage} name={emp?.name || `Emp ${empId}`} />
                        <div>
                          <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                            {emp?.name || `Employee #${empId}`}
                            {isLead && (
                              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[9px] font-bold text-emerald-700">
                                TEAM LEAD
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {emp?.employeeCode || `EMP-${empId}`} · {emp?.designation?.name || 'Developer'}
                          </div>
                        </div>
                      </div>
                      {!isLead && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleRemoveMember(empId)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          title="Remove from team"
                        >
                          <FontAwesomeIcon icon={faTrash} className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </FormDrawer>
  );
}
