'use client';

import * as React from 'react';
import { usePathname } from 'next/navigation';
import { Toaster } from '@/components/common/Toast';
import { MainLayout } from './MainLayout';

const STANDALONE_PREFIXES = ['/login', '/forgot-password', '/apply/', '/developer/', '/forms/'];

function AppShellWithRoute({ children }) {
  const pathname = usePathname();
  const standalone = STANDALONE_PREFIXES.some((prefix) => pathname?.startsWith(prefix));

  if (standalone) {
    return (
      <>
        <Toaster position="top-right" closeButton duration={4500} />
        {children}
      </>
    );
  }

  return <MainLayout>{children}</MainLayout>;
}

export function AppShell({ children }) {
  return (
    <React.Suspense fallback={<MainLayout>{children}</MainLayout>}>
      <AppShellWithRoute>{children}</AppShellWithRoute>
    </React.Suspense>
  );
}
