const SEVEN_DAYS = 60 * 60 * 24 * 7;
const DEV_RESTRICTED_MESSAGE =
  'Access Restricted. Developer Login is available only to active Development Department employees.';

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
  return { token, refreshToken, user };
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

  const email = payload?.email?.trim();
  const password = payload?.password;
  const remember = Boolean(payload?.remember);

  if (!email || !password) {
    return Response.json({ message: 'Employee email/ID and password are required.' }, { status: 400 });
  }

  const candidateBases = getCandidateBases();
  let upstream;
  let activeBase = null;

  for (const apiBase of candidateBases) {
    try {
      upstream = await fetch(`${apiBase}/mobile/auth/login/employee`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ email, password }),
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
      { message: 'Authentication service is unavailable. Please verify the backend service is running.' },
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
    return Response.json(
      { message: body?.message || 'Invalid credentials.' },
      { status: upstream.status },
    );
  }

  const { token, refreshToken, user } = extractAuth(body);
  if (!token) {
    return Response.json(
      { message: 'Authentication failed: access token missing.' },
      { status: 502 },
    );
  }

  // Mandatory backend Development Department verification via GET /dev-app/me
  let devProfileRes;
  try {
    devProfileRes = await fetch(`${activeBase}/dev-app/me`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
      cache: 'no-store',
    });
  } catch {
    return Response.json(
      { message: 'Unable to verify Development Department access.' },
      { status: 503 },
    );
  }

  const devProfileBody = await devProfileRes.json().catch(() => ({}));
  if (!devProfileRes.ok) {
    return Response.json(
      {
        message: devProfileBody?.message || DEV_RESTRICTED_MESSAGE,
        code: 'DEVELOPMENT_DEPARTMENT_REQUIRED',
      },
      { status: 403 },
    );
  }

  const developerProfile = devProfileBody?.data || devProfileBody;
  console.info(
    `[DEV_AUTH_API] login success tokenReceived=${Boolean(token)} refreshReceived=${Boolean(refreshToken)} profileLoaded=${Boolean(developerProfile?.employeeId)}`,
  );
  const secure = isHttps(request);
  const maxAge = remember ? SEVEN_DAYS : undefined;

  const response = Response.json({
    ok: true,
    user,
    developerProfile,
  });

  response.headers.append('Set-Cookie', buildCookie('qb_dev_session', token, { secure, maxAge }));
  if (refreshToken) {
    response.headers.append('Set-Cookie', buildCookie('qb_dev_refresh', refreshToken, { secure, maxAge }));
  }
  response.headers.append('Set-Cookie', buildCookie('qb_dev_remember', remember ? '1' : '0', { secure, maxAge }));

  return response;
}
