'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, LogOut, ShieldCheck, UserCircle2 } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { Avatar, Card, CardHeader, LoadingState, Page, PageHeader, btn } from '@/components/developer/ui';
import { clearCachedDevToken, devApiGet } from '@/lib/api/developer-client';
import { logoutDeveloper } from '@/lib/auth/developer-login';

export default function DeveloperProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    devApiGet('/dev-app/me')
      .then(setProfile)
      .catch((err) => toast.error(err?.message || 'Failed to load profile'))
      .finally(() => setLoading(false));
  }, []);

  const handleLogout = async () => {
    clearCachedDevToken();
    await logoutDeveloper();
    toast.success('Signed out from Developer Portal');
    router.replace('/login?mode=developer');
  };

  if (loading) return <LoadingState label="Loading profile…" />;

  const fullName = [profile?.firstName, profile?.lastName].filter(Boolean).join(' ') || 'Developer';
  const fields = [
    { label: 'Employee Code', value: profile?.employeeCode || '—' },
    { label: 'Email', value: profile?.email || '—' },
    { label: 'Department', value: profile?.department?.name || 'Development' },
    { label: 'Designation', value: profile?.designation?.name || 'Developer' },
  ];

  return (
    <Page className="max-w-3xl">
      <PageHeader eyebrow="Profile" title="My Profile" subtitle="Your account details in the developer portal." />

      <Card className="overflow-hidden">
        <div className="h-24 bg-gradient-to-r from-emerald-600 to-emerald-400" />
        <div className="px-6 pb-6">
          <div className="-mt-9 flex flex-wrap items-end justify-between gap-3">
            <div className="rounded-2xl ring-4 ring-white">
              <Avatar name={fullName} size="lg" />
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/15">
              <ShieldCheck className="h-3.5 w-3.5" /> Authorized Developer
            </span>
          </div>
          <h2 className="mt-3 text-xl font-bold text-slate-900">{fullName}</h2>
          <p className="text-sm text-slate-500">{profile?.designation?.name || 'Developer'}</p>
        </div>
      </Card>

      <Card>
        <CardHeader icon={UserCircle2} title="Account Details" />
        <dl className="grid grid-cols-1 gap-x-6 gap-y-5 p-5 sm:grid-cols-2">
          {fields.map((f) => (
            <div key={f.label}>
              <dt className="text-xs font-medium text-slate-500">{f.label}</dt>
              <dd className="mt-1 break-words text-sm font-semibold text-slate-900">{f.value}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <p className="text-sm font-semibold text-slate-900">Sign out</p>
          <p className="text-xs text-slate-500">End your session on this device.</p>
        </div>
        <button type="button" onClick={handleLogout} className={btn.danger}>
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </Card>
    </Page>
  );
}
