'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { FontAwesomeIcon } from '@/components/icons/FontAwesomeIcon';
import { icons } from '@/theme/icons';
import { cn } from '@/lib/utils';
import { toast } from '@/hooks/use-toast';
import { loginAdmin, validateLoginForm } from '@/lib/auth/admin-login';
import { loginDeveloper, validateDeveloperLoginForm } from '@/lib/auth/developer-login';
import { loginPos, validatePosLoginForm } from '@/lib/auth/pos-login';
import { faCashRegister, faTerminal } from '@fortawesome/free-solid-svg-icons';
import { LOGIN_BRAND, QbSuiteLogoMark } from './login-branding-panel';

export function LoginFormCard({ className, loginMode: controlledMode, onModeChange }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [localMode, setLocalMode] = React.useState(() => {
    const m = searchParams.get('mode');
    if (m === 'developer') return 'developer';
    if (m === 'pos') return 'pos';
    return 'admin';
  });
  const loginMode = controlledMode ?? localMode;
  const setLoginMode = onModeChange ?? setLocalMode;
  const isDevMode = loginMode === 'developer';
  const isPosMode = loginMode === 'pos';
  const ui = isDevMode
    ? {
        card: 'border-white/10 bg-[#0F1916] shadow-[0_12px_40px_rgba(0,0,0,0.45)]',
        title: '#E6F2EC',
        muted: '#8AA399',
        label: '#E6F2EC',
        input:
          'border-white/10 bg-[#0B1210] font-mono text-[#E6F2EC] placeholder:text-[#4D6459] focus:border-[#34D399] focus:ring-2 focus:ring-[#34D399]/20',
        divider: 'border-white/10',
        link: 'text-[#34D399] hover:text-[#6EE7B7]',
        btn: 'linear-gradient(90deg, #059669 0%, #34D399 100%)',
        btnText: 'text-[#04130E]',
      }
    : {
        card: 'border-[#E2E8E5] bg-white shadow-[0_12px_40px_rgba(7,61,48,0.08)]',
        title: LOGIN_BRAND.navy,
        muted: LOGIN_BRAND.muted,
        label: LOGIN_BRAND.navy,
        input:
          'bg-white text-[#142D25] placeholder:text-[#94A3B8] border-[#E2E8E5] focus:border-[#123D32] focus:ring-2 focus:ring-[#E8F1EC]',
        divider: 'border-[#E2E8E5]',
        link: 'text-[#123D32] hover:text-[#176B50]',
        btn: `linear-gradient(90deg, ${LOGIN_BRAND.primary} 0%, ${LOGIN_BRAND.secondaryGreen} 100%)`,
        btnText: 'text-white',
      };
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [remember, setRemember] = React.useState(false);
  const [showPassword, setShowPassword] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [fieldErrors, setFieldErrors] = React.useState({});
  const [formNotice, setFormNotice] = React.useState(null);
  const [showAdminHelp, setShowAdminHelp] = React.useState(false);

  React.useEffect(() => {
    const reason = searchParams.get('reason');
    if (reason === 'session_expired') {
      setFormNotice({
        level: 'warning',
        message: 'Your session has expired. Please sign in again.',
      });
    }
  }, [searchParams]);

  const switchMode = (mode) => {
    setLoginMode(mode);
    setFieldErrors({});
    setFormNotice(null);
  };

  const onSubmit = (event) => {
    event.preventDefault();
    if (loading) {
      return;
    }
    setFormNotice(null);
    const errors = isDevMode
      ? validateDeveloperLoginForm({ email, password })
      : isPosMode
        ? validatePosLoginForm({ email, password })
        : validateLoginForm({ email, password });
    setFieldErrors(errors);
    if (!email.trim() && !password) {
      toast.error(
        isPosMode
          ? 'Please enter your Employee ID or registered email and password.'
          : 'Please enter your login ID/email and password.',
        { id: 'login-missing-fields' },
      );
    }
    if (Object.keys(errors).length > 0) {
      return;
    }

    setLoading(true);
    const trimmedEmail = email.trim();

    if (isPosMode) {
      loginPos({ email: trimmedEmail, password, remember })
        .then(() => {
          toast.success('POS Terminal login successful. Welcome!', { id: 'pos-login-success' });
          const next = searchParams.get('next');
          const destination =
            next && next.startsWith('/admin/pos') ? next : '/admin/pos';
          router.push(destination);
          router.refresh();
        })
        .catch((error) => {
          const message = error?.message || 'Unable to sign in to POS Terminal.';
          setFormNotice({ level: error?.level || 'error', message });
          const notify = error?.level === 'warning' ? toast.warning : toast.error;
          notify(message, { id: `pos-login-${message}` });
        })
        .finally(() => setLoading(false));
      return;
    }

    if (isDevMode) {
      loginDeveloper({ email: trimmedEmail, password, remember })
        .then(() => {
          toast.success('Developer login successful. Welcome!', { id: 'dev-login-success' });
          const next = searchParams.get('next');
          const destination =
            next && next.startsWith('/developer') ? next : '/developer/dashboard';
          router.push(destination);
          router.refresh();
        })
        .catch((error) => {
          const message = error?.message || 'Unable to sign in as Developer.';
          setFormNotice({ level: error?.level || 'error', message });
          const notify = error?.level === 'warning' ? toast.warning : toast.error;
          notify(message, { id: `dev-login-${message}` });
        })
        .finally(() => setLoading(false));
      return;
    }

    loginAdmin({ email: trimmedEmail, password, remember })
      .then(() => {
        toast.success('Login successful. Welcome back!', { id: 'login-success' });
        const next = searchParams.get('next');
        const destination =
          next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/login') && !next.startsWith('/developer')
            ? next
            : '/admin/dashboard';
        router.push(destination);
        router.refresh();
      })
      .catch((error) => {
        const message = error?.message || 'Something went wrong. Please try again later.';
        setFormNotice({ level: error?.level || 'error', message });
        const notify = error?.level === 'warning' ? toast.warning : toast.error;
        notify(message, { id: `login-${message}` });
      })
      .finally(() => setLoading(false));
  };

  return (
    <div
      className={cn(
        'w-full max-w-[460px] rounded-2xl border px-6 py-7 sm:px-9 sm:py-8',
        ui.card,
        className,
      )}
    >
      <div className={cn(
          'mb-5 grid grid-cols-3 gap-1 rounded-2xl border p-1',
          isDevMode ? 'border-white/10 bg-[#0B1210]' : 'border-[#E2E8E5] bg-[#F3F8F5]',
        )}
      >
        <button
          type="button"
          onClick={() => switchMode('admin')}
          className={cn(
            'flex items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-[11px] sm:text-xs font-semibold transition-all whitespace-nowrap',
            loginMode === 'admin'
              ? 'bg-white text-[#123D32] shadow-xs'
              : isDevMode
                ? 'text-[#8AA399] hover:text-white'
                : 'text-[#64748B] hover:text-[#123D32]',
          )}
        >
          <span className={cn('size-1.5 rounded-full shrink-0', loginMode === 'admin' ? 'bg-[#123D32]' : 'bg-transparent')} />
          Admin Login
        </button>
        <button
          type="button"
          onClick={() => switchMode('developer')}
          className={cn(
            'flex items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-[11px] sm:text-xs font-semibold transition-all whitespace-nowrap',
            isDevMode
              ? 'bg-[#34D399] text-[#04130E] shadow-xs'
              : 'text-[#64748B] hover:text-[#123D32]',
          )}
        >
          <span className={cn('size-1.5 rounded-full shrink-0', isDevMode ? 'bg-[#04130E]' : 'bg-transparent')} />
          Developer Login
        </button>
        <button
          type="button"
          onClick={() => switchMode('pos')}
          className={cn(
            'flex items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-[11px] sm:text-xs font-semibold transition-all whitespace-nowrap',
            isPosMode
              ? 'bg-white text-[#123D32] shadow-xs'
              : isDevMode
                ? 'text-[#8AA399] hover:text-white'
                : 'text-[#64748B] hover:text-[#123D32]',
          )}
        >
          <span className={cn('size-1.5 rounded-full shrink-0', isPosMode ? 'bg-[#22C55E]' : 'bg-transparent')} />
          POS Login
        </button>
      </div>

      <div className="flex flex-col items-center text-center">
        {isDevMode ? (
          <div className="flex size-10 items-center justify-center rounded-[12px] border border-[#34D399]/30 bg-[#34D399]/10">
            <FontAwesomeIcon icon={faTerminal} className="size-[18px] text-[#34D399]" aria-hidden />
          </div>
        ) : isPosMode ? (
          <div className="flex size-10 items-center justify-center rounded-[12px] border border-[#22C55E]/30 bg-[#E8F1EC]">
            <FontAwesomeIcon icon={faCashRegister} className="size-[18px] text-[#123D32]" aria-hidden />
          </div>
        ) : (
          <QbSuiteLogoMark size="sm" />
        )}
        <div className="mt-3 flex items-center gap-2">
          <h2
            className="text-xl font-bold tracking-tight sm:text-2xl"
            style={{ color: ui.title }}
          >
            {isDevMode ? 'Developer Workspace' : isPosMode ? 'POS Terminal Login' : 'Welcome Back'}
          </h2>
          {isDevMode && (
            <span className="rounded-md border border-[#34D399]/30 bg-[#34D399]/10 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#34D399]">
              Dev
            </span>
          )}
          {isPosMode && (
            <span className="rounded-md border border-[#22C55E]/30 bg-[#E8F1EC] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#123D32]">
              POS
            </span>
          )}
        </div>
        <p className="mt-1.5 text-sm" style={{ color: ui.muted }}>
          {isDevMode
            ? 'Sign in with your Development Department credentials'
            : isPosMode
              ? 'Sign in to access your assigned POS terminal.'
              : 'Sign in to your QB Suite Admin account to continue'}
        </p>
      </div>

      {isDevMode ? (
        <div className="mt-4 rounded-xl border border-[#34D399]/20 bg-[#34D399]/[0.06] px-3.5 py-3 text-xs">
          <div className="font-mono font-bold text-[#34D399]">// Development Department Access</div>
          <p className="mt-0.5 text-[11px] text-[#8AA399]">
            Authorized for active Engineering, QA, DevOps, and Tech Lead accounts.
          </p>
        </div>
      ) : null}

      {formNotice ? (
        <div
          role="alert"
          className={cn(
            'mt-5 flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-medium',
            formNotice.level === 'warning'
              ? 'border-amber-200 bg-amber-50 text-amber-800'
              : 'border-red-200 bg-red-50 text-[#DC2626]',
          )}
        >
          <FontAwesomeIcon
            icon={icons.shield || icons.lock}
            className="mt-0.5 size-3.5 shrink-0"
            aria-hidden
          />
          <span>{formNotice.message}</span>
        </div>
      ) : null}

      <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
        <div className="space-y-1.5">
          <label
            htmlFor="admin-login-email"
            className="block text-[13px] font-semibold"
            style={{ color: ui.label }}
          >
            {isDevMode
              ? 'Employee Email / Login ID'
              : isPosMode
                ? 'Employee ID or Email Address'
                : 'Email Address'}
          </label>
          <div className="relative">
            <FontAwesomeIcon
              icon={icons.mail}
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2"
              style={{ color: ui.muted }}
              aria-hidden
            />
            <input
              id="admin-login-email"
              name="email"
              type={isDevMode || isPosMode ? 'text' : 'email'}
              inputMode="email"
              autoComplete="username"
              placeholder={
                isDevMode
                  ? 'dev@company.com or EMP-001'
                  : isPosMode
                    ? 'Enter your Employee ID or registered email'
                    : 'name@company.com'
              }
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (fieldErrors.email) {
                  setFieldErrors((prev) => ({ ...prev, email: undefined }));
                }
              }}
              className={cn(
                'h-11 w-full rounded-xl border pr-3 pl-10 text-sm outline-none transition-[border-color,box-shadow]',
                fieldErrors.email ? 'border-[#DC2626] ring-2 ring-red-100/30' : ui.input,
                fieldErrors.email && (isDevMode ? 'bg-[#0B1210] text-[#E6F2EC]' : 'bg-white text-[#142D25]'),
              )}
              aria-invalid={!!fieldErrors.email}
              aria-describedby={fieldErrors.email ? 'admin-login-email-error' : undefined}
              required
            />
          </div>
          {fieldErrors.email ? (
            <p id="admin-login-email-error" className="text-xs font-medium text-[#DC2626]">
              {fieldErrors.email}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="admin-login-password"
            className="block text-[13px] font-semibold"
            style={{ color: ui.label }}
          >
            Password
          </label>
          <div className="relative">
            <FontAwesomeIcon
              icon={icons.lock}
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2"
              style={{ color: ui.muted }}
              aria-hidden
            />
            <input
              id="admin-login-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }
              }}
              className={cn(
                'h-11 w-full rounded-xl border pr-11 pl-10 text-sm outline-none transition-[border-color,box-shadow]',
                fieldErrors.password ? 'border-[#DC2626] ring-2 ring-red-100/30' : ui.input,
                fieldErrors.password && (isDevMode ? 'bg-[#0B1210] text-[#E6F2EC]' : 'bg-white text-[#142D25]'),
              )}
              aria-invalid={!!fieldErrors.password}
              aria-describedby={fieldErrors.password ? 'admin-login-password-error' : undefined}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className={cn(
                'absolute top-1/2 right-2 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg transition',
                isDevMode
                  ? 'text-[#8AA399] hover:bg-white/10 hover:text-white'
                  : 'text-[#64748B] hover:bg-[#F3F8F5] hover:text-[#142D25]',
              )}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? (
                <FontAwesomeIcon icon={icons.eyeSlash} className="size-4" />
              ) : (
                <FontAwesomeIcon icon={icons.eye} className="size-4" />
              )}
            </button>
          </div>
          {fieldErrors.password ? (
            <p id="admin-login-password-error" className="text-xs font-medium text-[#DC2626]">
              {fieldErrors.password}
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] font-medium" style={{ color: isDevMode ? '#8AA399' : '#475569' }}>
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              className={cn('size-4 rounded', isDevMode ? 'accent-[#34D399]' : 'border-[#E2E8E5] accent-[#123D32]')}
            />
            Remember me
          </label>
          <Link
            href="/forgot-password"
            className={cn('text-[13px] font-semibold transition', ui.link)}
          >
            Forgot Password?
          </Link>
        </div>

        <button
          type="submit"
          disabled={loading}
          className={cn(
            'mt-1 flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold shadow-[0_6px_18px_rgba(18,61,50,0.24)] transition hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70',
            ui.btnText,
          )}
          style={{ background: ui.btn }}
        >
          {loading ? (
            <>
              <FontAwesomeIcon icon={icons.spinner} className="size-4 animate-spin" aria-hidden />
              Signing in...
            </>
          ) : (
            <>
              <FontAwesomeIcon icon={icons.signIn} className="size-4" aria-hidden />
              {isDevMode ? 'Login as Developer' : isPosMode ? 'Sign In to POS Terminal' : 'Sign In'}
            </>
          )}
        </button>
        {isDevMode ? (
          <button
            type="button"
            onClick={() => switchMode('admin')}
            className={cn('w-full py-1 text-center text-xs font-semibold hover:underline', ui.link)}
          >
            ← Back to Admin Login
          </button>
        ) : null}
      </form>

      <div className={cn('mt-5 border-t pt-4 text-center', ui.divider)}>
        <p className="text-xs" style={{ color: ui.muted }}>
          Need workspace access or account help?{' '}
          <button
            type="button"
            onClick={() => setShowAdminHelp((prev) => !prev)}
            className={cn('font-semibold underline-offset-2 hover:underline', isDevMode ? 'text-[#34D399]' : 'text-[#123D32]')}
          >
            Contact Your Administrator
          </button>
        </p>
        {showAdminHelp ? (
          <div className={cn('mt-2.5 rounded-xl border px-3 py-2 text-left text-xs', isDevMode ? 'border-white/10 bg-[#0B1210] text-[#E6F2EC]' : 'border-[#E2E8E5] bg-[#F3F8F5] text-[#142D25]')}>
            <p className="font-semibold">Administrator Support</p>
            <p className="mt-0.5" style={{ color: ui.muted }}>
              Reach your organization&apos;s Super Admin or email{' '}
              <a href="mailto:support@qbapp.online" className="font-medium underline" style={{ color: isDevMode ? '#34D399' : '#123D32' }}>
                support@qbapp.online
              </a>{' '}
              to provision or unlock your account.
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
