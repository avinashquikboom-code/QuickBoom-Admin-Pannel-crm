'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';

export default function SettingsCommissionRedirectPage() {
  const router = useRouter();

  React.useEffect(() => {
    router.replace('/admin/hrm/commissions?tab=configurations');
  }, [router]);

  return (
    <div className="flex min-h-[240px] items-center justify-center text-sm text-slate-500">
      Redirecting to HRM → Commission...
    </div>
  );
}
