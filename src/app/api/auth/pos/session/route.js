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

export async function GET(request) {
  const accessToken = (request.cookies.get('qb_pos_session')?.value || '').trim();
  const refreshToken = (request.cookies.get('qb_pos_refresh')?.value || '').trim();
  if (!accessToken && !refreshToken) {
    return Response.json({ authenticated: false, posContext: null }, { status: 200 });
  }

  let posContext = null;
  if (accessToken) {
    for (const apiBase of getCandidateBases()) {
      try {
        const res = await fetch(`${apiBase}/pos/me`, {
          headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/json' },
          cache: 'no-store',
        });
        if (res.ok) {
          const body = await res.json().catch(() => ({}));
          posContext = body?.data || body || null;
          break;
        }
        if (res.status === 401 || res.status === 403) {
          return Response.json({ authenticated: false, posContext: null }, { status: 200 });
        }
      } catch {
        continue;
      }
    }
  }

  return Response.json({
    authenticated: Boolean(accessToken || refreshToken),
    token: accessToken || null,
    posContext,
  });
}
