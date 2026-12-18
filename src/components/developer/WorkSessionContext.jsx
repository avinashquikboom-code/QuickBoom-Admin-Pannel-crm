'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from '@/hooks/use-toast';
import { devApiGet, devApiPost, extractList } from '@/lib/api/developer-client';

const WorkSessionContext = createContext(null);

export function formatHms(totalSeconds = 0) {
  const s = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, '0')).join(':');
}

export function computeLiveWorkSeconds(session, serverNowMs) {
  if (!session) return 0;
  const status = String(session.status || '').toUpperCase();
  const baseWork = Number(session.accumulatedWorkSeconds || 0);
  if (status === 'IN_PROGRESS' || status === 'ACTIVE' || status === 'WORKING') {
    const anchorStr = session.lastResumedAt || session.startTime || session.startedAt;
    if (anchorStr) {
      const anchorMs = new Date(anchorStr).getTime();
      if (Number.isFinite(anchorMs)) {
        return baseWork + Math.max(0, Math.floor((serverNowMs - anchorMs) / 1000));
      }
    }
    return Number(session.liveWorkSeconds ?? baseWork);
  }
  return Number(session.liveWorkSeconds ?? baseWork);
}

export function computeLivePauseSeconds(session, serverNowMs) {
  if (!session) return 0;
  const status = String(session.status || '').toUpperCase();
  const basePause = Number(session.accumulatedPauseSeconds || 0);
  if (status === 'PAUSED' && session.currentPauseStartedAt) {
    const pMs = new Date(session.currentPauseStartedAt).getTime();
    if (Number.isFinite(pMs)) {
      return basePause + Math.max(0, Math.floor((serverNowMs - pMs) / 1000));
    }
  }
  return Number(session.livePauseSeconds ?? basePause);
}

export function WorkSessionProvider({ children }) {
  const [session, setSession] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const clockOffsetRef = useRef(0);

  const syncFromPayload = useCallback((payload) => {
    const s = payload?.session !== undefined ? payload.session : payload;
    const srv = payload?.serverTime || s?.serverTime;
    if (srv) {
      const srvMs = new Date(srv).getTime();
      if (Number.isFinite(srvMs)) {
        clockOffsetRef.current = srvMs - Date.now();
      }
    }
    setSession(s || null);
    setNowMs(Date.now());
  }, []);

  const refresh = useCallback(async () => {
    try {
      const [curRes, histRes] = await Promise.all([
        devApiGet('/dev-app/work-sessions/current').catch(() => null),
        devApiGet('/dev-app/work-sessions/history').catch(() => ({ data: [] })),
      ]);
      if (curRes) syncFromPayload(curRes);
      setHistory(extractList(histRes, ['data', 'items', 'sessions']));
    } finally {
      setLoading(false);
    }
  }, [syncFromPayload]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const status = String(session?.status || 'NONE').toUpperCase();
  const isRunning = status === 'IN_PROGRESS' || status === 'ACTIVE' || status === 'WORKING';
  const isPaused = status === 'PAUSED';

  useEffect(() => {
    if (!isRunning && !isPaused) return undefined;
    const id = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        setNowMs(Date.now());
        refresh();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [isRunning, isPaused, refresh]);

  const performAction = useCallback(
    async (action, body = {}) => {
      if (busy) return null;
      setBusy(true);
      try {
        const res = await devApiPost(`/dev-app/work-sessions/${action}`, body);
        syncFromPayload(res);
        const histRes = await devApiGet('/dev-app/work-sessions/history').catch(() => null);
        if (histRes) setHistory(extractList(histRes, ['data', 'items', 'sessions']));
        const label =
          action === 'start'
            ? 'Work session started'
            : action === 'pause'
              ? 'Work session paused'
              : action === 'resume'
                ? 'Work session resumed'
                : 'Work session completed';
        toast.success(label);
        return res;
      } catch (err) {
        toast.error(err?.message || `Could not ${action} work session`);
        throw err;
      } finally {
        setBusy(false);
      }
    },
    [busy, syncFromPayload],
  );

  const serverNowMs = nowMs + clockOffsetRef.current;
  const liveWorkSeconds = computeLiveWorkSeconds(session, serverNowMs);
  const livePauseSeconds = computeLivePauseSeconds(session, serverNowMs);

  const value = useMemo(
    () => ({
      session,
      history,
      status,
      isRunning,
      isPaused,
      loading,
      busy,
      liveWorkSeconds,
      livePauseSeconds,
      formattedWorkTime: formatHms(liveWorkSeconds),
      formattedPauseTime: formatHms(livePauseSeconds),
      refresh,
      performAction,
    }),
    [session, history, status, isRunning, isPaused, loading, busy, liveWorkSeconds, livePauseSeconds, refresh, performAction],
  );

  return <WorkSessionContext.Provider value={value}>{children}</WorkSessionContext.Provider>;
}

export function useWorkSession() {
  const ctx = useContext(WorkSessionContext);
  if (!ctx) {
    throw new Error('useWorkSession must be used inside WorkSessionProvider');
  }
  return ctx;
}
