'use client';
import { formatCurrency } from "@/lib/currency";

import { FontAwesomeIcon } from '@/components/icons/FontAwesomeIcon';
import * as React from 'react';
import { Sheet, SheetContent, } from '@/components/common/Drawer';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/common/Avatar';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Button } from '@/components/common/Button';
import { toast } from '@/hooks/use-toast';
import api from '../../../../../lib/api';
import { faClock, faIndianRupeeSign, faLocationDot, faPhone, faShieldHalved, faUser, faUsers, faWallet } from '@fortawesome/free-solid-svg-icons';
import { faCalendar, faEnvelope } from '@fortawesome/free-regular-svg-icons';
export function EmployeeDetail({ employee, open, onOpenChange, }) {
    const [companyAdminAccess, setCompanyAdminAccess] = React.useState(false);
    const [accessLoading, setAccessLoading] = React.useState(false);
    const [accessSaving, setAccessSaving] = React.useState(false);
    const numericId = employee?.dbId || employee?.rawId || (Number.isInteger(Number(employee?.id)) ? Number(employee.id) : null);

    React.useEffect(() => {
        if (!open || !numericId) return;
        let cancelled = false;
        setAccessLoading(true);
        api.get(`/employees/${numericId}/company-admin-access`)
            .then((res) => {
                if (!cancelled) setCompanyAdminAccess(Boolean(res?.data?.companyAdminAccess));
            })
            .catch(() => {})
            .finally(() => {
                if (!cancelled) setAccessLoading(false);
            });
        return () => { cancelled = true; };
    }, [open, numericId]);

    const handleToggleCompanyAdmin = async () => {
        if (!numericId || accessSaving) return;
        const next = !companyAdminAccess;
        setAccessSaving(true);
        try {
            await api.put(`/employees/${numericId}/company-admin-access`, { granted: next });
            setCompanyAdminAccess(next);
            toast({
                title: next ? 'Company Admin role assigned' : 'Company Admin role revoked',
                description: `${employee.name} ${next ? 'can now access' : 'no longer has access to'} the QB Suite Company Admin app.`,
            });
        } catch (err) {
            toast({
                title: 'Failed to update role',
                description: err?.response?.data?.message || err?.message || 'Error updating Company Admin access',
                variant: 'destructive',
            });
        } finally {
            setAccessSaving(false);
        }
    };

    if (!employee)
        return null;
    return (<Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="sm:max-w-md overflow-y-auto p-0 bg-white">
        {/* Cover / Header */}
        <div className="bg-gradient-to-r from-brand-dark to-brand p-6 text-white">
          <div className="flex items-center gap-4">
            <Avatar className="size-16 border-2 border-white/80 shadow-md">
              <AvatarImage src={employee.avatar} alt={employee.name}/>
              <AvatarFallback className="bg-brand-dark text-primary-foreground font-bold text-lg">
                {(employee.firstName || employee.name || 'E')[0]}
                {(employee.lastName || '')[0] || ''}
              </AvatarFallback>
            </Avatar>
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-white leading-tight">
                  {employee.name}
                </h2>
                <StatusBadge status={employee.status} showIcon={false}/>
              </div>
              <p className="text-xs text-brand-light font-medium">
                {employee.designation}
              </p>
              <p className="text-[11px] text-brand-light font-mono">
                {employee.id} • {employee.department}
              </p>
            </div>
          </div>
        </div>

        {/* Content Details */}
        <div className="p-6 space-y-6">
          {/* Quick Contact & Location */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Contact & Work Location
            </h4>
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-500">
                  <FontAwesomeIcon icon={faEnvelope} className="size-4 text-brand shrink-0"/>
                  Email
                </span>
                <span className="font-semibold text-slate-900 truncate max-w-[200px]">
                  {employee.email}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-500">
                  <FontAwesomeIcon icon={faPhone} className="size-4 text-brand shrink-0"/>
                  Phone
                </span>
                <span className="font-semibold text-slate-900">
                  {employee.phone}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-500">
                  <FontAwesomeIcon icon={faLocationDot} className="size-4 text-brand shrink-0"/>
                  Location
                </span>
                <span className="font-semibold text-slate-900">
                  {employee.location}
                </span>
              </div>
            </div>
          </div>

          {/* Job & Employment Profile */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Employment Details
            </h4>
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-500">
                  <FontAwesomeIcon icon={faUsers} className="size-4 text-brand shrink-0"/>
                  Employment Type
                </span>
                <span className="font-semibold text-slate-900">
                  {employee.employmentType}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-500">
                  <FontAwesomeIcon icon={faCalendar} className="size-4 text-brand shrink-0"/>
                  Join Date
                </span>
                <span className="font-semibold text-slate-900">
                  {employee.joinDate}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-500">
                  <FontAwesomeIcon icon={faClock} className="size-4 text-brand shrink-0"/>
                  Assigned Shift
                </span>
                <span className="font-semibold text-slate-900">
                  {employee.shift || employee.shiftName || (employee.shiftObj?.name ? `${employee.shiftObj.name} (${employee.shiftObj.startTime} - ${employee.shiftObj.endTime})` : 'Not assigned')}
                </span>
              </div>
            </div>
          </div>

          {/* Compensation */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Compensation & Salary Structure
            </h4>
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-500">
                  <FontAwesomeIcon icon={faIndianRupeeSign} className="size-4 text-brand shrink-0"/>
                  Registered Monthly Salary
                </span>
                <span className="font-bold text-slate-900">
                  {employee.registeredSalary == null ? 'Not set' : formatCurrency(employee.registeredSalary)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">HRA</span>
                <span className="font-semibold text-slate-800">
                  {formatCurrency(employee.salary?.hra || 0)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Allowances</span>
                <span className="font-semibold text-slate-800">
                  {formatCurrency(employee.salary?.allowances || 0)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Net before payroll adjustments</span>
                <span className="font-semibold text-brand-dark">
                  {employee.salary?.net == null ? 'Not set' : formatCurrency(employee.salary.net)}
                </span>
              </div>
            </div>
          </div>

          {/* Bank Disbursement */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Disbursement & Banking
            </h4>
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-500">
                  <FontAwesomeIcon icon={faWallet} className="size-4 text-brand shrink-0"/>
                  Bank Name
                </span>
                <span className="font-semibold text-slate-900">
                  {employee.bankDetails?.bankName || '—'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Account Number</span>
                <span className="font-mono text-slate-700">
                  {employee.bankDetails?.accountNumber || '—'}
                </span>
              </div>
            </div>
          </div>

          {/* Emergency Contact */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Emergency Contact
            </h4>
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-500">
                  <FontAwesomeIcon icon={faUser} className="size-4 text-rose-500 shrink-0"/>
                  Contact Person
                </span>
                <span className="font-semibold text-slate-900">
                  {employee.emergencyContact?.name || '—'}{employee.emergencyContact?.relationship ? ` (${employee.emergencyContact.relationship})` : ''}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Emergency Phone</span>
                <span className="font-semibold text-slate-900">
                  {employee.emergencyContact?.phone || '—'}
                </span>
              </div>
            </div>
          </div>

          {/* Company Admin Role Access */}
          {numericId && (
            <div className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Application Role Access
              </h4>
              <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs">
                <div className="space-y-0.5 pr-3">
                  <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                    <FontAwesomeIcon icon={faShieldHalved} className="size-3.5 text-brand" />
                    Company Admin (COMPANY_ADMIN)
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {accessLoading
                      ? 'Checking role status...'
                      : companyAdminAccess
                        ? 'Authorized for QB Suite Company Admin App'
                        : 'Not authorized for Company Admin App'}
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant={companyAdminAccess ? 'outline' : 'default'}
                  disabled={accessLoading || accessSaving}
                  onClick={handleToggleCompanyAdmin}
                  className="h-8 text-[11px]"
                >
                  {accessSaving ? 'Saving...' : companyAdminAccess ? 'Revoke' : 'Grant'}
                </Button>
              </div>
            </div>
          )}

          {/* Quick Actions */}
          <div className="pt-2 flex items-center gap-2">
            <Button className="flex-1 bg-brand hover:bg-primary-hover text-primary-foreground font-semibold text-xs h-9" onClick={() => {
            toast.success(`Generated Profile Summary for ${employee.name}`);
            onOpenChange(false);
        }}>
              Export Profile (PDF)
            </Button>
            <Button variant="outline" className="border-slate-200 text-slate-700 text-xs h-9" onClick={() => {
            toast.info(`Sent direct notification to ${employee.email}`);
        }}>
              Message
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>);
}
