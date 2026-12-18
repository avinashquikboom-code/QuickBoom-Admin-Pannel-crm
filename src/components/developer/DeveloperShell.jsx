'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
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
  Terminal,
  MessageSquare,
  UserCircle2,
  X,
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { clearCachedDevToken, devApiGet } from '@/lib/api/developer-client';
import { logoutDeveloper } from '@/lib/auth/developer-login';
import { cn } from '@/lib/utils';
import { Avatar } from './ui';
import { WorkSessionProvider } from './WorkSessionContext';

const DEV_NAV_ITEMS = [
  { name: 'Home', href: '/developer/dashboard', icon: Home },
  { name: 'Attendance', href: '/developer/attendance', icon: CalendarCheck2 },
  { name: 'Work Management', href: '/developer/work', icon: CheckSquare },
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
  const [unreadChatCount, setUnreadChatCount] = useState(0);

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

  useEffect(() => {
    let active = true;
    const fetchUnread = () => {
      devApiGet('/dev-app/chat/unread-count')
        .then((res) => {
          if (!active) return;
          const count = Number(res?.totalUnread ?? res?.data?.totalUnread ?? 0);
          setUnreadChatCount(Number.isFinite(count) ? count : 0);
        })
        .catch(() => {});
    };
    fetchUnread();
    const timer = setInterval(fetchUnread, 30000);
    const onFocus = () => fetchUnread();
    window.addEventListener('focus', onFocus);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [pathname]);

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
      <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
        <Link href="/developer/dashboard" onClick={onNavigate} className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
            <Terminal className="h-[18px] w-[18px]" />
          </span>
          <span className="leading-tight">
            <span className="block text-sm font-bold text-slate-900">QB Suite</span>
            <span className="block text-[11px] font-medium text-slate-500">Developer Portal</span>
          </span>
        </Link>
        {onNavigate && (
          <button
            type="button"
            onClick={onNavigate}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4">
        <div className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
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
              aria-current={active ? 'page' : undefined}
              className={cn(
                'relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium transition-colors',
                active
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
              )}
            >
              {active && <span className="absolute top-2 bottom-2 left-0 w-[3px] rounded-r bg-emerald-600" />}
              <Icon className={cn('h-[18px] w-[18px] shrink-0', active ? 'text-emerald-600' : 'text-slate-400')} />
              <span>{item.name}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-slate-200 p-3">
        <div className="flex items-center gap-2.5 rounded-lg p-2">
          <Avatar name={fullName} size="sm" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-semibold text-slate-900">{fullName}</div>
            <div className="truncate text-[11px] text-slate-500">
              {profile?.designation?.name || 'Developer'} · {profile?.employeeCode || 'DEV'}
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            aria-label="Sign out"
            className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  const isChatRoute = pathname === '/developer/chat' || pathname?.startsWith('/developer/chat/');

  return (
    <WorkSessionProvider>
    <div className="flex h-dvh w-full overflow-hidden bg-[#f6f8f7] text-slate-900">
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:flex lg:h-full lg:flex-col">
        <SidebarNav />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col shadow-xl">
            <SidebarNav onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      )}

      <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        <header className="z-30 flex h-14 shrink-0 sm:h-16 items-center justify-between gap-2 border-b border-slate-200 bg-white/90 px-3 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
              aria-label="Open Developer Navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden text-slate-400 sm:inline">Developer</span>
              <span className="hidden text-slate-300 sm:inline">/</span>
              <h1 className="truncate font-semibold text-slate-900">{activeItem.name}</h1>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <span className="hidden text-xs text-slate-500 lg:block">
              {new Date().toLocaleDateString('en-IN', {
                weekday: 'short',
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })}
            </span>
            <span className="hidden items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/15 sm:inline-flex">
              <span className="size-1.5 rounded-full bg-emerald-500" />
              {profile?.department?.name || 'Development'}
            </span>
            <Link href="/developer/profile" title={fullName}>
              <Avatar name={fullName} size="sm" />
            </Link>
          </div>
        </header>

        <main
          className={
            isChatRoute
              ? 'flex min-h-0 flex-1 flex-col overflow-hidden p-0 sm:p-4 lg:p-6'
              : 'flex-1 overflow-y-auto overflow-x-hidden p-3 pb-24 sm:p-6 sm:pb-24 lg:p-8 lg:pb-24 [overscroll-behavior-y:contain] [-webkit-overflow-scrolling:touch]'
          }
        >
          {children}
        </main>
      </div>

      {!isChatRoute && (
        <Link
          href="/developer/chat"
          title="Team Chat"
          aria-label={`Open Team Chat${unreadChatCount > 0 ? ` (${unreadChatCount} unread)` : ''}`}
          className="fixed right-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-40 flex h-13 w-13 items-center justify-center rounded-full bg-emerald-600 text-white shadow-lg shadow-emerald-900/20 ring-2 ring-white transition-all duration-200 hover:scale-105 hover:bg-emerald-700 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 sm:right-6 sm:bottom-6 sm:h-14 sm:w-14"
        >
          <MessageSquare className="h-6 w-6" />
          {unreadChatCount > 0 && (
            <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1.5 text-[11px] font-bold leading-none text-white ring-2 ring-white">
              {unreadChatCount > 99 ? '99+' : unreadChatCount}
            </span>
          )}
        </Link>
      )}
    </div>
    </WorkSessionProvider>
  );
}
