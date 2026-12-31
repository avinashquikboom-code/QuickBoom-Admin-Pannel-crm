'use client';

import { FontAwesomeIcon } from '@/components/icons/FontAwesomeIcon';
import * as React from 'react';
import { PageHeader } from '@/components/common/PageHeader';
import { EmployeeTable } from '@/modules/hrm/components/employees/EmployeeTable';
import { EmployeeDetail } from '@/modules/hrm/components/employees/EmployeeDetail';
import { EmployeeRegistrationWizard } from '@/modules/hrm/components/employees/wizard';
import { EmployeePasswordDialog } from '@/modules/hrm/components/employees/EmployeePasswordDialog';
import { Button } from '@/components/common/Button';
import { toast } from '@/hooks/use-toast';
import { faUserPlus } from '@fortawesome/free-solid-svg-icons';
import { activateEmployee, bulkDeleteEmployees, createEmployee, deactivateEmployee, deleteEmployee, hrmError, loadEmployees, loadOffices, loadShifts, loadTeams, sessionCanAction, setEmployeeForcePasswordChange, updateEmployee } from '@/modules/hrm/hrm-api';
import { HrmNotice } from '@/modules/hrm/HrmNotice';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { PermanentDeleteDialog } from '@/components/common/PermanentDeleteDialog';
import { loadDepartments, loadDesignations } from '@/modules/master/master-api';
import { Upload, Download, X } from 'lucide-react';
import * as XLSX from 'xlsx';
export default function EmployeesPage() {
    const [employees, setEmployees] = React.useState([]);
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState('');
    const [refresh, setRefresh] = React.useState(0);
    React.useEffect(() => {
        const controller = new AbortController();
        setLoading(true);
        setError('');
        loadEmployees().then((rows) => { setEmployees(rows); setSelectedEmployee((current) => current ? rows.find((row) => row.recordId === current.recordId) || current : current); }).catch((err) => { if (!controller.signal.aborted) setError(hrmError(err)); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
        return () => controller.abort();
    }, [refresh]);
    const [selectedEmployee, setSelectedEmployee] = React.useState(null);
    const [detailOpen, setDetailOpen] = React.useState(false);
    const [wizardOpen, setWizardOpen] = React.useState(false);
    const [editEmployee, setEditEmployee] = React.useState(null);
    const [passwordDialogOpen, setPasswordDialogOpen] = React.useState(false);
    const [passwordDialogMode, setPasswordDialogMode] = React.useState('set');
    const [passwordDialogEmployee, setPasswordDialogEmployee] = React.useState(null);
    const [offices, setOffices] = React.useState([]);
    const [shifts, setShifts] = React.useState([]);
    const [departments, setDepartments] = React.useState([]);
    const [organizationError, setOrganizationError] = React.useState('');
    const [organizationLoading, setOrganizationLoading] = React.useState(false);
    const [teams, setTeams] = React.useState([]);
    React.useEffect(() => {
        let active = true;
        setOrganizationLoading(true);
        setOrganizationError('');
        Promise.all([loadDepartments(), loadTeams({ limit: 100 })]).then(([departmentRows, teamResult]) => {
            if (active) {
                setDepartments(departmentRows);
                setTeams(teamResult?.items || teamResult || []);
            }
        }).catch((err) => {
            if (active) {
                setDepartments([]);
                setOrganizationError(hrmError(err));
            }
        }).finally(() => {
            if (active) setOrganizationLoading(false);
        });
        return () => { active = false; };
    }, [refresh]);
    const [designations, setDesignations] = React.useState([]);
    const [designationError, setDesignationError] = React.useState('');
    const [designationLoading, setDesignationLoading] = React.useState(false);
    React.useEffect(() => {
        if (!wizardOpen && !editEmployee) return;
        let active = true;
        setDesignationLoading(true);
        setDesignationError('');
        (async () => {
            const rows = [];
            let page = 1;
            let totalPages;
            do {
                const result = await loadDesignations({ page, limit: 100 });
                rows.push(...result.rows);
                totalPages = Number(result.meta.totalPages) || 1;
                page += 1;
            } while (page <= totalPages);
            if (active) setDesignations(rows);
        })().catch((err) => { if (active) { setDesignations([]); setDesignationError(hrmError(err)); } }).finally(() => { if (active) setDesignationLoading(false); });
        return () => { active = false; };
    }, [wizardOpen, editEmployee]);
    const [assignmentError, setAssignmentError] = React.useState('');
    React.useEffect(() => {
        let active = true;
        setAssignmentError('');
        Promise.all([loadOffices(), loadShifts()]).then(([officeRows, shiftResult]) => {
            if (active) { setOffices(officeRows); setShifts(shiftResult.rows); }
        }).catch((err) => { if (active) setAssignmentError(hrmError(err)); });
        return () => { active = false; };
    }, [refresh]);
    const [saving, setSaving] = React.useState(false);
    const [canEdit, setCanEdit] = React.useState(false);
    const [canDelete, setCanDelete] = React.useState(false);
    const [selected, setSelected] = React.useState([]);
    const [selectionReset, setSelectionReset] = React.useState(0);
    const [bulkDeactivateOpen, setBulkDeactivateOpen] = React.useState(false);
    const [bulkDeleteOpen, setBulkDeleteOpen] = React.useState(false);
    const [importRows, setImportRows] = React.useState([]);
    const [importFileName, setImportFileName] = React.useState('');
    const [importing, setImporting] = React.useState(false);
    const [importReport, setImportReport] = React.useState(null);
    const importInputRef = React.useRef(null);

    const parseEmployeeImport = async (file) => {
      try {
        const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const sourceRows = XLSX.utils.sheet_to_json(sheet, { defval: '' });
        const normalizeHeader = (key) => String(key).trim().toLowerCase().replace(/[^a-z0-9]/g, '');
        const rows = sourceRows.map((source, index) => {
          const row = Object.fromEntries(Object.entries(source).map(([key, value]) => [normalizeHeader(key), value]));
          const value = (...keys) => keys.map(normalizeHeader).map((key) => row[key]).find((item) => item !== undefined && String(item).trim() !== '');
          const fullName = String(value('name', 'full name', 'employee name') || '').trim();
          const split = fullName.split(/\s+/);
          const firstName = String(value('first name', 'firstname') || split.shift() || '').trim();
          const lastName = String(value('last name', 'lastname') || split.join(' ') || '').trim();
          const email = String(value('email', 'corporate email', 'work email') || '').trim().toLowerCase();
          const phone = String(value('phone', 'mobile', 'mobile number', 'phone number') || '').trim();
          const dateValue = value('joining date', 'joiningdate', 'date of joining');
          const joiningDate = dateValue instanceof Date ? dateValue.toISOString().slice(0, 10) : dateValue ? String(dateValue).trim() : undefined;
          const salaryValue = value('monthly salary', 'salary', 'monthlySalary');
          const monthlySalary = salaryValue === undefined ? undefined : Number(String(salaryValue).replace(/[,₹$ ]/g, ''));
          return {
            rowNumber: index + 2,
            payload: {
              firstName, lastName, email, phone: phone || undefined,
              departmentName: String(value('department', 'department name') || '').trim() || undefined,
              designationName: String(value('designation', 'job title', 'role') || '').trim() || undefined,
              joiningDate, employmentType: String(value('employment type', 'employmentType') || '').trim() || undefined,
              status: String(value('status', 'employee status') || 'ACTIVE').trim().toUpperCase(),
              monthlySalary,
              mobileLoginEnabled: true,
            },
          };
        });
        const malformed = rows.find(({ payload }) => !payload.firstName || !payload.lastName || !/^\S+@\S+\.\S+$/.test(payload.email) || (payload.monthlySalary !== undefined && (!Number.isFinite(payload.monthlySalary) || payload.monthlySalary < 0)));
        if (!rows.length) throw new Error('No employee rows found. The first row must contain column headers.');
        setImportRows(rows);
        setImportFileName(file.name);
        setImportReport(malformed ? { previewError: `Check row ${malformed.rowNumber}: first name, last name, and a valid email are required; salary must be a non-negative number.` } : null);
      } catch (err) {
        setImportRows([]);
        setImportFileName(file.name);
        setImportReport({ previewError: err?.message || 'Could not read this file.' });
      }
    };

    const runEmployeeImport = async () => {
      if (!importRows.length || importReport?.previewError) return;
      setImporting(true);
      const results = [];
      for (const { rowNumber, payload } of importRows) {
        try {
          await createEmployee(payload);
          results.push({ rowNumber, success: true });
        } catch (err) {
          results.push({ rowNumber, success: false, error: hrmError(err) });
        }
      }
      setImportReport({ results });
      setImporting(false);
      if (results.some((result) => result.success)) setRefresh((value) => value + 1);
    };

    const downloadEmployeeTemplate = () => {
      const sheet = XLSX.utils.aoa_to_sheet([['First Name', 'Last Name', 'Email', 'Phone', 'Department', 'Designation', 'Joining Date', 'Employment Type', 'Status', 'Monthly Salary'], ['Asha', 'Patel', 'asha@example.com', '+91 9876543210', 'Sales', 'Executive', '2026-12-01', 'FULL_TIME', 'ACTIVE', 25000]]);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, sheet, 'Employees');
      XLSX.writeFile(workbook, 'employee-import-template.xlsx');
    };
    React.useEffect(() => {
        setCanEdit(sessionCanAction('EMPLOYEE', 'EDIT'));
        setCanDelete(sessionCanAction('EMPLOYEE', 'DELETE'));
    }, []);

    const handleSelectEmployee = (emp) => {
        setSelectedEmployee(emp);
        setDetailOpen(true);
    };

    const handleWizardSuccess = async (wizardData) => {
        try {
            const salary = wizardData.organization?.salary || {};
            const bankDetails = wizardData.organization?.bankDetails || {};
            // Optional: keep only contacts that have a name or a phone number.
            const emergencyContacts = (wizardData.emergency?.contacts || []).filter(
              (contact) => contact?.name?.trim() || contact?.primaryContact?.trim(),
            );
            const fullAddress = [
                wizardData.personal.address?.residential,
                wizardData.personal.address?.city,
                wizardData.personal.address?.state,
                wizardData.personal.address?.pinCode,
            ].filter(Boolean).join(', ');

            const payload = {
                firstName: wizardData.personal.firstName,
                lastName: wizardData.personal.lastName,
                email: wizardData.personal.corporateEmail,
                phone: wizardData.personal.phone || undefined,
                gender: wizardData.personal.gender || undefined,
                dob: wizardData.personal.dateOfBirth || undefined,
                city: wizardData.personal.address?.city || undefined,
                address: fullAddress || undefined,
                // The API field is joiningDate; sending dateOfJoining too is rejected by validation.
                joiningDate: wizardData.employment.dateOfJoining || undefined,
                // Last working day; an empty field clears it.
                exitDate: wizardData.employment.exitDate || null,
                employeeType: wizardData.employment.employeeType || undefined,
                employmentType: wizardData.employment.employmentType || undefined,
                workMode: wizardData.employment.workMode || 'IN_OFFICE',
                hybridOfficeDays: Array.isArray(wizardData.employment.hybridOfficeDays)
                    ? wizardData.employment.hybridOfficeDays
                    : [],
                status: wizardData.employment.employeeStatus || undefined,
                branch: wizardData.employment.workLocation || undefined,
                officeId: wizardData.employment.officeBranch ? Number(wizardData.employment.officeBranch) : undefined,
                shiftId: wizardData.employment.shiftAssignment ? Number(wizardData.employment.shiftAssignment) : undefined,
                departmentId: wizardData.organization.departmentId ? Number(wizardData.organization.departmentId) : undefined,
                departmentName: wizardData.organization.departmentName || undefined,
                designationId: wizardData.organization.designation ? Number(wizardData.organization.designation) : undefined,
                designationName: wizardData.organization.designationName || undefined,
                monthlySalary: salary.monthly !== '' && salary.monthly !== undefined ? Number(salary.monthly) : undefined,
                basicSalary: salary.basic !== '' && salary.basic !== undefined ? Number(salary.basic) : undefined,
                hra: salary.hra !== '' && salary.hra !== undefined ? Number(salary.hra) : undefined,
                allowances: salary.allowances !== '' && salary.allowances !== undefined ? Number(salary.allowances) : undefined,
                otherEarnings: salary.otherEarnings !== '' && salary.otherEarnings !== undefined ? Number(salary.otherEarnings) : undefined,
                bankDetails: Object.values(bankDetails).some(Boolean) ? bankDetails : undefined,
                // Always sent so clearing the contact in edit mode is saved ([] = no emergency contact).
                emergencyContact: emergencyContacts,
                mobileLoginEnabled: wizardData.mobileAccess.enabled,
                password: wizardData.mobileAccess.password ? wizardData.mobileAccess.password.trim() : undefined,
            };

            if (wizardData.mode === 'edit' && editEmployee) {
                await updateEmployee(editEmployee.recordId, payload, editEmployee.customerId);
                toast.success('Employee updated successfully');
            } else {
                await createEmployee(payload);
                toast.success('Employee registered successfully');
            }
            setRefresh((value) => value + 1);
            setEditEmployee(null);
            setWizardOpen(false);
        } catch (err) {
            throw new Error(hrmError(err));
        }
    };
    const activeCount = employees.filter((e) => e.status === 'active').length;
    const onLeaveCount = employees.filter((e) => e.status === 'on_leave').length;
    const inactiveCount = employees.filter((e) => e.status === 'inactive').length;
    return (<div className="max-w-none min-w-0 w-full space-y-6">
      <PageHeader title="Employee Directory" description="Manage company personnel, designations, salary packages, and employment status." actions={<div className="flex flex-wrap gap-2"><Button variant="outline" onClick={downloadEmployeeTemplate} className="font-medium text-xs h-9"><Download className="size-4 mr-1.5"/>Template</Button><Button variant="outline" onClick={() => importInputRef.current?.click()} className="font-medium text-xs h-9"><Upload className="size-4 mr-1.5"/>Import Employees</Button><input ref={importInputRef} type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={(e) => { const file = e.target.files?.[0]; if (file) parseEmployeeImport(file); e.target.value = ''; }}/><Button onClick={() => { setEditEmployee(null); setWizardOpen(true); }} className="bg-brand hover:bg-primary-hover text-primary-foreground font-medium text-xs h-9">
            <FontAwesomeIcon icon={faUserPlus} className="size-4 mr-1.5"/>
            Add Employee
          </Button></div>}/>

      {(importFileName || importReport) && <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4" aria-live="polite">
        <div className="flex items-start justify-between gap-3"><div><h2 className="font-semibold text-slate-900">Employee import</h2><p className="text-xs text-slate-500">{importFileName || 'Import results'} · {importRows.length} row(s)</p></div><Button variant="ghost" size="sm" onClick={() => { if (!importing) { setImportRows([]); setImportFileName(''); setImportReport(null); } }} disabled={importing} aria-label="Close import"><X className="size-4"/></Button></div>
        <p className="text-xs text-slate-600">Required columns: first name, last name, and email. Optional: phone, department, designation, joining date, employment type, status, and monthly salary. Mobile app access is enabled for imported employees; default password is 123456.</p>
        {importReport?.previewError && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{importReport.previewError}</p>}
        {importReport?.results && <div className="rounded-lg bg-slate-50 p-3 text-sm"><p className="font-medium">Imported {importReport.results.filter((row) => row.success).length} of {importReport.results.length} employees.</p>{importReport.results.filter((row) => !row.success).map((row) => <p key={row.rowNumber} className="mt-1 text-xs text-rose-700">Row {row.rowNumber}: {row.error}</p>)}</div>}
        {!importReport?.results && importRows.length > 0 && <div className="max-h-56 overflow-auto rounded-lg border border-slate-100"><table className="w-full text-left text-xs"><thead className="sticky top-0 bg-slate-50"><tr><th className="p-2">Row</th><th className="p-2">Employee</th><th className="p-2">Email</th><th className="p-2">Department</th></tr></thead><tbody>{importRows.slice(0, 20).map(({ rowNumber, payload }) => <tr key={rowNumber} className="border-t"><td className="p-2">{rowNumber}</td><td className="p-2">{payload.firstName} {payload.lastName}</td><td className="p-2">{payload.email}</td><td className="p-2">{payload.departmentName || 'General'}</td></tr>)}</tbody></table>{importRows.length > 20 && <p className="p-2 text-xs text-slate-500">Showing first 20 of {importRows.length} rows.</p>}</div>}
        {!importReport?.results && <Button onClick={runEmployeeImport} disabled={!importRows.length || Boolean(importReport?.previewError) || importing}>{importing ? 'Importing employees…' : `Import ${importRows.length} employees`}</Button>}
      </section>}

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-1 min-[440px]:grid-cols-2 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl border border-slate-200 bg-white">
          <p className="text-[11px] font-semibold text-slate-400 uppercase">
            Total Headcount
          </p>
          <p className="text-xl font-bold text-slate-900 mt-0.5">
            {employees.length}
          </p>
        </div>
        <div className="p-3.5 rounded-xl border border-brand-light bg-brand-light/50">
          <p className="text-[11px] font-semibold text-brand-dark uppercase">
            Active Status
          </p>
          <p className="text-xl font-bold text-brand-dark mt-0.5">
            {activeCount}
          </p>
        </div>
        <div className="p-3.5 rounded-xl border border-brand-light bg-brand-light/50">
          <p className="text-[11px] font-semibold text-brand-dark uppercase">
            On Leave
          </p>
          <p className="text-xl font-bold text-brand-dark mt-0.5">
            {onLeaveCount}
          </p>
        </div>
        <div className="p-3.5 rounded-xl border border-rose-100 bg-rose-50/50">
          <p className="text-[11px] font-semibold text-rose-700 uppercase">
            Inactive / Suspended
          </p>
          <p className="text-xl font-bold text-rose-800 mt-0.5">
            {inactiveCount}
          </p>
        </div>
      </div>

      {/* Employee Listing Table */}
      <HrmNotice loading={loading} error={error} onRetry={() => setRefresh((value) => value + 1)} empty={!loading && employees.length === 0 ? 'No employees were returned for this company.' : ''} />
      {!loading && !error && (
        <EmployeeTable
          employees={employees}
          shifts={shifts}
          onSelectEmployee={handleSelectEmployee}
          onEditEmployee={(employee) => {
            setEditEmployee(employee);
            setWizardOpen(true);
          }}
          onToggleStatus={async (employee) => {
            try {
              const isCurrentlyActive = employee.status === 'active';
              if (isCurrentlyActive) {
                const res = await deactivateEmployee(employee.recordId);
                toast.success(res?.message || `${employee.name} has been deactivated.`);
              } else {
                const res = await activateEmployee(employee.recordId);
                toast.success(res?.message || `${employee.name} has been activated.`);
              }
              setRefresh((value) => value + 1);
            } catch (err) {
              toast.error(hrmError(err));
            }
          }}
          onDeleteEmployee={async (employee) => {
            try {
              const res = await deleteEmployee(employee.recordId);
              setEmployees((current) => current.filter((row) => row.recordId !== employee.recordId));
              setSelectedEmployee((current) => current?.recordId === employee.recordId ? null : current);
              const action = res?.action;
              const msg = res?.message || (action === 'ARCHIVED'
                ? 'Employee archived successfully. Historical records preserved.'
                : 'Employee permanently deleted.');
              toast.success(msg);
              setRefresh((value) => value + 1);
            } catch (err) {
              toast.error(hrmError(err));
            }
          }}
          canEdit={canEdit}
          canDelete={canDelete}
          onSetPassword={(employee) => {
            setPasswordDialogEmployee(employee);
            setPasswordDialogMode('set');
            setPasswordDialogOpen(true);
          }}
          onResetPassword={(employee) => {
            setPasswordDialogEmployee(employee);
            setPasswordDialogMode('reset');
            setPasswordDialogOpen(true);
          }}
          onForcePasswordChange={async (employee) => {
            try {
              const res = await setEmployeeForcePasswordChange(employee.recordId, true);
              toast.success(res?.message || `${employee.name} must change password on next login.`);
              setRefresh((value) => value + 1);
            } catch (err) {
              toast.error(hrmError(err));
            }
          }}
          onSetPosPassword={(employee) => {
            setPasswordDialogEmployee(employee);
            setPasswordDialogMode('pos_set');
            setPasswordDialogOpen(true);
          }}
          onResetPosPassword={(employee) => {
            setPasswordDialogEmployee(employee);
            setPasswordDialogMode('pos_reset');
            setPasswordDialogOpen(true);
          }}
          onViewAccountStatus={(employee) => {
            setPasswordDialogEmployee(employee);
            setPasswordDialogMode('status');
            setPasswordDialogOpen(true);
          }}
          onSelectionChange={setSelected}
          selectionResetToken={selectionReset}
        />
      )}
      {selected.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#E2E8E5] bg-white p-3">
          <span className="text-sm font-medium text-[#172B24]">{selected.length} selected</span>
          <Button variant="outline" size="sm" onClick={() => setSelectionReset((value) => value + 1)}>
            Clear selection
          </Button>
          {canEdit && (
            <Button variant="outline" size="sm" onClick={() => setBulkDeactivateOpen(true)}>
              Deactivate selected
            </Button>
          )}
          {canDelete && (
            <Button variant="destructive" size="sm" onClick={() => setBulkDeleteOpen(true)}>
              Delete selected
            </Button>
          )}
        </div>
      )}

      {/* Employee Detail Slide-Out */}
      <EmployeeDetail employee={selectedEmployee} open={detailOpen} onOpenChange={setDetailOpen}/>

      {/* Employee Registration / Edit Wizard */}
      <EmployeeRegistrationWizard
        open={wizardOpen}
        onOpenChange={(nextOpen) => {
          setWizardOpen(nextOpen);
          if (!nextOpen) setEditEmployee(null);
        }}
        onSuccess={handleWizardSuccess}
        editEmployee={editEmployee}
        offices={offices}
        shifts={shifts}
        assignmentError={assignmentError}
        designations={designations}
        designationError={designationError}
        designationLoading={designationLoading}
        departments={departments}
        organizationError={organizationError}
        organizationLoading={organizationLoading}
        employees={employees}
        teams={teams}
      />

      <EmployeePasswordDialog
        open={passwordDialogOpen}
        onOpenChange={(nextOpen) => {
          setPasswordDialogOpen(nextOpen);
          if (!nextOpen) setPasswordDialogEmployee(null);
        }}
        employee={passwordDialogEmployee}
        mode={passwordDialogMode}
        onModeChange={setPasswordDialogMode}
        onSuccess={() => setRefresh((value) => value + 1)}
      />
    </div>);
}
