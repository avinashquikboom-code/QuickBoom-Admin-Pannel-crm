import { NextResponse } from 'next/server';

const SESSION_COOKIE = 'qb_admin_session';
const REFRESH_COOKIE = 'qb_admin_refresh';
const REMEMBER_COOKIE = 'qb_admin_remember';
const SEVEN_DAYS = 60 * 60 * 24 * 7;

const CANDIDATE_API_BASES = Array.from(
  new Set(
    [
      process.env.API_BASE_URL,
      process.env.NEXT_PUBLIC_API_BASE_URL,
      process.env.NEXT_PUBLIC_API_URL,
      'http://localhost:3000/api/v1',
      'https://api.qbapp.online/api/v1',
    ]
      .filter(Boolean)
      .map((url) => url.replace(/\/$/, '')),
  ),
);

const API_BASE = CANDIDATE_API_BASES[0];

function isHttps(request) {
  const forwarded = request.headers.get('x-forwarded-proto');
  return forwarded ? forwarded.split(',')[0].trim() === 'https' : new URL(request.url).protocol === 'https:';
}

function isJwtExpiredSoon(token, skewMs = 10000) {
  try {
    const parts = String(token || '').split('.');
    if (parts.length !== 3) return true;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(Buffer.from(base64, 'base64').toString('utf8'));
    if (!payload?.exp) return false;
    return payload.exp * 1000 <= Date.now() + skewMs;
  } catch {
    return true;
  }
}

async function tryServerRefresh(refreshToken) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'x-client-type': 'admin' },
      body: JSON.stringify({ refreshToken }),
      cache: 'no-store',
      signal: controller.signal,
    });
    if (res.status === 401 || res.status === 403) {
      return { status: 'revoked' };
    }
    if (!res.ok) {
      return { status: 'transient_error' };
    }
    const body = await res.json().catch(() => ({}));
    const tokens = body?.data?.tokens || body?.tokens || body?.data || body || {};
    const accessToken = tokens.accessToken || tokens.token || body?.accessToken || null;
    const nextRefresh = tokens.refreshToken || body?.refreshToken || refreshToken;
    if (!accessToken) {
      return { status: 'transient_error' };
    }
    return {
      status: 'refreshed',
      accessToken,
      refreshToken: nextRefresh,
      rememberMe: Boolean(tokens?.sessionPolicy?.rememberMe),
    };
  } catch {
    return { status: 'transient_error' };
  } finally {
    clearTimeout(timer);
  }
}

export async function proxy(request) {
  const { pathname, search } = request.nextUrl;

  // Separate Developer Portal session protection (isolated from Admin session)
  if (pathname.startsWith('/developer')) {
    const devSession = request.cookies.get('qb_dev_session')?.value;
    const devRefresh = request.cookies.get('qb_dev_refresh')?.value;

    if (devSession && devSession.split('.').length === 3 && !isJwtExpiredSoon(devSession)) {
      let verifiedOrTransient = false;
      for (const base of CANDIDATE_API_BASES) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 4500);
        try {
          const res = await fetch(`${base}/dev-app/me`, {
            headers: { Authorization: `Bearer ${devSession}`, Accept: 'application/json' },
            cache: 'no-store',
            signal: controller.signal,
          });
          if (res.ok || res.status >= 500 || res.status === 429 || res.status === 408) {
            console.info(`[DEV_PROXY] allow path=${pathname} status=${res.status}`);
            verifiedOrTransient = true;
            break;
          }
          if (res.status === 401 || res.status === 403) {
            console.warn(`[DEV_PROXY] token rejected path=${pathname} status=${res.status}`);
            break;
          }
        } catch {
          continue;
        } finally {
          clearTimeout(timer);
        }
      }
      if (verifiedOrTransient) {
        return NextResponse.next();
      }
    }

    if (devRefresh) {
      const refreshed = await tryServerRefresh(devRefresh);
      if (refreshed.status === 'refreshed') {
        console.info(`[DEV_PROXY] refreshed session path=${pathname}`);
        const nextRes = NextResponse.next();
        const secure = isHttps(request);
        nextRes.cookies.set('qb_dev_session', refreshed.accessToken, {
          path: '/',
          httpOnly: true,
          sameSite: 'lax',
          secure,
          maxAge: SEVEN_DAYS,
        });
        nextRes.cookies.set('qb_dev_refresh', refreshed.refreshToken, {
          path: '/',
          httpOnly: true,
          sameSite: 'lax',
          secure,
          maxAge: SEVEN_DAYS,
        });
        return nextRes;
      }
      if (refreshed.status === 'transient_error') {
        return NextResponse.next();
      }
    }

    console.warn(`[DEV_PROXY] redirect to /login?mode=developer path=${pathname} hasSession=${Boolean(devSession)} hasRefresh=${Boolean(devRefresh)}`);

    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('mode', 'developer');
    loginUrl.searchParams.set('next', `${pathname}${search}`);
    if (devSession || devRefresh) {
      loginUrl.searchParams.set('reason', 'session_expired');
    }
    const redirect = NextResponse.redirect(loginUrl);
    redirect.cookies.delete('qb_dev_session');
    redirect.cookies.delete('qb_dev_refresh');
    redirect.cookies.delete('qb_dev_remember');
    return redirect;
  }

  if (!pathname.startsWith('/admin') && !pathname.startsWith('/hrm')) {
    return NextResponse.next();
  }

  // POS Terminal routes (/admin/pos*) may be accessed by EITHER an Admin session OR an isolated POS session
  if (pathname.startsWith('/admin/pos')) {
    const adminSession = request.cookies.get(SESSION_COOKIE)?.value;
    const posSession = request.cookies.get('qb_pos_session')?.value;
    const posRefresh = request.cookies.get('qb_pos_refresh')?.value;

    if (!adminSession && posSession && posSession.split('.').length === 3 && !isJwtExpiredSoon(posSession)) {
      let posValidOrTransient = false;
      let posUnauthorizedSubRoute = false;
      for (const base of CANDIDATE_API_BASES) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 4500);
        try {
          const res = await fetch(`${base}/pos/me`, {
            headers: { Authorization: `Bearer ${posSession}`, Accept: 'application/json' },
            cache: 'no-store',
            signal: controller.signal,
          });
          if (res.ok) {
            const body = await res.json().catch(() => ({}));
            const posCtx = body?.data || body || {};
            if (pathname.startsWith('/admin/pos/') && !posCtx.isAdmin && !posCtx.canAccessAllBranches) {
              posUnauthorizedSubRoute = true;
              break;
            }
            posValidOrTransient = true;
            break;
          }
          if (res.status >= 500 || res.status === 429 || res.status === 408) {
            posValidOrTransient = true;
            break;
          }
          if (res.status === 401 || res.status === 403) {
            break;
          }
        } catch {
          continue;
        } finally {
          clearTimeout(timer);
        }
      }
      if (posUnauthorizedSubRoute) {
        return NextResponse.redirect(new URL('/admin/pos', request.url));
      }
      if (posValidOrTransient) {
        return NextResponse.next();
      }
    }

    if (!adminSession && posRefresh) {
      const refreshed = await tryServerRefresh(posRefresh);
      if (refreshed.status === 'refreshed') {
        const nextRes = NextResponse.next();
        const secure = isHttps(request);
        nextRes.cookies.set('qb_pos_session', refreshed.accessToken, {
          path: '/',
          httpOnly: true,
          sameSite: 'lax',
          secure,
          maxAge: SEVEN_DAYS,
        });
        nextRes.cookies.set('qb_pos_refresh', refreshed.refreshToken, {
          path: '/',
          httpOnly: true,
          sameSite: 'lax',
          secure,
          maxAge: SEVEN_DAYS,
        });
        return nextRes;
      }
      if (refreshed.status === 'transient_error') {
        return NextResponse.next();
      }
    }
  }

  const session = request.cookies.get(SESSION_COOKIE)?.value;
  const refresh = request.cookies.get(REFRESH_COOKIE)?.value;

  // Prevent POS-only users from navigating to non-POS Admin / HRM routes
  if (!session && !refresh && !pathname.startsWith('/admin/pos')) {
    const posSession = request.cookies.get('qb_pos_session')?.value;
    if (posSession) {
      return NextResponse.redirect(new URL('/admin/pos', request.url));
    }
  }

  if (session === '1') {
    return NextResponse.next();
  }

  // 1. If we have a non-expired access token cookie, validate with backend profile
  if (session && session.split('.').length === 3 && !isJwtExpiredSoon(session)) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    try {
      const response = await fetch(`${API_BASE}/auth/profile`, {
        headers: { Authorization: `Bearer ${session}`, Accept: 'application/json' },
        cache: 'no-store',
        signal: controller.signal,
      });
      if (response.ok) {
        return NextResponse.next();
      }
      // Do NOT log out on 5xx / 429 / transient gateway errors
      if (response.status >= 500 || response.status === 429 || response.status === 408) {
        return NextResponse.next();
      }
    } catch {
      // Network/timeout error during SSR navigation — let client AuthSessionManager handle retry
      return NextResponse.next();
    } finally {
      clearTimeout(timer);
    }
  }

  // 2. Access token missing, expired, or returned 401 — attempt silent refresh via HttpOnly refresh cookie
  if (refresh) {
    const refreshed = await tryServerRefresh(refresh);
    if (refreshed.status === 'refreshed') {
      const nextRes = NextResponse.next();
      const secure = isHttps(request);
      nextRes.cookies.set(SESSION_COOKIE, refreshed.accessToken, {
        path: '/',
        httpOnly: true,
        sameSite: 'lax',
        secure,
        maxAge: SEVEN_DAYS,
      });
      nextRes.cookies.set(REFRESH_COOKIE, refreshed.refreshToken, {
        path: '/',
        httpOnly: true,
        sameSite: 'lax',
        secure,
        maxAge: SEVEN_DAYS,
      });
      return nextRes;
    }
    if (refreshed.status === 'transient_error') {
      return NextResponse.next();
    }
  }

  // 3. Session is definitively missing or revoked -> redirect to login with safe next param
  const loginUrl = new URL('/login', request.url);
  loginUrl.searchParams.set('next', `${pathname}${search}`);
  if (session || refresh) {
    loginUrl.searchParams.set('reason', 'session_expired');
  }
  const redirect = NextResponse.redirect(loginUrl);
  redirect.cookies.delete(SESSION_COOKIE);
  redirect.cookies.delete(REFRESH_COOKIE);
  redirect.cookies.delete(REMEMBER_COOKIE);
  return redirect;
}

export const config = {
  matcher: ['/admin/:path*', '/hrm/:path*', '/developer/:path*'],
};
