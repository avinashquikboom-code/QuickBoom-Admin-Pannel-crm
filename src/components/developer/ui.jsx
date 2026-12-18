'use client';

import React from 'react';
import Link from 'next/link';
import { Inbox, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

/* ---------- buttons ---------- */
const BTN_BASE =
  'inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50';
export const btn = {
  primary: cn(BTN_BASE, 'bg-emerald-600 text-white shadow-sm hover:bg-emerald-700'),
  dark: cn(BTN_BASE, 'bg-slate-900 text-white hover:bg-slate-800'),
  ghost: cn(BTN_BASE, 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'),
  warn: cn(BTN_BASE, 'border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'),
  danger: cn(BTN_BASE, 'bg-rose-600 text-white shadow-sm hover:bg-rose-700'),
};

export const inputCls =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100';

/* ---------- layout ---------- */
export function Page({ children, className }) {
  return <div className={cn('mx-auto w-full min-w-0 max-w-6xl space-y-4 sm:space-y-6 2xl:max-w-7xl', className)}>{children}</div>;
}

export function PageHeader({ eyebrow, title, subtitle, actions }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="text-[11px] font-semibold uppercase tracking-widest text-emerald-600">{eyebrow}</p>
        ) : null}
        <h2 className="mt-0.5 text-lg font-bold tracking-tight text-slate-900 sm:text-xl">{title}</h2>
        {subtitle ? <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto [&>*]:max-sm:flex-1">{actions}</div> : null}
    </div>
  );
}

export function Card({ className, children, ...rest }) {
  return (
    <div
      className={cn('rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]', className)}
      {...rest}
    >
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, action, icon: Icon }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-slate-100 px-4 py-3.5 sm:px-5">
      <div className="flex min-w-0 items-center gap-2.5">
        {Icon ? (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
            <Icon className="h-4 w-4" />
          </span>
        ) : null}
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
          {subtitle ? <p className="text-xs text-slate-500">{subtitle}</p> : null}
        </div>
      </div>
      {action}
    </div>
  );
}

const TONES = {
  emerald: { icon: 'bg-emerald-50 text-emerald-600', badge: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15' },
  amber: { icon: 'bg-amber-50 text-amber-600', badge: 'bg-amber-50 text-amber-700 ring-amber-600/20' },
  rose: { icon: 'bg-rose-50 text-rose-600', badge: 'bg-rose-50 text-rose-700 ring-rose-600/15' },
  sky: { icon: 'bg-sky-50 text-sky-600', badge: 'bg-sky-50 text-sky-700 ring-sky-600/15' },
  violet: { icon: 'bg-violet-50 text-violet-600', badge: 'bg-violet-50 text-violet-700 ring-violet-600/15' },
  slate: { icon: 'bg-slate-100 text-slate-600', badge: 'bg-slate-100 text-slate-600 ring-slate-500/15' },
};

export function StatCard({ label, value, icon: Icon, tone = 'emerald', href, hint }) {
  const t = TONES[tone] || TONES.emerald;
  const body = (
    <Card className={cn('h-full p-3.5 transition sm:p-4', href && 'hover:border-emerald-300 hover:shadow-md')}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-500">{label}</span>
        {Icon ? (
          <span className={cn('flex h-8 w-8 items-center justify-center rounded-lg', t.icon)}>
            <Icon className="h-4 w-4" />
          </span>
        ) : null}
      </div>
      <div className="mt-2 truncate text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">{value}</div>
      {hint ? <div className="mt-0.5 text-xs text-slate-500">{hint}</div> : null}
    </Card>
  );
  return href ? <Link href={href} className="block min-w-0">{body}</Link> : body;
}

export function Badge({ tone = 'slate', dot, children, className }) {
  const t = TONES[tone] || TONES.slate;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset',
        t.badge,
        className,
      )}
    >
      {dot ? <span className="size-1.5 rounded-full bg-current" /> : null}
      {children}
    </span>
  );
}

const pretty = (v) =>
  String(v || '')
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());

export function statusTone(status) {
  const s = String(status || '').toUpperCase();
  if (['COMPLETED', 'DONE', 'RESOLVED', 'CLOSED', 'PRESENT', 'ACTIVE', 'WORKING'].includes(s)) return 'emerald';
  if (['IN_PROGRESS', 'IN_REVIEW', 'TESTING', 'OPEN', 'PAUSED', 'ON_HOLD'].includes(s)) return 'amber';
  if (['BLOCKED', 'CRITICAL', 'ABSENT', 'REJECTED', 'CANCELLED'].includes(s)) return 'rose';
  if (['TODO', 'NEW', 'PLANNED'].includes(s)) return 'sky';
  return 'slate';
}
export function priorityTone(p) {
  const s = String(p || '').toUpperCase();
  if (['CRITICAL', 'URGENT'].includes(s)) return 'rose';
  if (s === 'HIGH') return 'amber';
  if (s === 'LOW') return 'slate';
  return 'sky';
}
export function StatusBadge({ status, tone }) {
  return (
    <Badge tone={tone || statusTone(status)} dot>
      {pretty(status) || '—'}
    </Badge>
  );
}
export { pretty };

/* ---------- states ---------- */
export function LoadingState({ label = 'Loading…' }) {
  return (
    <div className="flex items-center justify-center py-20 text-sm text-slate-500">
      <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-600" />
      {label}
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, text }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
        <Icon className="h-5 w-5" />
      </span>
      <p className="mt-3 text-sm font-semibold text-slate-800">{title}</p>
      {text ? <p className="mt-1 max-w-xs text-xs text-slate-500">{text}</p> : null}
    </div>
  );
}

export function Segmented({ options, value, onChange }) {
  return (
    <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:overflow-visible sm:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
    <div className="inline-flex gap-1 rounded-xl border border-slate-200 bg-slate-100/70 p-1 sm:flex-wrap">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => onChange(o.id)}
          className={cn(
            'whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition',
            value === o.id ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500 hover:text-slate-800',
          )}
        >
          {o.label}
          {o.count != null ? (
            <span className={cn('ml-1.5 text-[10px]', value === o.id ? 'text-emerald-600' : 'text-slate-400')}>
              {o.count}
            </span>
          ) : null}
        </button>
      ))}
    </div>
    </div>
  );
}

export function Avatar({ name = '', size = 'md' }) {
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join('') || 'DV';
  const sz = size === 'lg' ? 'h-16 w-16 text-xl rounded-2xl' : size === 'sm' ? 'h-8 w-8 text-[11px] rounded-lg' : 'h-10 w-10 text-sm rounded-xl';
  return (
    <span className={cn('flex shrink-0 items-center justify-center bg-emerald-600 font-bold text-white', sz)}>
      {initials}
    </span>
  );
}

export const fmtDate = (v, opts = { day: '2-digit', month: 'short', year: 'numeric' }) => {
  if (!v) return '—';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleDateString('en-IN', opts);
};
export const fmtClock = (v) => {
  if (!v) return '--:--';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
};
