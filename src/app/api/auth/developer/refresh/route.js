const SEVEN_DAYS = 60 * 60 * 24 * 7;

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

function clearDevCookies(request, response) {
  const secure = isHttps(request);
  response.headers.append('Set-Cookie', buildCookie('qb_dev_session', '', { secure, maxAge: 0 }));
  response.headers.append('Set-Cookie', buildCookie('qb_dev_refresh', '', { secure, maxAge: 0 }));
  response.headers.append('Set-Cookie', buildCookie('qb_dev_remember', '', { secure, maxAge: 0 }));
  return response;
}

export async function POST(request) {
  const refreshToken = (request.cookies.get('qb_dev_refresh')?.value || '').trim();
  const remember = request.cookies.get('qb_dev_remember')?.value === '1';

  if (!refreshToken) {
    return clearDevCookies(
      request,
      Response.json({ message: 'Developer refresh token missing.' }, { status: 401 }),
    );
  }

  const candidateBases = Array.from(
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

  let upstream;
  for (const apiBase of candidateBases) {
    try {
      upstream = await fetch(`${apiBase}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ refreshToken }),
        cache: 'no-store',
      });
      if (upstream) break;
    } catch {
      continue;
    }
  }

  if (!upstream) {
    return Response.json({ message: 'Unable to refresh developer session.' }, { status: 503 });
  }

  const body = await upstream.json().catch(() => ({}));
  if (!upstream.ok) {
    if (upstream.status === 401 || upstream.status === 403) {
      return clearDevCookies(
        request,
        Response.json({ message: body?.message || 'Developer session expired.' }, { status: upstream.status }),
      );
    }
    return Response.json({ message: body?.message || 'Refresh failed.' }, { status: upstream.status });
  }

  const tokens = body?.data?.tokens || body?.tokens || body?.data || {};
  const nextAccess = tokens.accessToken || tokens.token || body?.accessToken || null;
  const nextRefresh = tokens.refreshToken || body?.refreshToken || refreshToken;

  if (!nextAccess) {
    return Response.json({ message: 'Invalid refresh response.' }, { status: 502 });
  }

  const secure = isHttps(request);
  const maxAge = remember ? SEVEN_DAYS : undefined;
  const response = Response.json({ ok: true, accessToken: nextAccess });
  response.headers.append('Set-Cookie', buildCookie('qb_dev_session', nextAccess, { secure, maxAge }));
  response.headers.append('Set-Cookie', buildCookie('qb_dev_refresh', nextRefresh, { secure, maxAge }));
  return response;
}
