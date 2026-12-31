import axios, { AxiosRequestConfig } from 'axios';
import { readSession } from '../src/lib/auth/admin-session';

declare module 'axios' {
  interface AxiosRequestConfig {
    /** Opt in to the current QB Suite login without changing legacy callers. */
    qbAdminSession?: boolean;
    /** The calling screen shows this request's error itself. */
    skipErrorToast?: boolean;
  }
}
import { toast } from 'react-hot-toast';
import { useAuthStore } from './store';
import { useEmployeeAuthStore } from './employee-store';
import { getErrorMessage } from './utils';
import { classifyApiError } from './api-error';

const apiBaseURL =
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'https://api.qbapp.online/api/v1';

const isEmployeePortalRoute = () =>
  typeof window !== 'undefined' &&
  (window.location.pathname === '/employee' ||
    window.location.pathname.startsWith('/employee/'));

const api = axios.create({
  baseURL: apiBaseURL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
    'x-client-type': 'admin',
  },
});

/**
 * Helper to safely extract token, refreshToken, user, and customerId from Zustand memory
 * with robust fallback to persisted localStorage to guarantee consistency during Next.js hydration or tab switching.
 */
const isValidTokenString = (val: any): val is string =>
  typeof val === 'string' &&
  val.trim().length > 0 &&
  val !== 'null' &&
  val !== 'undefined' &&
  val !== '[object Object]';

/**
 * Robust base64url JWT payload decoder that handles URL-safe characters (- and _)
 * and missing padding without throwing InvalidCharacterError in browser environments.
 */
export function safeDecodeJwtPayload(token: string): any {
  if (!token || typeof token !== 'string') return null;
  try {
    const parts = token.trim().replace(/^["']|["']$/g, '').split('.');
    if (parts.length !== 3) return null;
    let base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    while (base64.length % 4 !== 0) {
      base64 += '=';
    }
    const jsonStr =
      typeof window !== 'undefined'
        ? decodeURIComponent(
            Array.prototype.map
              .call(atob(base64), (c: string) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
              .join('')
          )
        : Buffer.from(base64, 'base64').toString('utf8');
    return JSON.parse(jsonStr);
  } catch {
    return null;
  }
}

/**
 * Returns prioritized candidates for token refresh endpoints to prevent 404s
 * regardless of whether baseURL has a trailing /api/v1 suffix.
 */
export function getAuthRefreshCandidates(rawBase: string): string[] {
  const clean = (rawBase || '').replace(/\/+$/, '');
  const hasApiV1 = clean.endsWith('/api/v1');
  const baseWithApi = hasApiV1 ? clean : `${clean}/api/v1`;
  const baseWithoutApi = clean.replace(/\/api\/v1$/, '');

  return Array.from(
    new Set([
      `${baseWithApi}/auth/refresh`,
      `${baseWithApi}/admin/auth/refresh`,
      `${baseWithoutApi}/auth/refresh`,
      `${baseWithoutApi}/admin/auth/refresh`,
    ])
  );
}

export function getPersistedAuthSession() {
  if (typeof window === 'undefined') {
    return { token: null, refreshToken: null, user: null, customerId: null };
  }
  
  const isEmployeeRoute = isEmployeePortalRoute();
  const store = isEmployeeRoute ? useEmployeeAuthStore : useAuthStore;
  let activeStore = store.getState();
  const storageKey = isEmployeeRoute ? 'qb-employee-auth-storage' : 'quikboom-next-auth-storage';

  // localStorage is shared across tabs; hydrated Zustand memory is not.
  // Reconcile the complete persisted session before choosing either credential.
  let session: any = activeStore;
  try {
    const raw = localStorage.getItem(storageKey);
    const persisted = raw ? JSON.parse(raw)?.state : null;
    if (persisted && Object.prototype.hasOwnProperty.call(persisted, 'token')) {
      const persistedLoggedOut = persisted.token === null && persisted.user === null;
      const userSwitched = Boolean(
        persisted.user?.id &&
        activeStore.user?.id &&
        String(persisted.user.id) !== String(activeStore.user.id)
      );

      const activeExp = safeDecodeJwtPayload(activeStore.token || '')?.exp ?? 0;
      const persistedExp = safeDecodeJwtPayload(persisted.token || '')?.exp ?? 0;

      const preferPersisted =
        persistedLoggedOut ||
        userSwitched ||
        !activeStore._hasHydrated ||
        (!activeStore.token && Boolean(persisted.token)) ||
        persistedExp > activeExp ||
        // Access JWTs issued in the same second can be identical while the
        // refresh token rotates. Storage holds the pair shared with other tabs.
        (persistedExp === activeExp &&
          isValidTokenString(persisted.refreshToken) &&
          persisted.refreshToken !== activeStore.refreshToken &&
          String(persisted.user?.id) === String(activeStore.user?.id));

      if (preferPersisted) {
        session = persisted;
        if (activeStore._hasHydrated && (
          activeStore.token !== persisted.token ||
          activeStore.refreshToken !== persisted.refreshToken ||
          activeStore.user?.id !== persisted.user?.id
        )) {
          store.setState({
            token: persisted.token ?? null,
            refreshToken: persisted.refreshToken ?? null,
            user: persisted.user ?? null,
            isAuthenticated: Boolean(persisted.token && persisted.user),
            ...(!isEmployeeRoute ? { customerId: persisted.customerId ?? persisted.user?.customerId ?? null } : {}),
          });
          activeStore = store.getState();
        }
      } else {
        session = activeStore;
        if (activeStore._hasHydrated && activeStore.token && persisted.token !== activeStore.token) {
          try {
            const currentRaw = localStorage.getItem(storageKey);
            const parsed = currentRaw ? JSON.parse(currentRaw) : {};
            parsed.state = {
              ...(parsed.state || {}),
              token: activeStore.token,
              refreshToken: activeStore.refreshToken,
              user: activeStore.user,
              isAuthenticated: activeStore.isAuthenticated,
              ...(!isEmployeeRoute ? { customerId: (activeStore as any).customerId ?? null } : {}),
            };
            localStorage.setItem(storageKey, JSON.stringify(parsed));
          } catch {}
        }
      }
    }
  } catch {}

  // Legacy admin keys are a fallback only before the Zustand store has hydrated.
  if (!isEmployeeRoute && !activeStore._hasHydrated && !session.token) {
    try {
      session = {
        token:
          localStorage.getItem('qb_admin_token') ||
          sessionStorage.getItem('qb_admin_token') ||
          localStorage.getItem('accessToken') ||
          localStorage.getItem('token'),
        refreshToken:
          localStorage.getItem('qb_admin_refresh_token') ||
          sessionStorage.getItem('qb_admin_refresh_token') ||
          localStorage.getItem('refreshToken'),
        user: JSON.parse(
          localStorage.getItem('qb_admin_user') ||
          sessionStorage.getItem('qb_admin_user') ||
          localStorage.getItem('user') ||
          'null'
        ),
      };
    } catch {}
  }

  let token = isValidTokenString(session.token) ? session.token.trim() : null;
  let refreshToken = isValidTokenString(session.refreshToken) ? session.refreshToken.trim() : null;
  let user = session.user || null;
  let customerId = session.customerId || user?.customerId || null;

  // Isolated POS Terminal session fallback (never leaks into non-POS admin routes)
  if (!isEmployeeRoute && !token && typeof window !== 'undefined' && window.location.pathname.startsWith('/admin/pos')) {
    try {
      const posTok = window.sessionStorage.getItem('qb_pos_access_token');
      const posCtxRaw = window.sessionStorage.getItem('qb_pos_context');
      const posCtx = posCtxRaw ? JSON.parse(posCtxRaw) : null;
      if (isValidTokenString(posTok)) {
        token = posTok!.trim();
        customerId = posCtx?.customerId || customerId;
        user = user || (posCtx ? { id: posCtx.employeeId, name: posCtx.employeeName, customerId: posCtx.customerId, posScope: 'POS_ONLY', posContext: posCtx } : null);
      }
    } catch {}
  }

  return { token, refreshToken, user, customerId };
}

const SENSITIVE_KEYS = [
  'password',
  'passwordhash',
  'token',
  'accesstoken',
  'refreshtoken',
  'otp',
  'secret',
  'authorization',
  'apikey',
  'paymentsecret',
  // IAP settings: appStore.privateKeyPem.
  'privatekey',
];

function redactData(obj: any): any {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(redactData);

  const copy: any = {};
  for (const [key, value] of Object.entries(obj)) {
    const lowerKey = key.toLowerCase();
    if (SENSITIVE_KEYS.some((s) => lowerKey.includes(s))) {
      copy[key] = '***REDACTED***';
    } else if (typeof value === 'object') {
      copy[key] = redactData(value);
    } else {
      copy[key] = value;
    }
  }
  return copy;
}

// Single-flight refresh promise: prevents duplicate concurrent /auth/refresh network calls
let refreshPromise: Promise<string> | null = null;
let refreshSessionKey: string | null = null;
// After a network/5xx refresh failure, fail fast for a short window instead of
// re-calling /auth/refresh on every queued request while the API is unreachable.
const REFRESH_FAILURE_COOLDOWN_MS = 5000;
let refreshCooldownUntil = 0;
let refreshCooldownError: any = null;

function currentSessionKey(): string {
  const { token, refreshToken, user } = getPersistedAuthSession();
  // Internal comparison only; this key must never be logged.
  return JSON.stringify([isEmployeePortalRoute(), user?.id, token, refreshToken]);
}

function emitApiAuthEvent(event: string, meta: Record<string, any> = {}) {
  if (typeof window === 'undefined') return;
  try {
    const entry = {
      event,
      timestamp: new Date().toISOString(),
      appVersion: process.env.NEXT_PUBLIC_APP_VERSION || '1.0.0',
      environment: process.env.NODE_ENV || 'development',
      ...redactData(meta),
    };
    try {
      const raw = window.sessionStorage?.getItem('qb_auth_debug_logs');
      const list = raw ? JSON.parse(raw) : [];
      const next = Array.isArray(list) ? [...list, entry].slice(-100) : [entry];
      window.sessionStorage?.setItem('qb_auth_debug_logs', JSON.stringify(next));
    } catch {}
    if (typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
      window.dispatchEvent(new CustomEvent('qb-auth-log', { detail: entry }));
    }
  } catch {}
}

function broadcastTokenSync(userId: any) {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return;
  try {
    const ch = new BroadcastChannel('qb_admin_auth_channel');
    ch.postMessage({ type: 'TOKEN_REFRESHED', userId: userId ?? null, timestamp: Date.now() });
    ch.close();
  } catch {}
}

async function clearAdminBrowserSession() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem('qb_admin_token');
    localStorage.removeItem('qb_admin_user');
    localStorage.removeItem('qb_admin_refresh_token');
    localStorage.removeItem('qb_admin_remember');
    sessionStorage.removeItem('qb_admin_token');
    sessionStorage.removeItem('qb_admin_user');
    sessionStorage.removeItem('qb_admin_refresh_token');
    localStorage.removeItem('accessToken');
    localStorage.removeItem('token');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
    localStorage.removeItem('quikboom-next-auth-storage');
  } catch {
    // Storage can be unavailable in private-mode or test fixtures.
  }
  if (typeof window.fetch === 'function') {
    await window.fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' }).catch(() => {});
  }
}

/**
 * Executes a single-flight token refresh. Concurrent callers share the exact same promise.
 */
export async function performTokenRefresh(): Promise<string> {
  // Coordinate rotating refresh tokens across tabs when Web Locks is available.
  const locks = typeof window !== 'undefined' ? window.navigator?.locks : undefined;
  if (!locks) return refreshCurrentSession();
  const before = getPersistedAuthSession();
  const employeePortal = isEmployeePortalRoute();
  return locks.request(`quickboom-refresh-${employeePortal ? 'employee' : 'admin'}`, async () => {
    const current = getPersistedAuthSession();
    if (employeePortal !== isEmployeePortalRoute() || before.user?.id !== current.user?.id) {
      throw new Error('Authentication session changed during refresh');
    }
    if (current.token && (
      current.token !== before.token || current.refreshToken !== before.refreshToken
    )) return current.token;
    return refreshCurrentSession();
  });
}

async function refreshCurrentSession(): Promise<string> {
  const sessionKey = currentSessionKey();
  if (refreshPromise && refreshSessionKey === sessionKey) {
    return refreshPromise;
  }

  if (refreshCooldownError && Date.now() < refreshCooldownUntil) {
    throw refreshCooldownError;
  }

  refreshSessionKey = sessionKey;
  const pendingRefresh = (async () => {
    try {
      const isEmployeeRoute = isEmployeePortalRoute();
      const authStore = isEmployeeRoute ? useEmployeeAuthStore.getState() : useAuthStore.getState();
      const { refreshToken } = getPersistedAuthSession();

      emitApiAuthEvent('AUTH_REFRESH_STARTED', {
        userId: authStore?.user?.id,
        portal: isEmployeeRoute ? 'employee' : 'admin',
      });

      if (!refreshToken) {
        if (!isEmployeeRoute && typeof window !== 'undefined' && window.location.pathname.startsWith('/admin/pos')) {
          const posRes = await fetch('/api/auth/pos/refresh', { method: 'POST', cache: 'no-store' });
          const posData = await posRes.json().catch(() => ({}));
          if (posRes.ok && posData?.token) {
            try {
              window.sessionStorage.setItem('qb_pos_access_token', posData.token);
            } catch {}
            return posData.token;
          }
        }
        // Keep the session intact until the failure handler verifies ownership
        // and clears both browser credentials and the server session cookie.
        throw new Error('No refresh token available');
      }

      const candidates = getAuthRefreshCandidates(api.defaults.baseURL || apiBaseURL);
      let refreshRes: any = null;
      let lastErr: any = null;

      for (const endpoint of candidates) {
        try {
          refreshRes = await axios.post(
            endpoint,
            { refreshToken },
            {
              headers: {
                'Content-Type': 'application/json',
                'x-client-type': 'admin',
              },
            }
          );
          if (refreshRes?.data) {
            lastErr = null;
            break;
          }
        } catch (err: any) {
          lastErr = err;
          // If 404, try next candidate route
          if (err?.response?.status === 404) {
            continue;
          }
          // For 401 or other fatal auth errors, abort candidates immediately
          throw err;
        }
      }

      if (lastErr && !refreshRes?.data) {
        throw lastErr;
      }

      const resData = refreshRes?.data;
      const payload = resData?.data?.tokens || resData?.data || resData?.tokens || resData;
      const newAccessToken = (payload?.accessToken || payload?.token || '').replace(/^["']|["']$/g, '').trim();
      const newRefreshToken = (payload?.refreshToken || refreshToken).replace(/^["']|["']$/g, '').trim();

      if (!newAccessToken) {
        throw new Error('Refresh endpoint did not return an access token');
      }

      if (currentSessionKey() !== sessionKey) {
        throw new Error('Authentication session changed during refresh');
      }

      // 1. Update in-memory auth store and localStorage
      authStore.updateTokens(newAccessToken, newRefreshToken);
      try {
        if (!isEmployeeRoute) {
          localStorage.setItem('qb_admin_token', newAccessToken);
          sessionStorage.setItem('qb_admin_token', newAccessToken);
          if (newRefreshToken) {
            localStorage.setItem('qb_admin_refresh_token', newRefreshToken);
            sessionStorage.setItem('qb_admin_refresh_token', newRefreshToken);
            localStorage.setItem('refreshToken', newRefreshToken);
          }
        }
        const storageKey = isEmployeeRoute ? 'qb-employee-auth-storage' : 'quikboom-next-auth-storage';
        const raw = localStorage.getItem(storageKey);
        const parsed = raw ? JSON.parse(raw) : null;
        if (parsed && typeof parsed === 'object') {
          parsed.state = {
            ...(parsed.state || {}),
            token: newAccessToken,
            refreshToken: newRefreshToken,
            isAuthenticated: true,
          };
          localStorage.setItem(storageKey, JSON.stringify(parsed));
        }
      } catch {}

      if (!isEmployeeRoute && typeof window !== 'undefined' && typeof window.fetch === 'function') {
        window
          .fetch('/api/auth/session', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token: newAccessToken, refreshToken: newRefreshToken }),
          })
          .catch(() => {});
      }

      emitApiAuthEvent('AUTH_REFRESH_SUCCESS', {
        userId: authStore?.user?.id,
        portal: isEmployeeRoute ? 'employee' : 'admin',
      });
      broadcastTokenSync(authStore?.user?.id);

      refreshCooldownUntil = 0;
      refreshCooldownError = null;
      return newAccessToken;
    } catch (refreshErr: any) {
      const status = refreshErr?.response?.status;
      const isAuthFailure =
        status === 401 ||
        refreshErr?.message === 'No refresh token available' ||
        refreshErr?.message === 'Refresh endpoint did not return an access token';

      if (isAuthFailure) {
        emitApiAuthEvent('AUTH_REFRESH_FAILED', {
          httpStatus: status || 401,
          errorCode: refreshErr?.response?.data?.code || 'REFRESH_FAILED',
          reason: refreshErr?.message,
        });
      } else {
        const classifiedRefreshErr = classifyApiError(refreshErr);
        if (!status || status >= 500) {
          refreshCooldownUntil = Date.now() + REFRESH_FAILURE_COOLDOWN_MS;
          refreshCooldownError = refreshErr;
        }
        emitApiAuthEvent('AUTH_NETWORK_ERROR', {
          httpStatus: status || 0,
          endpoint: '/auth/refresh',
          baseUrl: apiBaseURL,
          category: classifiedRefreshErr.category,
          requestId: refreshErr?.response?.headers?.['x-request-id'],
          cooldownMs: !status || status >= 500 ? REFRESH_FAILURE_COOLDOWN_MS : 0,
          reason: classifiedRefreshErr.backendException || classifiedRefreshErr.message,
        });
        if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
          window.dispatchEvent(
            new CustomEvent('qb-api-connection-error', {
              detail: {
                status: classifiedRefreshErr.status,
                category: classifiedRefreshErr.category,
                message: classifiedRefreshErr.message,
                endpoint: '/auth/refresh',
                retryable: true,
              },
            }),
          );
        }
      }

      if (isAuthFailure && currentSessionKey() === sessionKey) {
        const isEmployeeRoute = isEmployeePortalRoute();
        const authStore = isEmployeeRoute ? useEmployeeAuthStore.getState() : useAuthStore.getState();
        const loginRoute = isEmployeeRoute ? '/employee/login' : '/login';

        emitApiAuthEvent('AUTH_SESSION_EXPIRED', {
          userId: authStore?.user?.id,
          httpStatus: status || 401,
          logoutReason: refreshErr?.message || 'REFRESH_REJECTED',
        });
        if (!isEmployeeRoute) await clearAdminBrowserSession();
        if (currentSessionKey() !== sessionKey) throw refreshErr;
        authStore.logout();
        if (typeof window !== 'undefined' && window.location.pathname !== loginRoute) {
          toast.error('Your session has expired. Please sign in again.', { id: 'session-expired' });
          window.location.href = loginRoute;
        }
      }
      throw refreshErr;
    } finally {
      if (refreshSessionKey === sessionKey) {
        refreshPromise = null;
        refreshSessionKey = null;
      }
    }
  })();

  refreshPromise = pendingRefresh;
  return pendingRefresh;
}

// Request interceptor: attach bearer token and customer headers + logging
api.interceptors.request.use(
  async (config) => {
    (config as any).__startTime = Date.now();

    // If payload is FormData, strip explicit application/json header so browser sets multipart boundary
    if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
      if (typeof config.headers?.delete === 'function') {
        config.headers.delete('Content-Type');
        config.headers.delete('content-type');
      } else if (config.headers) {
        delete config.headers['Content-Type'];
        delete config.headers['content-type'];
      }
    }

    // Bodyless DELETE/GET must not force application/json. That header triggers
    // an extra CORS preflight and some proxies drop Authorization on DELETE.
    const method = (config.method || 'get').toUpperCase();
    const hasBody =
      config.data !== undefined &&
      config.data !== null &&
      config.data !== '' &&
      !(typeof FormData !== 'undefined' && config.data instanceof FormData);
    if ((method === 'DELETE' || method === 'GET' || method === 'HEAD') && !hasBody) {
      if (typeof config.headers?.delete === 'function') {
        config.headers.delete('Content-Type');
        config.headers.delete('content-type');
      } else if (config.headers) {
        delete config.headers['Content-Type'];
        delete config.headers['content-type'];
      }
    } else if (hasBody) {
      if (typeof config.headers?.set === 'function') {
        config.headers.set('Content-Type', 'application/json');
      } else if (config.headers) {
        config.headers['Content-Type'] = 'application/json';
      }
    }

    if (config.qbAdminSession) {
      const session = readSession();
      if (!session?.token) throw new Error('Your session has expired. Please sign in again.');
      config.headers.delete('Authorization');
      config.headers.delete('x-customer-id');
      config.headers.delete('x-tenant-id');
      config.headers.set('Authorization', `Bearer ${session.token}`);
      const customerId = session.user?.customerId;
      if (customerId) {
        config.headers.set('x-customer-id', String(customerId));
        config.headers.set('x-tenant-id', String(customerId));
      }
      return config;
    }

    if (typeof window !== 'undefined') {
      let { token, refreshToken, customerId, user } = getPersistedAuthSession();

      const isAuthUrl =
        typeof config.url === 'string' &&
        (config.url.includes('/auth/refresh') ||
          config.url.includes('/auth/login') ||
          config.url.includes('/admin/auth/login') ||
          config.url.includes('/mobile/auth/login') ||
          config.url.includes('/auth/register') ||
          config.url.includes('/login'));

      // Proactive token refresh if token is expired or expiring in <= 15 seconds (and request is not a retry)
      if (!isAuthUrl && !(config as any)._retry && token && refreshToken) {
        const payload = safeDecodeJwtPayload(token);
        if (payload?.exp && payload.exp * 1000 <= Date.now() + 15000) {
          // A failed refresh must stop this mutation. Sending the known-expired
          // bearer only produces a second, misleading 401 and loses the actual
          // refresh error. A later user retry can attempt refresh again.
          token = await performTokenRefresh();
          ({ customerId, user } = getPersistedAuthSession());
        }
      }

      // Remove defaults or caller headers from a previous session first.
      if (typeof config.headers?.delete === 'function') {
        config.headers.delete('Authorization');
        config.headers.delete('authorization');
        config.headers.delete('x-customer-id');
        config.headers.delete('x-tenant-id');
      } else if (config.headers) {
        delete (config.headers as any)['Authorization'];
        delete (config.headers as any)['authorization'];
        delete (config.headers as any)['x-customer-id'];
        delete (config.headers as any)['x-tenant-id'];
      }
      const tokenToUse =
        Boolean((config as any)._retry && (config as any).__sentToken)
          ? (config as any).__sentToken
          : token;

      if (tokenToUse && !isAuthUrl) {
        const cleanToken = tokenToUse.replace(/^Bearer\s+/i, '').replace(/^["']|["']$/g, '').trim();
        if (typeof config.headers?.set === 'function') {
          config.headers.set('Authorization', `Bearer ${cleanToken}`);
        } else {
          config.headers = config.headers || {};
          delete (config.headers as any)['authorization'];
          config.headers['Authorization'] = `Bearer ${cleanToken}`;
        }
        (config as any).__sentToken = cleanToken;
      }

      if (customerId && !isAuthUrl) {
        if (typeof config.headers?.set === 'function') {
          config.headers.set('x-customer-id', String(customerId));
          config.headers.set('x-tenant-id', String(customerId));
        } else {
          config.headers = config.headers || {};
          config.headers['x-customer-id'] = String(customerId);
          config.headers['x-tenant-id'] = String(customerId);
        }
      }

      (config as any).__authUserId = user?.id;
      (config as any).__employeePortal = isEmployeePortalRoute();


      let tokenExpired = false;
      let jwtUserId: any = null;
      let jwtEmployeeId: any = null;
      let jwtCompanyId: any = null;
      if (token) {
        const payload = safeDecodeJwtPayload(token);
        if (payload) {
          if (payload.exp) {
            tokenExpired = payload.exp * 1000 <= Date.now();
          }
          jwtUserId = payload.sub || payload.id || payload.userId || null;
          jwtEmployeeId = payload.employeeId || null;
          jwtCompanyId = payload.customerId || payload.companyId || payload.tenantId || null;
        }
      }

      const isMetaTestSend = typeof config.url === 'string' && config.url.includes('/templates/meta/test-send');
      if (isMetaTestSend || process.env.NODE_ENV !== 'production') {
        console.log(
          `[AUTH DEBUG]\n` +
          `endpoint: ${config.url}\n` +
          `authorizationHeaderPresent: ${Boolean(token)}\n` +
          `tokenType: ${token ? 'Bearer' : 'none'}\n` +
          `tokenExpired: ${tokenExpired}\n` +
          `userId: ${jwtUserId || user?.id || 'none'}`
        );

        console.debug(
          `[ADMIN_API_REQUEST] ${config.method?.toUpperCase()} ${config.url}`,
          config.params ? { params: config.params } : '',
          config.data ? { payload: redactData(config.data) } : ''
        );
      }
    }
    return config;
  },
  (error) => {
    if (process.env.NODE_ENV !== 'production') {
      console.error('[ADMIN_API_REQUEST_ERROR]', error);
    }
    return Promise.reject(error);
  }
);

// Response interceptor: handle data unwrapping, 401 token refresh & error notifications
api.interceptors.response.use(
  (response) => {
    const startTime = (response.config as any)?.__startTime;
    const duration = startTime ? Date.now() - startTime : 0;

    if (process.env.NODE_ENV !== 'production') {
      let recordsCount: number | undefined;
      const resData = response.data;
      if (Array.isArray(resData)) {
        recordsCount = resData.length;
      } else if (resData && typeof resData === 'object' && Array.isArray(resData.data)) {
        recordsCount = resData.data.length;
      }

      console.debug(
        `[ADMIN_API_RESPONSE] ${response.config.method?.toUpperCase()} ${response.config.url} → ${response.status} (${duration}ms)`,
        recordsCount !== undefined ? `Records: ${recordsCount}` : '',
        redactData(resData)
      );
    }

    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
      window.dispatchEvent(new CustomEvent('qb-api-connection-restored'));
    }

    if (response.data instanceof Blob) {
      const cd =
        response.headers?.['content-disposition'] ||
        response.headers?.['Content-Disposition'];
      if (cd && typeof cd === 'string') {
        (response.data as any).__contentDisposition = cd;
      }
    }

    return response.data;
  },
  async (error) => {
    // Silently ignore canceled requests (e.g. from component unmounting or AbortController)
    if (
      (typeof (axios as any)?.isCancel === 'function' && (axios as any).isCancel(error)) ||
      error?.name === 'CanceledError' ||
      error?.code === 'ERR_CANCELED' ||
      error?.message === 'canceled'
    ) {
      return Promise.reject(error);
    }

    const originalRequest = error.config;
    // Current login has no refresh token; let the screen surface the API error.
    if (originalRequest?.qbAdminSession) return Promise.reject(error);
    const startTime = (originalRequest as any)?.__startTime;
    const duration = startTime ? Date.now() - startTime : 0;
    const classified = classifyApiError(error);
    const requestId =
      error?.response?.headers?.['x-request-id'] ||
      (originalRequest as any)?.__requestId ||
      null;

    if (process.env.NODE_ENV !== 'production') {
      console.warn(
        `[ADMIN_API_ERROR] ${originalRequest?.method?.toUpperCase() || 'REQ'} ${originalRequest?.url || ''} -> ${classified.status || 'NETWORK_ERROR'} (${duration}ms) [${classified.category}]${requestId ? ` reqId=${requestId}` : ''}${classified.backendException ? ` - ${classified.backendException}` : ''}`
      );
    }

    if (!originalRequest) {
      return Promise.reject(error);
    }

    // An old account's failed request must not refresh or log out the new account.
    if (error?.response?.status === 401 && typeof window !== 'undefined') {
      const currentUser = getPersistedAuthSession().user;
      const originalUserId = originalRequest.__authUserId;
      const currentUserId = currentUser?.id;
      if (
        originalUserId !== undefined &&
        originalUserId !== null &&
        currentUserId !== undefined &&
        currentUserId !== null &&
        String(originalUserId) !== String(currentUserId)
      ) {
        return Promise.reject(error);
      }
      if (
        originalRequest.__employeePortal !== undefined &&
        originalRequest.__employeePortal !== isEmployeePortalRoute()
      ) {
        return Promise.reject(error);
      }
    }

    // Skip token refresh if the failed endpoint was the refresh endpoint itself or any login endpoint
    const isAuthUrl =
      typeof originalRequest.url === 'string' &&
      (originalRequest.url.includes('/auth/refresh') ||
        originalRequest.url.includes('/auth/login') ||
        originalRequest.url.includes('/admin/auth/login') ||
        originalRequest.url.includes('/mobile/auth/login') ||
        originalRequest.url.includes('/auth/register') ||
        originalRequest.url.includes('/login'));

    // 1. Prevent infinite loops: If originalRequest was ALREADY retried and gets 401 again
    if (
      error?.response?.status === 401 &&
      originalRequest._retry &&
      !isAuthUrl &&
      typeof window !== 'undefined'
    ) {
      const isEmployeeRoute = isEmployeePortalRoute();
      const authStore = isEmployeeRoute ? useEmployeeAuthStore.getState() : useAuthStore.getState();
      const loginRoute = isEmployeeRoute ? '/employee/login' : '/login';

      if (!isEmployeeRoute) await clearAdminBrowserSession();
      authStore.logout();
      if (typeof window !== 'undefined' && window.location.pathname !== loginRoute) {
        toast.error('Your session has expired. Please sign in again.', { id: 'session-expired' });
        window.location.href = loginRoute;
      }
      return Promise.reject(error);
    }

    // 2. Handle 401 on first attempt: Refresh token once and retry original request
    if (
      error?.response?.status === 401 &&
      !originalRequest._retry &&
      !originalRequest._refreshAttempted &&
      !isAuthUrl &&
      typeof window !== 'undefined'
    ) {
      originalRequest._retry = true;

      try {
        const currentToken = getPersistedAuthSession().token;
        const sentToken = (originalRequest as any).__sentToken;
        const rawSentHeader =
          typeof originalRequest.headers?.get === 'function'
            ? originalRequest.headers.get('Authorization') || originalRequest.headers.get('authorization')
            : originalRequest.headers?.Authorization || originalRequest.headers?.authorization;
        const cleanSentHeader = typeof rawSentHeader === 'string'
          ? rawSentHeader.replace(/^Bearer\s+/i, '').replace(/^["']|["']$/g, '').trim()
          : null;

        const effectiveSentToken = sentToken || cleanSentHeader;
        const cleanCurrentToken = currentToken
          ? currentToken.replace(/^Bearer\s+/i, '').replace(/^["']|["']$/g, '').trim()
          : null;

        // A late 401 from an old token can reuse the token if it has already been refreshed by a concurrent call
        const alreadyRefreshed = Boolean(
          cleanCurrentToken &&
          effectiveSentToken &&
          cleanCurrentToken !== effectiveSentToken
        );
        const newAccessToken = alreadyRefreshed
          ? (cleanCurrentToken as string)
          : await performTokenRefresh();

        const cleanNewToken = (newAccessToken || '')
          .replace(/^Bearer\s+/i, '')
          .replace(/^["']|["']$/g, '')
          .trim();

        const retryConfig: AxiosRequestConfig = {
          ...originalRequest,
          method: originalRequest.method,
          url: originalRequest.url,
          params: originalRequest.params,
          data: originalRequest.data,
          headers: originalRequest.headers || {},
        };

        if (typeof retryConfig.headers?.set === 'function') {
          retryConfig.headers.set('Authorization', `Bearer ${cleanNewToken}`);
        } else {
          retryConfig.headers = retryConfig.headers || {};
          delete (retryConfig.headers as any)['authorization'];
          retryConfig.headers['Authorization'] = `Bearer ${cleanNewToken}`;
        }
        (retryConfig as any).__sentToken = cleanNewToken;

        return api.request(retryConfig);
      } catch (refreshErr) {
        return Promise.reject(error);
      }
    }

    const status = error?.response?.status;
    if (status === 403) {
      emitApiAuthEvent('AUTH_PERMISSION_DENIED', {
        endpoint: originalRequest?.url,
        httpStatus: 403,
        category: classified.category,
        requestId,
      });
    } else if (classified.isTransient) {
      emitApiAuthEvent('AUTH_NETWORK_ERROR', {
        endpoint: originalRequest?.url,
        httpStatus: classified.status,
        category: classified.category,
        requestId,
        reason: classified.backendException || classified.message,
      });
      if (
        typeof window !== 'undefined' &&
        typeof window.dispatchEvent === 'function' &&
        typeof CustomEvent === 'function'
      ) {
        window.dispatchEvent(
          new CustomEvent('qb-api-connection-error', {
            detail: {
              status: classified.status,
              category: classified.category,
              message: classified.message,
              endpoint: originalRequest?.url,
              requestId,
              retryable: true,
            },
          }),
        );
      }
    }
    const message = getErrorMessage(error);

    const isNoSubscriptionOrEmpty =
      typeof message === 'string' &&
      (message.toLowerCase().includes('no subscription') ||
        message.toLowerCase().includes('no active sub') ||
        message.toLowerCase().includes('subscription not found'));

    if (
      typeof message === 'string' &&
      message !== '[object Event]' &&
      message !== '[object Object]' &&
      status !== 401 &&
      status !== 404 &&
      !originalRequest.skipErrorToast &&
      !isNoSubscriptionOrEmpty
    ) {
      toast.error(message, { id: message });
    }

    return Promise.reject(error);
  }
);

export default api;
