'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { RotateCw, AlertTriangle, ArrowLeft } from 'lucide-react';
import Link from 'next/link';

const CHUNK_RELOAD_KEY = 'qb-data-capture-chunk-reload';

// After a new deployment, a tab still running the old build requests JavaScript files that no
// longer exist. Re-rendering (reset) can never recover from that; only a full page reload can.
function isStaleBuildError(error) {
  const text = `${error?.name || ''} ${error?.message || ''}`;
  return /ChunkLoadError|Loading chunk [\w-]+ failed|Loading CSS chunk|Failed to fetch dynamically imported module|error loading dynamically imported module/i.test(
    text,
  );
}

export default function DataCaptureError({ error, reset, retry }) {
  const router = useRouter();
  const [retrying, startRetry] = React.useTransition();
  const staleBuild = isStaleBuildError(error);

  React.useEffect(() => {
    console.error('[DataCaptureError]', {
      name: error?.name,
      message: error?.message,
      digest: error?.digest,
      staleBuild,
    });
    // Recover automatically from a stale deployment once per tab session (guarded against loops).
    if (staleBuild && typeof window !== 'undefined') {
      try {
        const lastReload = Number(window.sessionStorage.getItem(CHUNK_RELOAD_KEY) || 0);
        if (Date.now() - lastReload > 60_000) {
          window.sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
          window.location.reload();
        }
      } catch {
        // sessionStorage unavailable: the user can still use the Reload button
      }
    }
  }, [error, staleBuild]);

  const tryAgain = () => {
    if (staleBuild || !(retry || reset)) {
      window.location.reload();
      return;
    }
    // Re-render the page segment so its effects run again and refetch Data Capture data.
    startRetry(() => {
      router.refresh();
      (retry || reset)();
    });
  };

  const detail = staleBuild
    ? 'A newer version of the Admin Panel was deployed. Reload to load the latest version.'
    : String(error?.message || '').trim();

  return (
    <div className="flex min-h-[450px] w-full flex-col items-center justify-center p-6 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 mb-4 border border-rose-100 shadow-xs">
        <AlertTriangle className="h-7 w-7" />
      </div>
      <h2 className="text-xl font-bold text-slate-900 mb-2">Data Capture Failed to Load</h2>
      <p className="max-w-md text-sm text-slate-500 mb-2">
        Data Capture is temporarily unavailable. Please try again.
      </p>
      {(detail || error?.digest) && (
        <p className="max-w-md break-words text-xs text-slate-400 mb-6">
          {detail}
          {error?.digest ? ` (Reference: ${error.digest})` : ''}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button
          onClick={tryAgain}
          disabled={retrying}
          className="bg-[#16A34A] hover:bg-[#15803D] text-white"
        >
          <RotateCw className={`mr-2 h-4 w-4 ${retrying ? 'animate-spin' : ''}`} />
          Reload to Try Again
        </Button>
        <Button variant="outline" asChild>
          <Link href="/admin/dashboard">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Dashboard
          </Link>
        </Button>
      </div>
    </div>
  );
}
