'use client';

import * as React from 'react';
import { FormDrawer } from '@/components/common/drawers/FormDrawer';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/hooks/use-toast';
import {
  crmError,
  loadCustomerAccountStatus,
  resetCustomerPassword,
  setCustomerPassword,
} from '@/modules/crm/crm-api';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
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

export function CustomerPasswordDrawer({
  open,
  onOpenChange,
  customer,
  mode = 'set',
  onSuccess,
}) {
  const [newPassword, setNewPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [showPassword, setShowPassword] = React.useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = React.useState(false);
  const [forcePasswordChange, setForcePasswordChange] = React.useState(false);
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
    setStatusError('');
    setAccountStatus(null);
  }, [open, mode, customer?.id]);

  React.useEffect(() => {
    if (!open || !customer?.id) return;
    let active = true;
    setStatusLoading(true);
    setStatusError('');
    loadCustomerAccountStatus(customer.id)
      .then((data) => {
        if (active) setAccountStatus(data);
      })
      .catch((err) => {
        if (active) setStatusError(crmError(err));
      })
      .finally(() => {
        if (active) setStatusLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, customer?.id]);

  const effectiveMode = accountStatus
    ? accountStatus.hasAuthAccount
      ? 'reset'
      : 'set'
    : mode;

  const strength = React.useMemo(() => evaluatePasswordStrength(newPassword), [newPassword]);
  const passwordsMatch = newPassword.length > 0 && newPassword === confirmPassword;
  const isInactive = accountStatus
    ? !accountStatus.customerActive || !accountStatus.isActive
    : customer?.isActive === false;
  const missingEmail = effectiveMode === 'set' && !(accountStatus?.email || customer?.email);

  const handleGenerate = () => {
    const generated = generateSecurePassword(14);
    setNewPassword(generated);
    setConfirmPassword(generated);
    setShowPassword(true);
    setShowConfirmPassword(true);
  };

  const handleCopy = async () => {
    if (!newPassword || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(newPassword);
      toast.success('Password copied to clipboard.');
    } catch {
      toast.error('Unable to copy password.');
    }
  };

  const handleSave = async () => {
    if (!customer?.id) return;
    if (missingEmail) {
      toast.error('Customer email is required to create login access.');
      return;
    }
    if (!strength.isValid) {
      toast.error('Password must be 8+ characters with uppercase, lowercase, number, and special character.');
      return;
    }
    if (!passwordsMatch) {
      toast.error('New password and confirm password do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        newPassword,
        confirmPassword,
        forcePasswordChange,
        mode: effectiveMode === 'reset' ? 'RESET' : 'SET',
      };
      const res =
        effectiveMode === 'reset'
          ? await resetCustomerPassword(customer.id, payload)
          : await setCustomerPassword(customer.id, payload);

      toast.success(
        res?.message ||
          (effectiveMode === 'reset'
            ? 'Customer password reset successfully.'
            : 'Customer password set successfully.'),
      );
      onSuccess?.();
      onOpenChange(false);
    } catch (err) {
      toast.error(crmError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const customerName = customer?.companyName || customer?.name || `Customer #${customer?.id || ''}`;
  const title = effectiveMode === 'reset' ? 'Reset Customer Password' : 'Set Customer Password';
  const description =
    effectiveMode === 'reset'
      ? 'Reset the Customer App password directly without OTP. Active sessions will be invalidated.'
      : 'Create Customer App login access and set a password without OTP.';

  return (
    <FormDrawer
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      onSubmit={handleSave}
      submitLabel={submitting ? 'Saving...' : 'Save Password'}
      cancelLabel="Cancel"
      loading={submitting}
      disabled={submitting || !strength.isValid || !passwordsMatch || missingEmail}
      size="standard"
    >
      <div className="space-y-5">
        {customer && (
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-sm text-slate-900">{customerName}</span>
              <Badge variant="outline" className="font-mono text-[11px]">
                ID #{customer.id}
              </Badge>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-slate-600">
              <span>Email: {accountStatus?.email || customer.email || 'Not set'}</span>
              <span>Phone: {accountStatus?.phone || customer.phone || 'Not set'}</span>
            </div>

            {statusLoading ? (
              <p className="text-[11px] text-slate-500">Checking customer authentication status...</p>
            ) : statusError ? (
              <p className="text-[11px] text-rose-600">{statusError}</p>
            ) : accountStatus ? (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {accountStatus.hasAuthAccount ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 border border-emerald-200">
                    <CheckCircle2 className="size-3.5" />
                    Auth Account Linked (User #{accountStatus.userId})
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-800 border border-amber-200">
                    <XCircle className="size-3.5" />
                    No Login Account Yet
                  </span>
                )}
                {accountStatus.hasAuthAccount && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                    {accountStatus.activeSessionCount ?? 0} active sessions
                  </span>
                )}
                {accountStatus.mustChangePassword && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-700 border border-amber-200">
                    <ShieldAlert className="size-3.5" />
                    Change Required on Next Login
                  </span>
                )}
              </div>
            ) : null}
          </div>
        )}

        {isInactive && (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <AlertTriangle className="size-4 shrink-0 text-amber-600 mt-0.5" />
            <div>
              <p className="font-semibold">Customer Account is Inactive</p>
              <p className="text-[11px] text-amber-800 mt-0.5">
                You can still update the password now, but the customer must be activated before they can sign in to the Customer App.
              </p>
            </div>
          </div>
        )}

        {missingEmail && (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
            <ShieldAlert className="size-4 shrink-0 text-rose-600 mt-0.5" />
            <div>
              <p className="font-semibold">Customer Email Required</p>
              <p className="text-[11px] mt-0.5">
                Please edit this customer and add a valid email address before creating login access.
              </p>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-600">Password Setup</span>
          <div className="flex items-center gap-1.5">
            {newPassword && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs"
                onClick={handleCopy}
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
          <Label htmlFor="cust-new-password">New Password</Label>
          <div className="relative">
            <Input
              id="cust-new-password"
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

          {newPassword.length > 0 && (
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
          <Label htmlFor="cust-confirm-password">Confirm Password</Label>
          <div className="relative">
            <Input
              id="cust-confirm-password"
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

        <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-xs cursor-pointer">
          <Checkbox
            checked={forcePasswordChange}
            onCheckedChange={(checked) => setForcePasswordChange(Boolean(checked))}
          />
          <span>
            <span className="font-medium text-slate-800 flex items-center gap-1.5">
              <ShieldCheck className="size-3.5 text-emerald-700" />
              Force Password Change on Next Login
            </span>
            <span className="text-[11px] text-slate-500 block mt-0.5">
              Require the customer to set a personal password immediately after signing in to the Customer App.
            </span>
          </span>
        </label>
      </div>
    </FormDrawer>
  );
}
