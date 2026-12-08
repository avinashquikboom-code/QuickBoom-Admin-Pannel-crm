'use client';

import * as React from 'react';
import Link from 'next/link';
import { AlertTriangle, RotateCw } from 'lucide-react';
import { Button } from '@/components/common/Button';

export default function CustomersError({ error, reset }) {
  return (
    <div className="mx-auto max-w-xl py-16 px-4 text-center space-y-4">
      <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
        <AlertTriangle className="size-6" />
      </div>
      <h2 className="text-lg font-bold text-slate-900">Unable to load CRM Customers</h2>
      <p className="text-sm text-slate-600">
        {error?.message || 'An unexpected error occurred while loading customers.'}
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button onClick={() => reset?.()} className="gap-1.5">
          <RotateCw className="size-4" />
          Retry
        </Button>
        <Link
          href="/admin/dashboard"
          className="inline-flex h-10 items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Back to Dashboard
        </Link>
      </div>
    </div>
  );
}
