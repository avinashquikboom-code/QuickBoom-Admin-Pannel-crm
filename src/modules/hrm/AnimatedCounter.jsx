'use client';

import * as React from 'react';
import { formatCurrency } from '@/lib/currency';

export function AnimatedCounter({ value = 0, currency = false, suffix = '', decimals = 0, duration = 650 }) {
  const target = Number(value) || 0;
  const [display, setDisplay] = React.useState(target);
  const prevRef = React.useRef(target);

  React.useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reduced || duration <= 0) {
      prevRef.current = target;
      setDisplay(target);
      return;
    }

    const startVal = prevRef.current;
    const diff = target - startVal;
    if (Math.abs(diff) < 0.001) {
      setDisplay(target);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = startVal + diff * eased;
      setDisplay(current);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        prevRef.current = target;
        setDisplay(target);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      prevRef.current = target;
    };
  }, [target, duration]);

  if (currency) {
    return <>{formatCurrency(Math.round(display * 100) / 100)}</>;
  }
  const formatted =
    decimals > 0 ? display.toFixed(decimals) : Math.round(display).toLocaleString('en-IN');
  return (
    <>
      {formatted}
      {suffix}
    </>
  );
}
