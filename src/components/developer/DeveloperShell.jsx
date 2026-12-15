'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bug,
  CalendarCheck2,
  CheckSquare,
  Clock,
  FolderKanban,
  Home,
  LogOut,
  Menu,
  MessageSquare,
  UserCircle2,
  X,
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { clearCachedDevToken, devApiGet } from '@/lib/api/developer-client';
import { logoutDeveloper } from '@/lib/auth/developer-login';
import { cn } from '@/lib/utils';

const DEV_NAV_ITEMS = [
  { name: 'Home', href: '/developer/dashboard', icon: Home },
  { name: 'Attendance', href: '/developer/attendance', icon: CalendarCheck2 },
  { name: 'My Tasks', href: '/developer/tasks', icon: CheckSquare },
  { name: 'Projects', href: '/developer/projects', icon: FolderKanban },
  { name: 'Issues & Bugs', href: '/developer/issues', icon: Bug },
  { name: 'Work Sessions', href: '/developer/work-sessions', icon: Clock },
  { name: 'Team Chat', href: '/developer/chat', icon: MessageSquare },
  { name: 'Profile', href: '/developer/profile', icon: UserCircle2 },
];

export default function DeveloperShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profile, setProfile] = useState(null);

  useEffect(() => {
    let active = true;
    devApiGet('/dev-app/me')
      .then((res) => {
        if (active) setProfile(res);
      })
      .catch((err) => {
        if (err?.status === 401 || err?.status === 403) {
          clearCachedDevToken();
          router.replace('/login?mode=developer&reason=session_expired');
        }
      });
    return () => {
      active = false;
    };
  }, [router]);

  const handleLogout = async () => {
    clearCachedDevToken();
    await logoutDeveloper();
    toast.success('Signed out from Developer Portal');
    router.replace('/login?mode=developer');
  };

  const fullName = profile
    ? [profile.firstName, profile.lastName].filter(Boolean).join(' ') || profile.email
    : 'Developer';

  const initials = fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'DV';

  const activeItem =
    DEV_NAV_ITEMS.find(
      (i) => pathname === i.href || pathname?.startsWith(`${i.href}/`),
    ) || DEV_NAV_ITEMS[0];

  const SidebarNav = ({ onNavigate }) => (
    <div className="flex h-full flex-col bg-white">
      <div className="flex min-h-[76px] items-center justify-between border-b border-slate-100 px-4">
        <Link
          href="/developer/dashboard"
          onClick={onNavigate}
          className="flex items-center gap-3"
        >
          <Image
            src="/app_logo.png"
            alt="QB Suite Developer"
            width={40}
            height={40}
            className="h-10 w-10 rounded-xl object-contain ring-1 ring-slate-200/80"
          />
          <div>
            <div className="text-sm font-extrabold tracking-tight text-[#0b1547]">
              QB Suite Dev
            </div>
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#04913c]">
              <span className="size-1.5 rounded-full bg-emerald-500" />
              Developer Portal
            </div>
          </div>
        </Link>
        {onNavigate && (
          <button
            type="button"
            onClick={onNavigate}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Workspace
        </div>
        {DEV_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname?.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                'flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-semibold transition-all',
                active
                  ? 'bg-gradient-to-r from-[#04913c] to-[#0b7a36] text-white shadow-sm'
                  : 'text-slate-600 hover:bg-emerald-50/70 hover:text-[#04913c]',
              )}
            >
              <span
                className={cn(
                  'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors',
                  active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500',
                )}
              >
                <Icon className="h-4 w-4" />
              </span>
              <span>{item.name}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-slate-100 p-3">
        <Link
          href="/developer/profile"
          onClick={onNavigate}
          className="mb-2.5 flex items-center gap-2.5 rounded-xl bg-slate-50/90 p-2.5 transition hover:bg-slate-100/80"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#04913c] to-teal-600 text-xs font-bold text-white">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-bold text-slate-900">{fullName}</div>
            <div className="truncate text-[11px] text-slate-500">
              {profile?.designation?.name || 'Developer'} • {profile?.employeeCode || 'DEV'}
            </div>
          </div>
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50/80 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#f4f7f5] text-slate-900">
      <aside className="hidden w-64 shrink-0 border-r border-slate-200/80 bg-white lg:block">
        <div className="sticky top-0 h-screen">
          <SidebarNav />
        </div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw] shadow-xl">
            <SidebarNav onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur-xs sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
              aria-label="Open Developer Navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-base font-bold tracking-tight text-slate-900">
                {activeItem.name}
              </h1>
              <p className="hidden text-[11px] text-slate-500 sm:block">
                {new Date().toLocaleDateString('en-IN', {
                  weekday: 'long',
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                })}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="hidden rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-[#04913c] sm:inline-flex">
              {profile?.department?.name || 'Development Department'}
            </span>
            <Link
              href="/developer/profile"
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 text-xs font-bold text-[#04913c] hover:bg-emerald-200"
              title={fullName}
            >
              {initials}
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
