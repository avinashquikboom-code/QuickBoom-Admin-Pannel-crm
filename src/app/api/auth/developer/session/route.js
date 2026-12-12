export async function GET(request) {
  const accessToken = (request.cookies.get('qb_dev_session')?.value || '').trim();
  if (!accessToken) {
    return Response.json({ authenticated: false, message: 'Not authenticated' }, { status: 401 });
  }

  const apiBase = (
    process.env.API_BASE_URL ||
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    'http://localhost:3000/api/v1'
  ).replace(/\/$/, '');

  try {
    const res = await fetch(`${apiBase}/dev-app/me`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/json',
      },
      cache: 'no-store',
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      return Response.json(
        { authenticated: false, message: body?.message || 'Developer access unauthorized' },
        { status: res.status },
      );
    }
    return Response.json({
      authenticated: true,
      accessToken,
      developerProfile: body?.data || body,
    });
  } catch {
    return Response.json(
      { authenticated: false, message: 'Unable to validate developer session' },
      { status: 503 },
    );
  }
}
