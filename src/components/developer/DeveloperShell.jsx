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

  const SidebarNav = ({ onNavigate }) => (
    <div className="flex h-full flex-col bg-white">
      <div className="flex min-h-[76px] items-center justify-between border-b border-slate-100 px-4">
        <Link
          href="/developer/dashboard"
          onClick={onNavigate}
          className="flex items-center gap-2.5"
        >
          <Image
            src="/app_logo.png"
            alt="QB Suite Developer"
            width={40}
            height={40}
            className="h-10 w-10 rounded-xl object-contain"
          />
          <div>
            <div className="text-sm font-bold text-[#0b1547]">QB Suite Dev</div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#04913c]">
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
        {DEV_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname?.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                'flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-semibold transition-colors',
                active
                  ? 'bg-[#04913c] text-white shadow-xs'
                  : 'text-slate-600 hover:bg-emerald-50 hover:text-[#04913c]',
              )}
            >
              <span
                className={cn(
                  'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                  active ? 'bg-white/15 text-white' : 'bg-slate-100 text-slate-500',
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
        <div className="mb-2 rounded-xl bg-slate-50 px-3 py-2.5">
          <div className="truncate text-xs font-bold text-slate-900">{fullName}</div>
          <div className="truncate text-[11px] text-slate-500">
            {profile?.designation?.name || 'Developer'} • {profile?.employeeCode || 'DEV'}
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 lg:block">
        <SidebarNav />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-68 max-w-[82vw] border-r border-slate-200 bg-white">
            <SidebarNav onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-sm font-bold text-slate-900 sm:text-base">
                {DEV_NAV_ITEMS.find((i) => pathname?.startsWith(i.href))?.name || 'Developer Portal'}
              </h1>
              <p className="hidden text-[11px] text-slate-500 sm:block">
                {profile?.department?.name || 'Development Department'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-[#04913c] sm:inline-flex">
              {profile?.employeeCode || 'DEV'}
            </span>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
