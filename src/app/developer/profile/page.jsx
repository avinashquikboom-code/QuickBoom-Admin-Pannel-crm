'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, LogOut, ShieldCheck, UserCircle2 } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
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

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#04913c]" />
        Loading profile...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-[#04913c]">
            <UserCircle2 className="h-8 w-8" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              {[profile?.firstName, profile?.lastName].filter(Boolean).join(' ') || 'Developer'}
            </h2>
            <p className="text-xs text-slate-500">{profile?.email}</p>
          </div>
        </div>

        <dl className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-medium text-slate-500">Employee Code</dt>
            <dd className="mt-0.5 text-sm font-semibold text-slate-900">
              {profile?.employeeCode || '—'}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">Department</dt>
            <dd className="mt-0.5 text-sm font-semibold text-slate-900">
              {profile?.department?.name || 'Development'}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">Designation</dt>
            <dd className="mt-0.5 text-sm font-semibold text-slate-900">
              {profile?.designation?.name || 'Developer'}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">Access Status</dt>
            <dd className="mt-0.5 inline-flex items-center gap-1 text-sm font-semibold text-[#04913c]">
              <ShieldCheck className="h-4 w-4" />
              Authorized Developer
            </dd>
          </div>
        </dl>

        <div className="mt-6 border-t border-slate-100 pt-5">
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-rose-700"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}
