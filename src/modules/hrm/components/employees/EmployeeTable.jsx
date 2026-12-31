'use client';
import { FontAwesomeIcon } from '@/components/icons/FontAwesomeIcon';
import * as React from 'react';
import { DataTable } from '@/components/common/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/common/Avatar';
import { Input } from '@/components/common/Input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, } from '@/components/common/Select';
import { faClock, faMagnifyingGlass, faPhone } from '@fortawesome/free-solid-svg-icons';
import { faEnvelope } from '@fortawesome/free-regular-svg-icons';
import { AdminRowActions } from '@/components/common/AdminRowActions';
export function EmployeeTable({
    employees,
    shifts = [],
    onSelectEmployee,
    onEditEmployee,
    onToggleStatus,
    onDeleteEmployee,
    onSetPassword,
    onResetPassword,
    onForcePasswordChange,
    onSetPosPassword,
    onResetPosPassword,
    onViewAccountStatus,
    canEdit = false,
    canDelete = false,
    onSelectionChange,
    selectionResetToken = 0,
}) {
    const [search, setSearch] = React.useState('');
    const [selectedDept, setSelectedDept] = React.useState('All Departments');
    const [selectedStatus, setSelectedStatus] = React.useState('all');
    const filtered = React.useMemo(() => {
        const q = search.toLowerCase();
        return (Array.isArray(employees) ? employees : []).filter((emp) => {
            const shiftObj = (Array.isArray(shifts) ? shifts : []).find((s) => String(s.id) === String(emp.shiftId));
            const shiftName = String(emp.shift || emp.shiftName || shiftObj?.name || '').toLowerCase();
            const matchSearch = String(emp.name || '').toLowerCase().includes(q) ||
                String(emp.id || '').toLowerCase().includes(q) ||
                String(emp.email || '').toLowerCase().includes(q) ||
                String(emp.designation || '').toLowerCase().includes(q) ||
                shiftName.includes(q);
            const matchDept = selectedDept === 'All Departments' || emp.department === selectedDept;
            const matchStatus = selectedStatus === 'all' || emp.status === selectedStatus;
            return matchSearch && matchDept && matchStatus;
        });
    }, [employees, search, selectedDept, selectedStatus, shifts]);
    const columns = [
        {
            header: 'Employee',
            cell: (emp) => (<div className="flex items-center gap-3">
          <Avatar className="size-9 border border-slate-200">
            <AvatarImage src={emp.avatar} alt={emp.name || 'Employee'}/>
            <AvatarFallback className="bg-brand text-primary-foreground text-xs">
              {(emp.firstName || emp.name || 'E')[0]}
              {(emp.lastName || '')[0] || ''}
            </AvatarFallback>
          </Avatar>
          <div className="flex flex-col">
            <span className="font-semibold text-slate-900 leading-tight">
              {emp.name}
            </span>
            <span className="text-xs text-slate-400 font-mono">{emp.id}</span>
          </div>
        </div>),
        },
        {
            header: 'Department & Role',
            accessorFn: (employee) => `${employee.department} ${employee.designation}`, 
            cell: (emp) => (<div className="flex flex-col">
          <span className="font-medium text-slate-800">{emp.designation}</span>
          <span className="text-xs text-brand-dark font-medium">
            {emp.department}
          </span>
        </div>),
        },
        {
            header: 'Shift',
            accessorFn: (employee) => {
                const shiftObj = shifts.find((s) => String(s.id) === String(employee.shiftId));
                return employee.shift || employee.shiftName || shiftObj?.name || '';
            },
            cell: (emp) => {
                const shiftObj = shifts.find((s) => String(s.id) === String(emp.shiftId));
                const shiftName = emp.shift || emp.shiftName || shiftObj?.name || emp.shiftObj?.name;
                const shiftTiming = emp.shiftTiming || (shiftObj?.startTime && shiftObj?.endTime ? `${shiftObj.startTime} - ${shiftObj.endTime}` : null);

                if (!shiftName) {
                    return (
                        <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-400">
                            Not assigned
                        </span>
                    );
                }

                return (
                    <div className="flex flex-col text-xs space-y-0.5">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                            <FontAwesomeIcon icon={faClock} className="size-3 text-[#107569] shrink-0" />
                            <span className="truncate max-w-[130px]">{shiftName}</span>
                        </span>
                        {shiftTiming ? (
                            <span className="text-[11px] text-slate-400 font-mono">
                                {shiftTiming}
                            </span>
                        ) : null}
                    </div>
                );
            },
        },
        {
            header: 'Contact Info',
            accessorKey: 'email',
            cell: (emp) => (<div className="flex flex-col text-xs text-slate-500 space-y-0.5">
          <span className="flex items-center gap-1.5 truncate">
            <FontAwesomeIcon icon={faEnvelope} className="size-3.5 text-slate-400 shrink-0"/>
            {emp.email}
          </span>
          <span className="flex items-center gap-1.5">
            <FontAwesomeIcon icon={faPhone} className="size-3.5 text-slate-400 shrink-0"/>
            {emp.phone}
          </span>
        </div>),
        },
        {
            header: 'Monthly Salary',
            cell: (emp) => emp.registeredSalary == null ? <span className="text-slate-400">Not set</span> : <span className="font-semibold text-slate-800">₹{Number(emp.registeredSalary).toLocaleString('en-IN')}</span>,
        },
        {
            header: 'Employment',
            accessorKey: 'employmentType',
            cell: (emp) => (<div className="flex flex-col text-xs">
          <span className="font-semibold text-slate-800">
            {emp.employmentType}
          </span>
          <span className="text-slate-400">Joined {emp.joinDate}</span>
        </div>),
        },
        {
            header: 'Status',
            cell: (emp) => <StatusBadge status={emp.status}/>,
        },
        {
            header: 'Actions',
            className: 'text-right',
            cell: (emp) => (
                <AdminRowActions
                    record={emp}
                    recordName={`${emp.name} (${emp.id})`}
                    onView={() => onSelectEmployee(emp)}
                    viewLabel="View Profile"
                    onEdit={canEdit ? () => onEditEmployee(emp) : undefined}
                    editLabel="Edit Employee"
                    onToggleStatus={canEdit && onToggleStatus ? () => onToggleStatus(emp) : undefined}
                    statusLabel={emp.status === 'active' ? 'Deactivate' : 'Activate'}
                    onDelete={canDelete ? () => onDeleteEmployee(emp) : undefined}
                    deleteLabel="Delete Employee"
                    deleteDescription={`Are you sure you want to permanently delete this employee? ${emp.name} (${emp.id}) will be removed from the active directory. Historical records will be retained.`}
                    customActions={canEdit ? [
                        onSetPassword && {
                            label: 'Set Password',
                            onClick: () => onSetPassword(emp),
                        },
                        onResetPassword && {
                            label: 'Reset Password',
                            onClick: () => onResetPassword(emp),
                        },
                        onForcePasswordChange && {
                            label: 'Force Password Change',
                            onClick: () => onForcePasswordChange(emp),
                        },
                        onSetPosPassword && {
                            label: 'Set POS Password',
                            onClick: () => onSetPosPassword(emp),
                        },
                        onResetPosPassword && {
                            label: 'Reset POS Password',
                            onClick: () => onResetPosPassword(emp),
                        },
                        onViewAccountStatus && {
                            label: 'View Account Status',
                            onClick: () => onViewAccountStatus(emp),
                        },
                    ].filter(Boolean) : []}
                />
            ),
        },
    ];
    return (<div className="space-y-4">
      {/* Filters Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-slate-200/90 shadow-2xs">
        <div className="relative flex-1 sm:max-w-xs">
          <FontAwesomeIcon icon={faMagnifyingGlass} className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-slate-400"/>
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search employee by name, ID, role..." className="h-9 pl-8 pr-3 text-xs border-slate-200 bg-slate-50/50 focus-visible:bg-white focus-visible:ring-brand"/>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Department Filter */}
          <Select value={selectedDept} onValueChange={setSelectedDept}>
            <SelectTrigger className="h-9 text-xs border-slate-200 w-44 bg-slate-50/50">
              <SelectValue placeholder="Department"/>
            </SelectTrigger>
            <SelectContent>
              {[...new Set(employees.map((employee) => employee.department).filter(Boolean))].map((dept) => (<SelectItem key={dept} value={dept} className="text-xs">
                  {dept}
                </SelectItem>))}
            </SelectContent>
          </Select>

          {/* Status Filter */}
          <Select value={selectedStatus} onValueChange={setSelectedStatus}>
            <SelectTrigger className="h-9 text-xs border-slate-200 w-32 bg-slate-50/50">
              <SelectValue placeholder="Status"/>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all" className="text-xs">
                All Status
              </SelectItem>
              <SelectItem value="active" className="text-xs">
                Active
              </SelectItem>
              <SelectItem value="on_leave" className="text-xs">
                On Leave
              </SelectItem>
              <SelectItem value="inactive" className="text-xs">
                Inactive
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Employees DataTable */}
      <DataTable
        hideToolbar
        enableRowSelection
        onSelectionChange={onSelectionChange}
        selectionResetToken={selectionResetToken}
        label="Employees"
        columns={columns}
        data={filtered}
        pageSize={8}
        emptyState={
          <div className="py-8 text-center text-slate-500">
            No employees found matching the filters.
          </div>
        }
      />
    </div>);
}
