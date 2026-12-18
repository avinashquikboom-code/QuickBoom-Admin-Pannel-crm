'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  BadgeCheck,
  Briefcase,
  Building2,
  CalendarClock,
  Check,
  Copy,
  FolderKanban,
  Hash,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Mail,
  MessageSquare,
  ShieldCheck,
  UserCircle2,
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import {
  Avatar,
  Badge,
  Card,
  CardHeader,
  LoadingState,
  Page,
  PageHeader,
  btn,
} from '@/components/developer/ui';
import { clearCachedDevToken, devApiGet } from '@/lib/api/developer-client';
import { logoutDeveloper } from '@/lib/auth/developer-login';

export default function DeveloperProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copiedKey, setCopiedKey] = useState(null);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    devApiGet('/dev-app/me')
      .then(setProfile)
      .catch((err) => toast.error(err?.message || 'Failed to load profile'))
      .finally(() => setLoading(false));
  }, []);

  const handleCopy = async (key, text) => {
    if (!text || text === '—') return;
    try {
      await navigator.clipboard.writeText(String(text));
      setCopiedKey(key);
      toast.success('Copied to clipboard');
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      toast.error('Unable to copy');
    }
  };

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      clearCachedDevToken();
      await logoutDeveloper();
      toast.success('Signed out from Developer Portal');
      router.replace('/login?mode=developer');
    } finally {
      setSigningOut(false);
    }
  };

  if (loading) return <LoadingState label="Loading profile…" />;

  const fullName =
    [profile?.firstName, profile?.lastName].filter(Boolean).join(' ') || 'Developer';
  const designation = profile?.designation?.name || 'Developer';
  const department = profile?.department?.name || 'Development';
  const employeeCode = profile?.employeeCode || '—';
  const email = profile?.email || '—';
  const status = String(profile?.status || 'ACTIVE').toUpperCase();
  const employeeId = profile?.employeeId ? `#${profile.employeeId}` : '—';

  const accountFields = [
    {
      key: 'code',
      label: 'Employee Code',
      value: employeeCode,
      icon: Hash,
      copyable: employeeCode !== '—',
    },
    {
      key: 'email',
      label: 'Work Email',
      value: email,
      icon: Mail,
      copyable: email !== '—',
    },
    {
      key: 'department',
      label: 'Department',
      value: department,
      icon: Building2,
    },
    {
      key: 'designation',
      label: 'Designation',
      value: designation,
      icon: Briefcase,
    },
    {
      key: 'empId',
      label: 'Employee ID',
      value: employeeId,
      icon: BadgeCheck,
    },
    {
      key: 'status',
      label: 'Employment Status',
      value: status,
      icon: ShieldCheck,
      isBadge: true,
    },
  ];

  const quickLinks = [
    {
      href: '/developer/dashboard',
      label: 'Dashboard',
      subtitle: 'Overview & KPIs',
      icon: LayoutDashboard,
      tone: 'bg-emerald-50 text-emerald-600',
    },
    {
      href: '/developer/work',
      label: 'My Work',
      subtitle: 'Tasks & issues',
      icon: ListChecks,
      tone: 'bg-sky-50 text-sky-600',
    },
    {
      href: '/developer/projects',
      label: 'Projects',
      subtitle: 'Active assignments',
      icon: FolderKanban,
      tone: 'bg-violet-50 text-violet-600',
    },
    {
      href: '/developer/attendance',
      label: 'Attendance',
      subtitle: 'Punch & logs',
      icon: CalendarClock,
      tone: 'bg-amber-50 text-amber-600',
    },
    {
      href: '/developer/chat',
      label: 'Team Chat',
      subtitle: 'Messages & groups',
      icon: MessageSquare,
      tone: 'bg-teal-50 text-teal-600',
    },
  ];

  return (
    <Page className="max-w-5xl pb-6">
      <PageHeader
        eyebrow="Account"
        title="My Profile"
        subtitle="Manage your developer portal identity, workspace details, and active session."
      />

      {/* Hero Profile Banner */}
      <Card className="overflow-hidden">
        <div className="relative h-24 bg-gradient-to-r from-emerald-700 via-emerald-600 to-teal-500 sm:h-32">
          <div
            className="absolute inset-0 opacity-15"
            style={{
              backgroundImage:
                'radial-gradient(circle at 20% 25%, #ffffff 1.5px, transparent 1.5px), radial-gradient(circle at 80% 70%, #ffffff 1.5px, transparent 1.5px)',
              backgroundSize: '26px 26px',
            }}
          />
        </div>

        <div className="px-4 pb-5 sm:px-6 sm:pb-6">
          <div className="-mt-10 flex flex-col gap-3 sm:-mt-11 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-end gap-3.5 sm:gap-4">
              <div className="shrink-0 rounded-2xl bg-white p-1 shadow-md ring-1 ring-slate-200/70">
                <Avatar name={fullName} size="lg" />
              </div>
              <div className="min-w-0 pb-0.5 sm:hidden">
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
                  <ShieldCheck className="h-3 w-3" /> Authorized
                </span>
              </div>
            </div>

            <div className="hidden flex-wrap items-center gap-2 sm:flex">
              {employeeCode !== '—' ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                  <Hash className="h-3.5 w-3.5 text-slate-500" />
                  {employeeCode}
                </span>
              ) : null}
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/15">
                <ShieldCheck className="h-3.5 w-3.5" /> Authorized Developer
              </span>
            </div>
          </div>

          <div className="mt-3.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h2 className="truncate text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                {fullName}
              </h2>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 sm:text-sm">
                <span className="font-medium text-slate-700">{designation}</span>
                <span className="text-slate-300">•</span>
                <span>{department}</span>
                {email !== '—' ? (
                  <>
                    <span className="hidden text-slate-300 sm:inline">•</span>
                    <span className="w-full break-all text-slate-500 sm:w-auto sm:break-normal">
                      {email}
                    </span>
                  </>
                ) : null}
              </p>
            </div>
          </div>
        </div>
      </Card>

      {/* Main Responsive Grid */}
      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-3">
        {/* Left 2 Columns: Account Details + Quick Workspace */}
        <div className="min-w-0 space-y-4 sm:space-y-6 lg:col-span-2">
          <Card>
            <CardHeader
              icon={UserCircle2}
              title="Account & Employment Details"
              subtitle="Synced from your employee profile"
            />
            <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 sm:gap-4 sm:p-5">
              {accountFields.map((field) => {
                const Icon = field.icon;
                const isCopied = copiedKey === field.key;
                return (
                  <div
                    key={field.key}
                    className="flex min-w-0 items-start justify-between gap-2.5 rounded-xl border border-slate-100 bg-slate-50/60 p-3.5 transition hover:border-slate-200 hover:bg-slate-50"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-emerald-600 shadow-xs ring-1 ring-slate-200/70">
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                          {field.label}
                        </p>
                        {field.isBadge ? (
                          <div className="mt-1">
                            <Badge
                              tone={field.value === 'ACTIVE' ? 'emerald' : 'amber'}
                              dot
                            >
                              {field.value}
                            </Badge>
                          </div>
                        ) : (
                          <p className="mt-0.5 break-all text-sm font-semibold text-slate-900 sm:break-words">
                            {field.value}
                          </p>
                        )}
                      </div>
                    </div>

                    {field.copyable ? (
                      <button
                        type="button"
                        onClick={() => handleCopy(field.key, field.value)}
                        title={`Copy ${field.label}`}
                        className="shrink-0 rounded-lg p-1.5 text-slate-400 transition hover:bg-white hover:text-slate-700"
                      >
                        {isCopied ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </Card>

          <Card>
            <CardHeader
              icon={LayoutDashboard}
              title="Quick Workspace Links"
              subtitle="Jump directly to your daily tools"
            />
            <div className="grid grid-cols-1 gap-2.5 p-4 sm:grid-cols-2 sm:gap-3 sm:p-5 md:grid-cols-3">
              {quickLinks.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="group flex min-w-0 items-center gap-3 rounded-xl border border-slate-200/80 bg-white p-3 transition hover:border-emerald-300 hover:bg-emerald-50/30 hover:shadow-xs"
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${item.tone}`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900 group-hover:text-emerald-700">
                        {item.label}
                      </p>
                      <p className="truncate text-xs text-slate-500">{item.subtitle}</p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </Card>
        </div>

        {/* Right Column: Access & Sign Out */}
        <div className="min-w-0 space-y-4 sm:space-y-6">
          <Card>
            <CardHeader
              icon={ShieldCheck}
              title="Portal Access"
              subtitle="Role & session status"
            />
            <div className="space-y-3 p-4 sm:p-5">
              <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-emerald-900">
                    Developer Portal
                  </span>
                  <Badge tone="emerald" dot>
                    Verified
                  </Badge>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-emerald-800/80">
                  Your account is authorized for the {department} workspace, projects,
                  work sessions, and team chat.
                </p>
              </div>

              <div className="border-t border-slate-100 pt-3">
                <p className="text-sm font-semibold text-slate-900">Sign Out</p>
                <p className="mt-0.5 text-xs text-slate-500">
                  End your Developer Portal session on this device.
                </p>
                <button
                  type="button"
                  disabled={signingOut}
                  onClick={handleLogout}
                  className={`${btn.danger} mt-3 w-full py-2.5`}
                >
                  <LogOut className="h-4 w-4" />
                  {signingOut ? 'Signing Out…' : 'Sign Out'}
                </button>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </Page>
  );
}
