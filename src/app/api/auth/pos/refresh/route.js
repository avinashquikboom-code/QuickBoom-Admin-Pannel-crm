const SEVEN_DAYS = 60 * 60 * 24 * 7;

function getCandidateBases() {
  return Array.from(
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
}

function isHttps(request) {
  const forwarded = request.headers.get('x-forwarded-proto');
  return forwarded
    ? forwarded.split(',')[0].trim() === 'https'
    : new URL(request.url).protocol === 'https:';
}

function buildCookie(name, value, { secure, maxAge }) {
  const parts = [`${name}=${encodeURIComponent(value)}`, 'Path=/', 'HttpOnly', 'SameSite=Lax'];
  if (secure) parts.push('Secure');
  if (typeof maxAge === 'number') parts.push(`Max-Age=${maxAge}`);
  return parts.join('; ');
}

export async function POST(request) {
  const refreshToken = request.cookies.get('qb_pos_refresh')?.value?.trim();
  const remember = request.cookies.get('qb_pos_remember')?.value === '1';
  if (!refreshToken) {
    return Response.json({ message: 'No POS refresh token.' }, { status: 401 });
  }

  let upstream;
  let activeBase = null;
  for (const apiBase of getCandidateBases()) {
    try {
      upstream = await fetch(`${apiBase}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'x-client-type': 'pos' },
        body: JSON.stringify({ refreshToken }),
        cache: 'no-store',
      });
      if (upstream) {
        activeBase = apiBase;
        break;
      }
    } catch {
      continue;
    }
  }

  if (!upstream || !activeBase || !upstream.ok) {
    const secure = isHttps(request);
    const res = Response.json({ message: 'POS session expired.' }, { status: 401 });
    res.headers.append('Set-Cookie', buildCookie('qb_pos_session', '', { secure, maxAge: 0 }));
    res.headers.append('Set-Cookie', buildCookie('qb_pos_refresh', '', { secure, maxAge: 0 }));
    return res;
  }

  const body = await upstream.json().catch(() => ({}));
  const tokens = body?.data?.tokens || body?.tokens || body?.data || body || {};
  const nextAccess = tokens.accessToken || tokens.token || body?.accessToken || null;
  const nextRefresh = tokens.refreshToken || body?.refreshToken || refreshToken;
  if (!nextAccess) {
    return Response.json({ message: 'Failed to refresh POS token.' }, { status: 401 });
  }

  const secure = isHttps(request);
  const maxAge = remember ? SEVEN_DAYS : undefined;
  const res = Response.json({ ok: true, token: nextAccess, refreshToken: nextRefresh });
  res.headers.append('Set-Cookie', buildCookie('qb_pos_session', nextAccess, { secure, maxAge }));
  res.headers.append('Set-Cookie', buildCookie('qb_pos_refresh', nextRefresh, { secure, maxAge }));
  return res;
}
