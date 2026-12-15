'use client';

import * as React from 'react';
import Link from 'next/link';
import { AlertTriangle, RotateCw } from 'lucide-react';
import { Button } from '@/components/common/Button';

/**
 * Full-screen POS initialization loader styled with the active QB Suite
 * primary theme CSS variables (--primary, --primary-light, --primary-border, etc.).
 */
export function PosFullScreenLoader({
  progress = 0,
  stepLabel = 'Initializing POS...',
  isReady = false,
  error = '',
  onRetry,
  onFadeComplete,
}) {
  const isIndeterminate = progress === null || progress === undefined || Number.isNaN(Number(progress));
  const targetProgress = isIndeterminate
    ? 0
    : Math.max(0, Math.min(100, Math.round(Number(progress))));

  const [displayProgress, setDisplayProgress] = React.useState(targetProgress);
  const displayProgressRef = React.useRef(targetProgress);

  // Smoothly animate the numeric percentage counter whenever targetProgress changes
  React.useEffect(() => {
    if (isIndeterminate) return undefined;
    const startValue = displayProgressRef.current;
    const delta = targetProgress - startValue;
    if (delta === 0) return undefined;

    const duration = 260;
    let startTime = null;
    let rafId = null;

    const tick = (timestamp) => {
      if (startTime === null) startTime = timestamp;
      const elapsed = timestamp - startTime;
      const t = Math.min(1, elapsed / duration);
      // Ease-out cubic
      const eased = 1 - Math.pow(1 - t, 3);
      const next = Math.round(startValue + delta * eased);
      displayProgressRef.current = next;
      setDisplayProgress(next);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [targetProgress, isIndeterminate]);

  // Prevent background scrolling while the full-screen loader is active
  React.useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  // Trigger unmount callback after fade-out completes
  React.useEffect(() => {
    if (!isReady || !onFadeComplete) return undefined;
    const timer = setTimeout(() => {
      onFadeComplete();
    }, 320);
    return () => clearTimeout(timer);
  }, [isReady, onFadeComplete]);

  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = isIndeterminate
    ? circumference * 0.72
    : circumference - (displayProgress / 100) * circumference;

  const containerStyle = {
    background:
      'linear-gradient(135deg, var(--background) 0%, var(--primary-muted) 50%, var(--primary-light) 100%)',
  };

  if (error) {
    return (
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label="POS Initialization Failed"
        style={containerStyle}
        className="fixed inset-0 z-50 flex h-dvh w-screen flex-col items-center justify-center px-4 select-none"
      >
        <div className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-lg">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h2 className="mt-3 text-base font-bold text-slate-900">
            POS Initialization Failed
          </h2>
          <p className="mt-1.5 text-xs text-slate-600">{error}</p>
          <div className="mt-5 flex items-center justify-center gap-2.5">
            <Link
              href="/admin/dashboard"
              className="inline-flex h-9 items-center rounded-xl border border-slate-200 px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Back to Admin
            </Link>
            <Button
              type="button"
              onClick={onRetry}
              className="h-9 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary-hover"
            >
              <RotateCw className="mr-1.5 h-3.5 w-3.5" />
              Retry
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy={!isReady}
      aria-label={`Loading POS ${isIndeterminate ? '' : `${displayProgress}%`}`}
      style={containerStyle}
      className={`fixed inset-0 z-50 flex h-dvh w-screen flex-col items-center justify-center px-4 select-none transition-opacity duration-300 ease-out ${
        isReady ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <style>{`
        @keyframes posRingOrbit {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        @keyframes posRingPulse {
          0%, 100% { transform: scale(0.96); opacity: 0.32; }
          50% { transform: scale(1.06); opacity: 0.58; }
        }
        @keyframes posDotFade {
          0%, 80%, 100% { opacity: 0.25; transform: translateY(0); }
          40% { opacity: 1; transform: translateY(-1.5px); }
        }
      `}</style>

      <div className="relative flex items-center justify-center">
        {/* Gentle pulsing primary glow */}
        <div
          aria-hidden="true"
          style={{
            backgroundColor: 'var(--primary)',
            animation: 'posRingPulse 2.4s ease-in-out infinite',
          }}
          className="pointer-events-none absolute h-32 w-32 rounded-full blur-2xl"
        />

        {/* Continuous subtle rotating outer accent ring while initializing */}
        <svg
          aria-hidden="true"
          style={{
            animation: isReady ? 'none' : 'posRingOrbit 3.2s linear infinite',
          }}
          className="pointer-events-none absolute h-40 w-40"
          viewBox="0 0 160 160"
        >
          <circle
            cx="80"
            cy="80"
            r="72"
            stroke="var(--primary)"
            strokeOpacity="0.22"
            strokeWidth="2"
            strokeDasharray="32 18 10 18"
            strokeLinecap="round"
            fill="transparent"
          />
        </svg>

        {/* Main circular progress indicator */}
        <svg
          className={`relative h-36 w-36 -rotate-90 transform ${
            isIndeterminate ? 'animate-spin' : ''
          }`}
          viewBox="0 0 128 128"
        >
          <circle
            cx="64"
            cy="64"
            r={radius}
            stroke="var(--primary-border)"
            strokeWidth="8"
            fill="var(--card)"
            fillOpacity="0.55"
          />
          <circle
            cx="64"
            cy="64"
            r={radius}
            stroke="var(--primary)"
            strokeWidth="8"
            strokeLinecap="round"
            fill="transparent"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            style={{
              transition: isIndeterminate
                ? 'none'
                : 'stroke-dashoffset 320ms cubic-bezier(0.22, 1, 0.36, 1)',
              filter: 'drop-shadow(0 0 6px color-mix(in srgb, var(--primary) 35%, transparent))',
            }}
          />
        </svg>

        {!isIndeterminate && (
          <span className="absolute text-2xl font-extrabold tabular-nums tracking-tight text-primary">
            {displayProgress}%
          </span>
        )}
      </div>

      <p className="mt-4 flex items-baseline text-base font-bold tracking-tight text-primary">
        <span>Loading</span>
        <span aria-hidden="true" className="ml-0.5 inline-flex">
          <span style={{ animation: 'posDotFade 1.4s infinite 0s' }}>.</span>
          <span style={{ animation: 'posDotFade 1.4s infinite 0.2s' }}>.</span>
          <span style={{ animation: 'posDotFade 1.4s infinite 0.4s' }}>.</span>
        </span>
      </p>

      {stepLabel ? (
        <p className="mt-1 text-center text-xs font-medium text-primary/75">
          {stepLabel}
        </p>
      ) : null}
    </div>
  );
}
