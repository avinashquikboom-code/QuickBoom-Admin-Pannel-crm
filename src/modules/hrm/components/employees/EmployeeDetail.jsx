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
import { faCashRegister, faClock, faIndianRupeeSign, faLocationDot, faPhone, faUser, faUsers, faWallet } from '@fortawesome/free-solid-svg-icons';
import { faCalendar, faEnvelope } from '@fortawesome/free-regular-svg-icons';
export function EmployeeDetail({ employee, open, onOpenChange, }) {
    const [posLoading, setPosLoading] = React.useState(false);
    const [posSaving, setPosSaving] = React.useState(false);
    const [posAllowed, setPosAllowed] = React.useState(false);
    const [posOverride, setPosOverride] = React.useState('INHERIT');
    const [posBranch, setPosBranch] = React.useState('');
    const [posError, setPosError] = React.useState('');

    const empRecordId = employee?.recordId || employee?.rawId || (Number.isInteger(Number(employee?.id)) ? Number(employee.id) : null);

    const applyPermissionsPayload = React.useCallback((payload) => {
        const modules = Array.isArray(payload?.modules) ? payload.modules : [];
        const posMod = modules.find(
            (m) => String(m?.moduleKey || m?.key || '').toUpperCase() === 'POS',
        );
        if (posMod) {
            setPosAllowed(Boolean(posMod.effective));
            setPosOverride(posMod.override || 'INHERIT');
            return Boolean(posMod.effective);
        }
        return null;
    }, []);

    React.useEffect(() => {
        if (!open || !empRecordId) return;
        let active = true;
        setPosLoading(true);
        setPosError('');
        setPosBranch(employee?.branch || employee?.location || 'Head Office');
        api.get(`/employees/${empRecordId}/permissions`)
            .then((res) => {
                if (!active) return;
                const payload = res?.data?.data || res?.data || {};
                const found = applyPermissionsPayload(payload);
                if (found === null) {
                    setPosAllowed(false);
                    setPosOverride('INHERIT');
                }
            })
            .catch((err) => {
                if (!active) return;
                setPosError(err?.response?.data?.message || 'Failed to load POS access status.');
            })
            .finally(() => {
                if (active) setPosLoading(false);
            });
        return () => {
            active = false;
        };
    }, [open, empRecordId, employee?.branch, employee?.location, applyPermissionsPayload]);

    const handleTogglePosAccess = async (nextAllowed) => {
        if (!empRecordId || posSaving) return;
        const trimmedBranch = String(posBranch || '').trim();
        if (nextAllowed && !trimmedBranch) {
            setPosError('Please specify an assigned branch/store before enabling POS Login.');
            toast.error('Please specify an assigned branch/store before enabling POS Login.');
            return;
        }
        const prevAllowed = posAllowed;
        const prevOverride = posOverride;
        const nextOverride = nextAllowed ? 'ALLOW' : 'DENY';
        setPosSaving(true);
        setPosError('');
        try {
            if (trimmedBranch && trimmedBranch !== (employee?.branch || '')) {
                await api.patch(`/employees/${empRecordId}`, { branch: trimmedBranch });
            }
            const res = await api.put(`/employees/${empRecordId}/permissions`, {
                overrides: [{ moduleKey: 'POS', override: nextOverride }],
            });
            const payload = res?.data?.data || res?.data || {};
            const persistedEffective = applyPermissionsPayload(payload);
            if (persistedEffective === null) {
                throw new Error('Server did not return updated POS permission state.');
            }
            toast.success(
                persistedEffective
                    ? `POS Terminal login enabled for ${employee.name} (${trimmedBranch || 'Head Office'})`
                    : `POS Terminal login disabled for ${employee.name}`,
            );
        } catch (err) {
            setPosAllowed(prevAllowed);
            setPosOverride(prevOverride);
            const msg = err?.response?.data?.message || err?.message || 'Failed to update POS access permission.';
            setPosError(msg);
            toast.error(msg);
        } finally {
            setPosSaving(false);
        }
    };

    const handleSaveBranch = async () => {
        if (!empRecordId || posSaving) return;
        const trimmedBranch = String(posBranch || '').trim();
        if (!trimmedBranch) {
            setPosError('Branch name cannot be empty.');
            return;
        }
        setPosSaving(true);
        setPosError('');
        try {
            await api.patch(`/employees/${empRecordId}`, { branch: trimmedBranch });
            toast.success(`Assigned branch updated to "${trimmedBranch}"`);
        } catch (err) {
            const msg = err?.response?.data?.message || err?.message || 'Failed to update assigned branch.';
            setPosError(msg);
            toast.error(msg);
        } finally {
            setPosSaving(false);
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

          {/* POS Terminal Access Permission */}
          {empRecordId && (
            <div className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                POS Terminal Access
              </h4>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <FontAwesomeIcon icon={faCashRegister} className="size-4 text-emerald-700 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-slate-900">
                        Allow POS Login
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {posLoading
                          ? 'Loading permission status...'
                          : posOverride === 'ALLOW'
                            ? 'Explicitly Allowed'
                            : posOverride === 'DENY'
                              ? 'Explicitly Denied'
                              : 'Role Default'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={posLoading || posSaving}
                    onClick={() => handleTogglePosAccess(!posAllowed)}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out disabled:opacity-50 ${
                      posAllowed ? 'bg-[#16A34A]' : 'bg-slate-300'
                    }`}
                    role="switch"
                    aria-checked={posAllowed}
                    aria-label="Allow POS Login"
                  >
                    <span
                      className={`pointer-events-none inline-block size-5 transform rounded-full bg-white shadow transition duration-200 ease-in-out ${
                        posAllowed ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <div className="pt-2 border-t border-slate-200/80 flex items-center gap-2">
                  <input
                    type="text"
                    value={posBranch}
                    onChange={(e) => setPosBranch(e.target.value)}
                    placeholder="Assigned POS Branch"
                    disabled={posSaving}
                    className="flex-1 h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 outline-none focus:border-emerald-600"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={posSaving || posLoading}
                    onClick={handleSaveBranch}
                    className="h-8 text-[11px] px-2.5"
                  >
                    Save Branch
                  </Button>
                </div>

                {posError ? (
                  <p className="text-[11px] font-medium text-rose-600">{posError}</p>
                ) : null}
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
