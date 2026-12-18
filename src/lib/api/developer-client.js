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

async function devApiRequest(method, path, payload) {
  let token = await fetchDevSessionToken();
  if (!token) {
    token = await refreshDevToken();
  }
  if (!token) {
    const err = new Error('Developer session expired. Please sign in again.');
    err.status = 401;
    throw err;
  }

  const buildOpts = (bearer) => ({
    method,
    headers: {
      Authorization: `Bearer ${bearer}`,
      Accept: 'application/json',
      ...(payload !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(payload !== undefined ? { body: JSON.stringify(payload) } : {}),
    cache: 'no-store',
  });

  let res = await fetch(`${API_BASE}${path}`, buildOpts(token));

  if (res.status === 401) {
    const refreshed = await refreshDevToken();
    if (refreshed) {
      res = await fetch(`${API_BASE}${path}`, buildOpts(refreshed));
    }
  }

  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = Array.isArray(body?.message)
      ? body.message[0]
      : body?.message || 'Unable to complete developer request.';
    const err = new Error(msg);
    err.status = res.status;
    err.data = body;
    throw err;
  }
  return body?.data !== undefined ? body.data : body;
}

export const devApiGet = (path) => devApiRequest('GET', path);
export const devApiPost = (path, payload = {}) => devApiRequest('POST', path, payload);
export const devApiPatch = (path, payload = {}) => devApiRequest('PATCH', path, payload);

export async function getDevAuthContext() {
  let token = await fetchDevSessionToken();
  if (!token) token = await refreshDevToken();
  return {
    apiBase: API_BASE,
    wsBase: API_BASE.replace(/\/api\/v1$/, ''),
    token,
  };
}

export async function devApiUpload(path, formData) {
  let token = await fetchDevSessionToken();
  if (!token) token = await refreshDevToken();
  if (!token) {
    const err = new Error('Developer session expired. Please sign in again.');
    err.status = 401;
    throw err;
  }
  let res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    body: formData,
    cache: 'no-store',
  });
  if (res.status === 401) {
    const refreshed = await refreshDevToken();
    if (refreshed) {
      res = await fetch(`${API_BASE}${path}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${refreshed}`, Accept: 'application/json' },
        body: formData,
        cache: 'no-store',
      });
    }
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = Array.isArray(body?.message) ? body.message[0] : body?.message || 'Upload failed.';
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  return body?.data !== undefined ? body.data : body;
}

/**
 * Normalizes GET /attendance/me response across nested `status` and `todayAttendance`.
 */
export function normalizeAttendanceMe(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const st = raw.status && typeof raw.status === 'object' ? raw.status : {};
  const today =
    raw.todayAttendance && typeof raw.todayAttendance === 'object'
      ? raw.todayAttendance
      : raw.attendance && typeof raw.attendance === 'object'
        ? raw.attendance
        : {};

  const punchInTime =
    st.punchInTime || today.punchIn || today.punchInTime || raw.punchInTime || null;
  const punchOutTime =
    st.punchOutTime || today.punchOut || today.punchOutTime || raw.punchOutTime || null;
  const isPunchedIn =
    typeof st.isPunchedIn === 'boolean'
      ? st.isPunchedIn
      : Boolean(punchInTime && !punchOutTime);
  const isCheckedOut = Boolean(punchInTime && punchOutTime);
  const isOnBreak =
    typeof st.isOnBreak === 'boolean'
      ? st.isOnBreak
      : Boolean(raw.onBreak || raw.activeBreak);

  return {
    raw,
    employee: raw.employee || null,
    assignedOffice: raw.assignedOffice || null,
    assignedShift: raw.assignedShift || null,
    workMode: raw.workMode || raw.employeeWorkMode || 'OFFICE',
    punchInTime,
    punchOutTime,
    isPunchedIn,
    isCheckedOut,
    isOnBreak,
    workingMinutes: st.workingMinutes ?? today.workingMinutes ?? 0,
    workingHours: st.workingHours ?? today.workingHours ?? 0,
    workingDuration: st.workingDuration || '0h 0m',
    totalBreakMinutes: st.totalBreakMinutes ?? 0,
    totalBreakDuration: st.totalBreakDuration || '0h 0m',
    rawStatus: st.rawStatus || today.status || 'NOT_MARKED',
    isLate: Boolean(st.isLate),
    lateMinutes: Number(st.lateMinutes || 0),
  };
}

export function monthDateRange(month, year) {
  const m = String(month).padStart(2, '0');
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return {
    dateFrom: `${year}-${m}-01`,
    dateTo: `${year}-${m}-${String(lastDay).padStart(2, '0')}`,
  };
}

export function extractList(res, keys = ['items', 'records', 'tasks', 'projects', 'issues', 'sessions', 'data']) {
  if (Array.isArray(res)) return res;
  if (!res || typeof res !== 'object') return [];
  for (const key of keys) {
    if (Array.isArray(res[key])) return res[key];
  }
  return [];
}
