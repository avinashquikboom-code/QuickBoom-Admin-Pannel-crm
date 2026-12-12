'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Archive,
  BarChart3,
  ClipboardList,
  FilePlus2,
  Inbox,
  LayoutTemplate,
} from 'lucide-react';

const TABS = [
  { href: '/admin/forms/all', label: 'All Forms', icon: ClipboardList },
  { href: '/admin/forms/templates', label: 'Templates', icon: LayoutTemplate },
  { href: '/admin/forms/submissions', label: 'Submissions', icon: Inbox },
  { href: '/admin/forms/analytics', label: 'Analytics', icon: BarChart3 },
  { href: '/admin/forms/archived', label: 'Archived', icon: Archive },
];

export default function FormsSectionHeader({
  title,
  subtitle,
  rightSlot,
}) {
  const pathname = usePathname();

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-600/10 text-emerald-700">
            <ClipboardList className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {rightSlot}
          <Link
            href="/admin/forms/create"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700"
          >
            <FilePlus2 className="h-4 w-4" />
            Create New Form
          </Link>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3.5">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = pathname === tab.href;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                active
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
