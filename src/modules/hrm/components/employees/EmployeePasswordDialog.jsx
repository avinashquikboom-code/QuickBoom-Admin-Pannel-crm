'use client';

import * as React from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/hooks/use-toast';
import {
  hrmError,
  loadEmployeeAccountStatus,
  resetEmployeePassword,
  resetEmployeePosPassword,
  setEmployeeForcePasswordChange,
  setEmployeePassword,
  setEmployeePosPassword,
} from '@/modules/hrm/hrm-api';
import {
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  XCircle,
} from 'lucide-react';

function evaluatePasswordStrength(password) {
  const val = String(password || '');
  const checks = {
    length: val.length >= 8,
    upper: /[A-Z]/.test(val),
    lower: /[a-z]/.test(val),
    digit: /\d/.test(val),
    special: /[^A-Za-z0-9]/.test(val),
  };
  const score = Object.values(checks).filter(Boolean).length;
  let label = 'Weak';
  let colorClass = 'bg-rose-500';
  let textClass = 'text-rose-600';
  if (score === 5 && val.length >= 10) {
    label = 'Strong';
    colorClass = 'bg-emerald-600';
    textClass = 'text-emerald-700';
  } else if (score >= 4) {
    label = 'Good';
    colorClass = 'bg-teal-500';
    textClass = 'text-teal-700';
  } else if (score >= 3) {
    label = 'Fair';
    colorClass = 'bg-amber-500';
    textClass = 'text-amber-700';
  }
  return { checks, score, label, colorClass, textClass, isValid: score === 5 };
}

function generateSecurePassword(length = 14) {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const special = '@#$%&*!?';
  const all = upper + lower + digits + special;

  const pick = (pool) => {
    if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
      const buf = new Uint32Array(1);
      window.crypto.getRandomValues(buf);
      return pool[buf[0] % pool.length];
    }
    return pool[Math.floor(Math.random() * pool.length)];
  };

  const chars = [pick(upper), pick(lower), pick(digits), pick(special)];
  for (let i = chars.length; i < length; i += 1) {
    chars.push(pick(all));
  }
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j =
      typeof window !== 'undefined' && window.crypto?.getRandomValues
        ? window.crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1)
        : Math.floor(Math.random() * (i + 1));
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

export function EmployeePasswordDialog({
  open,
  onOpenChange,
  employee,
  mode = 'set',
  onModeChange,
  onSuccess,
}) {
  const [newPassword, setNewPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [showPassword, setShowPassword] = React.useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = React.useState(false);
  const [forcePasswordChange, setForcePasswordChange] = React.useState(mode === 'reset');
  const [notifyEmail, setNotifyEmail] = React.useState(false);
  const [notifyWhatsapp, setNotifyWhatsapp] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);

  const [statusLoading, setStatusLoading] = React.useState(false);
  const [statusError, setStatusError] = React.useState('');
  const [accountStatus, setAccountStatus] = React.useState(null);

  React.useEffect(() => {
    if (!open) return;
    setNewPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setShowConfirmPassword(false);
    setForcePasswordChange(mode === 'reset');
    setNotifyEmail(false);
    setNotifyWhatsapp(false);
    setStatusError('');
  }, [open, mode, employee?.recordId]);

  React.useEffect(() => {
    if (!open || mode !== 'status' || !employee?.recordId) return;
    let active = true;
    setStatusLoading(true);
    setStatusError('');
    loadEmployeeAccountStatus(employee.recordId)
      .then((data) => {
        if (active) setAccountStatus(data);
      })
      .catch((err) => {
        if (active) setStatusError(hrmError(err));
      })
      .finally(() => {
        if (active) setStatusLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, mode, employee?.recordId]);

  const strength = React.useMemo(() => evaluatePasswordStrength(newPassword), [newPassword]);
  const isPosMode = mode === 'pos_set' || mode === 'pos_reset';
  const isPosPasswordValid = newPassword.trim().length >= 4;
  const isPasswordInputValid = isPosMode ? isPosPasswordValid : strength.isValid;
  const passwordsMatch = newPassword.length > 0 && newPassword === confirmPassword;

  const handleGenerate = () => {
    const generated = generateSecurePassword(14);
    setNewPassword(generated);
    setConfirmPassword(generated);
    setShowPassword(true);
    setShowConfirmPassword(true);
  };

  const handleCopyGenerated = async () => {
    if (!newPassword || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(newPassword);
      toast.success('Password copied to clipboard.');
    } catch {
      toast.error('Unable to copy password to clipboard.');
    }
  };

  const handleSubmitPassword = async (e) => {
    e.preventDefault();
    if (!employee?.recordId) return;

    if (isPosMode) {
      if (!isPosPasswordValid) {
        toast.error('POS password must be at least 4 characters long.');
        return;
      }
    } else if (!strength.isValid) {
      toast.error('Password must be 8+ characters with uppercase, lowercase, number, and special character.');
      return;
    }
    if (!passwordsMatch) {
      toast.error('New password and confirm password do not match.');
      return;
    }

    setSubmitting(true);
    try {
      if (isPosMode) {
        const payload = {
          newPassword,
          confirmPassword,
          mode: mode === 'pos_reset' ? 'RESET' : 'SET',
        };
        const res =
          mode === 'pos_reset'
            ? await resetEmployeePosPassword(employee.recordId, payload)
            : await setEmployeePosPassword(employee.recordId, payload);

        toast.success(
          res?.message ||
            (mode === 'pos_reset'
              ? 'POS Terminal password reset successfully.'
              : 'POS Terminal password set successfully.'),
        );
        onSuccess?.();
        onOpenChange(false);
        return;
      }

      const payload = {
        newPassword,
        confirmPassword,
        forcePasswordChange,
        notifyEmail,
        notifyWhatsapp,
        mode: mode === 'reset' ? 'RESET' : 'SET',
      };
      const res =
        mode === 'reset'
          ? await resetEmployeePassword(employee.recordId, payload)
          : await setEmployeePassword(employee.recordId, payload);

      toast.success(
        res?.message ||
          (mode === 'reset'
            ? 'Employee password reset successfully.'
            : 'Employee password set successfully.'),
      );
      onSuccess?.();
      onOpenChange(false);
    } catch (err) {
      toast.error(hrmError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleForceChange = async (nextValue) => {
    if (!employee?.recordId) return;
    setSubmitting(true);
    try {
      const res = await setEmployeeForcePasswordChange(employee.recordId, nextValue);
      setAccountStatus((prev) => (prev ? { ...prev, mustChangePassword: nextValue } : prev));
      toast.success(
        res?.message ||
          (nextValue
            ? 'Force password change enabled for next login.'
            : 'Force password change requirement cleared.'),
      );
      onSuccess?.();
    } catch (err) {
      toast.error(hrmError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const title =
    mode === 'status'
      ? 'Employee Account Status'
      : mode === 'pos_reset'
        ? 'Reset POS Password'
        : mode === 'pos_set'
          ? 'Set POS Password'
          : mode === 'reset'
            ? 'Reset Employee Password'
            : 'Set Employee Password';

  const description =
    mode === 'status'
      ? 'Inspect authentication account status, active sessions, and login security settings.'
      : mode === 'pos_reset'
        ? 'Reset the separate POS Terminal password for this employee. Regular employee password remains unchanged; active POS sessions are invalidated.'
        : mode === 'pos_set'
          ? 'Set a separate POS Terminal password for this employee without changing their regular employee password.'
          : mode === 'reset'
            ? 'Reset the employee password directly without OTP. Active sessions will be signed out.'
            : 'Manually set a password for this employee without OTP. Active sessions will be signed out.';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-[#172B24]">
            {mode === 'status' ? (
              <UserCheck className="size-5 text-emerald-700" />
            ) : (
              <KeyRound className="size-5 text-emerald-700" />
            )}
            {title}
          </DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        {employee && (
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-900">{employee.name}</span>
              <Badge variant="outline" className="font-mono text-[11px]">
                {employee.id}
              </Badge>
            </div>
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-slate-600">
              {employee.email && <span>Email: {employee.email}</span>}
              {employee.phone && <span>Phone: {employee.phone}</span>}
            </div>
          </div>
        )}

        {mode === 'status' ? (
          <div className="space-y-4">
            {statusLoading && (
              <div className="py-6 text-center text-sm text-slate-500">
                Loading account status...
              </div>
            )}
            {!statusLoading && statusError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                {statusError}
              </div>
            )}
            {!statusLoading && !statusError && accountStatus && (
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-lg border border-slate-200 p-2.5">
                    <p className="text-slate-500">Auth Account</p>
                    <p className="mt-1 font-semibold text-slate-900 flex items-center gap-1.5">
                      {accountStatus.hasAuthAccount ? (
                        <>
                          <CheckCircle2 className="size-4 text-emerald-600" />
                          Linked (User #{accountStatus.userId})
                        </>
                      ) : (
                        <>
                          <XCircle className="size-4 text-rose-600" />
                          Not Linked
                        </>
                      )}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-2.5">
                    <p className="text-slate-500">Account Active</p>
                    <p className="mt-1 font-semibold text-slate-900">
                      {accountStatus.isActive ? 'Active' : 'Inactive'} ·{' '}
                      {accountStatus.mobileLoginEnabled ? 'Mobile Enabled' : 'Mobile Disabled'}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-2.5">
                    <p className="text-slate-500">Active Sessions / Tokens</p>
                    <p className="mt-1 font-semibold text-slate-900">
                      {accountStatus.activeSessionCount ?? 0} sessions ·{' '}
                      {accountStatus.activeRefreshTokenCount ?? 0} refresh tokens
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-2.5">
                    <p className="text-slate-500">Password Change Required</p>
                    <p className="mt-1 font-semibold flex items-center gap-1.5">
                      {accountStatus.mustChangePassword ? (
                        <span className="text-amber-700 flex items-center gap-1">
                          <ShieldAlert className="size-4" />
                          Required on Next Login
                        </span>
                      ) : (
                        <span className="text-emerald-700 flex items-center gap-1">
                          <ShieldCheck className="size-4" />
                          Up to Date
                        </span>
                      )}
                    </p>
                  </div>
                </div>

                {accountStatus.hasAuthAccount && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <div>
                      <p className="font-medium text-slate-800">Force Password Change on Next Login</p>
                      <p className="text-[11px] text-slate-500">
                        Employee will be redirected to Change Password immediately after signing in.
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant={accountStatus.mustChangePassword ? 'outline' : 'default'}
                      disabled={submitting}
                      onClick={() => handleToggleForceChange(!accountStatus.mustChangePassword)}
                    >
                      {accountStatus.mustChangePassword ? 'Clear Requirement' : 'Require Change'}
                    </Button>
                  </div>
                )}
              </div>
            )}

            <DialogFooter className="gap-2 sm:justify-between">
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onModeChange?.('set')}
                >
                  Set Password
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onModeChange?.('reset')}
                >
                  Reset Password
                </Button>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
                Close
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <form onSubmit={handleSubmitPassword} className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-600">
                Need a strong password?
              </span>
              <div className="flex items-center gap-1.5">
                {newPassword && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={handleCopyGenerated}
                  >
                    <Copy className="mr-1 size-3.5" />
                    Copy
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 px-2.5 text-xs"
                  onClick={handleGenerate}
                >
                  <RefreshCw className="mr-1 size-3.5" />
                  Generate Strong Password
                </Button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="emp-new-password">New Password</Label>
              <div className="relative">
                <Input
                  id="emp-new-password"
                  type={showPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new password"
                  autoComplete="new-password"
                  className="pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>

              {!isPosMode && newPassword.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-500">Password strength</span>
                    <span className={`font-semibold ${strength.textClass}`}>{strength.label}</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full transition-all ${strength.colorClass}`}
                      style={{ width: `${(strength.score / 5) * 100}%` }}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[11px] text-slate-600">
                    <span className={strength.checks.length ? 'text-emerald-700' : ''}>
                      {strength.checks.length ? '✓' : '•'} 8+ characters
                    </span>
                    <span className={strength.checks.upper ? 'text-emerald-700' : ''}>
                      {strength.checks.upper ? '✓' : '•'} Uppercase letter
                    </span>
                    <span className={strength.checks.lower ? 'text-emerald-700' : ''}>
                      {strength.checks.lower ? '✓' : '•'} Lowercase letter
                    </span>
                    <span className={strength.checks.digit ? 'text-emerald-700' : ''}>
                      {strength.checks.digit ? '✓' : '•'} Number
                    </span>
                    <span className={strength.checks.special ? 'text-emerald-700' : ''}>
                      {strength.checks.special ? '✓' : '•'} Special character
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="emp-confirm-password">Confirm Password</Label>
              <div className="relative">
                <Input
                  id="emp-confirm-password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  autoComplete="new-password"
                  className="pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                >
                  {showConfirmPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
              {confirmPassword.length > 0 && !passwordsMatch && (
                <p className="text-[11px] text-rose-600">Passwords do not match.</p>
              )}
            </div>

            {!isPosMode && (
              <div className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/60 p-3">
              <label className="flex items-start gap-2.5 text-xs cursor-pointer">
                <Checkbox
                  checked={forcePasswordChange}
                  onCheckedChange={(checked) => setForcePasswordChange(Boolean(checked))}
                />
                <span>
                  <span className="font-medium text-slate-800 block">
                    Force Password Change on Next Login
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Require the employee to set a personal password immediately after signing in.
                  </span>
                </span>
              </label>

              <div className="border-t border-slate-200 pt-2 space-y-1.5">
                <p className="text-[11px] font-medium text-slate-600">
                  Optional Security Notice (plain-text passwords are never sent)
                </p>
                <div className="flex flex-wrap gap-4 text-xs">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <Checkbox
                      checked={notifyEmail}
                      onCheckedChange={(checked) => setNotifyEmail(Boolean(checked))}
                    />
                    <span>Notify via Email</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <Checkbox
                      checked={notifyWhatsapp}
                      onCheckedChange={(checked) => setNotifyWhatsapp(Boolean(checked))}
                    />
                    <span>Notify via WhatsApp</span>
                  </label>
                </div>
              </div>
            </div>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={submitting || !isPasswordInputValid || !passwordsMatch}
              >
                {submitting
                  ? 'Saving...'
                  : mode === 'pos_reset'
                    ? 'Reset POS Password'
                    : mode === 'pos_set'
                      ? 'Set POS Password'
                      : mode === 'reset'
                        ? 'Reset Password'
                        : 'Set Password'}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
