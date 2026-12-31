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

function extractAuth(body) {
  const tokens = body?.data?.tokens || body?.tokens || body?.data || {};
  const token =
    tokens.accessToken ||
    tokens.token ||
    body?.accessToken ||
    body?.token ||
    body?.data?.accessToken ||
    body?.data?.token ||
    null;
  const refreshToken =
    tokens.refreshToken ||
    body?.refreshToken ||
    body?.data?.refreshToken ||
    null;
  const user = body?.data?.user || body?.user || null;
  const posContext = body?.data?.posContext || body?.posContext || user?.posContext || null;
  return { token, refreshToken, user, posContext };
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
  let payload;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ message: 'Invalid request body.' }, { status: 400 });
  }

  const identifier = (payload?.identifier || payload?.email || payload?.employeeId || '').trim();
  const password = payload?.password;
  const remember = Boolean(payload?.remember);

  if (!identifier || !password) {
    return Response.json(
      { message: 'Employee ID or Email Address and password are required.' },
      { status: 400 },
    );
  }

  const candidateBases = getCandidateBases();
  let upstream;
  let activeBase = null;

  for (const apiBase of candidateBases) {
    try {
      upstream = await fetch(`${apiBase}/auth/pos/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'x-client-type': 'pos',
        },
        body: JSON.stringify({ identifier, password, rememberMe: remember }),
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

  if (!upstream || !activeBase) {
    return Response.json(
      { message: 'POS authentication service is unavailable. Please verify the backend is running.' },
      { status: 503 },
    );
  }

  const text = await upstream.text();
  let body = {};
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = { message: text };
    }
  }

  if (!upstream.ok) {
    const rawMsg = Array.isArray(body?.message) ? body.message.join(' ') : body?.message;
    return Response.json(
      {
        message:
          rawMsg ||
          (upstream.status === 403
            ? 'Access restricted. Your account does not have POS terminal permission.'
            : 'Invalid employee credentials.'),
      },
      { status: upstream.status },
    );
  }

  const { token, refreshToken, user, posContext } = extractAuth(body);
  if (!token) {
    return Response.json(
      { message: 'POS authentication failed: access token missing.' },
      { status: 502 },
    );
  }

  // Server-side verification of POS permissions & branch assignment via GET /pos/me
  let posMeRes;
  try {
    posMeRes = await fetch(`${activeBase}/pos/me`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
      cache: 'no-store',
    });
  } catch {
    return Response.json(
      { message: 'Unable to verify POS terminal permissions.' },
      { status: 503 },
    );
  }

  const posMeBody = await posMeRes.json().catch(() => ({}));
  if (!posMeRes.ok) {
    return Response.json(
      {
        message:
          posMeBody?.message ||
          'Access restricted. Your employee account is not authorized for POS access.',
        code: 'POS_PERMISSION_REQUIRED',
      },
      { status: 403 },
    );
  }

  const resolvedPosContext = posMeBody?.data || posContext || posMeBody;
  const secure = isHttps(request);
  const maxAge = remember ? SEVEN_DAYS : undefined;

  const response = Response.json({
    ok: true,
    token,
    refreshToken,
    user: {
      ...(user || { email: identifier }),
      posScope: resolvedPosContext?.isAdmin ? null : 'POS_ONLY',
      posContext: resolvedPosContext,
    },
    posContext: resolvedPosContext,
    redirectTo: '/admin/pos',
  });

  response.headers.append(
    'Set-Cookie',
    buildCookie('qb_pos_session', token, { secure, maxAge }),
  );
  if (refreshToken) {
    response.headers.append(
      'Set-Cookie',
      buildCookie('qb_pos_refresh', refreshToken, { secure, maxAge }),
    );
  }
  response.headers.append(
    'Set-Cookie',
    buildCookie('qb_pos_remember', remember ? '1' : '0', {
      secure,
      maxAge: remember ? SEVEN_DAYS : 0,
    }),
  );

  return response;
}
