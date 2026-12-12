const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'https://api.qbapp.online/api/v1'
).replace(/\/$/, '');

let cachedDevToken = null;

async function fetchDevSessionToken(forceRefresh = false) {
  if (!forceRefresh && cachedDevToken) {
    return cachedDevToken;
  }
  const sessionRes = await fetch('/api/auth/developer/session', {
    cache: 'no-store',
  });
  if (sessionRes.ok) {
    const body = await sessionRes.json().catch(() => ({}));
    if (body?.accessToken) {
      cachedDevToken = body.accessToken;
      return cachedDevToken;
    }
  }
  return null;
}

async function refreshDevToken() {
  const res = await fetch('/api/auth/developer/refresh', {
    method: 'POST',
    cache: 'no-store',
  });
  if (!res.ok) {
    cachedDevToken = null;
    return null;
  }
  const body = await res.json().catch(() => ({}));
  cachedDevToken = body?.accessToken || null;
  return cachedDevToken;
}

export function clearCachedDevToken() {
  cachedDevToken = null;
}

export async function devApiGet(path) {
  let token = await fetchDevSessionToken();
  if (!token) {
    token = await refreshDevToken();
  }
  if (!token) {
    throw new Error('Developer session expired. Please sign in again.');
  }

  let res = await fetch(`${API_BASE}${path}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    },
    cache: 'no-store',
  });

  if (res.status === 401) {
    const refreshed = await refreshDevToken();
    if (refreshed) {
      res = await fetch(`${API_BASE}${path}`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${refreshed}`,
          Accept: 'application/json',
        },
        cache: 'no-store',
      });
    }
  }

  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(body?.message || 'Unable to load developer data.');
    err.status = res.status;
    throw err;
  }
  return body?.data !== undefined ? body.data : body;
}
