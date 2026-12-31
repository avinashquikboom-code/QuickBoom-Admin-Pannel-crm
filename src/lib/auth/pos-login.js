const POS_TOKEN_KEY = 'qb_pos_access_token';
const POS_CONTEXT_KEY = 'qb_pos_context';

export function validatePosLoginForm({ email, password }) {
  const errors = {};
  const trimmed = email?.trim() ?? '';
  if (!trimmed) {
    errors.email = 'Employee ID or Email Address is required.';
  }
  if (!password) {
    errors.password = 'Password is required.';
  } else if (password.length < 4) {
    errors.password = 'Password must be at least 4 characters.';
  }
  return errors;
}

export async function loginPos({ email, password, remember = false }) {
  const identifier = String(email || '').trim();
  const res = await fetch('/api/auth/pos/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      identifier,
      email: identifier,
      password,
      remember,
    }),
    cache: 'no-store',
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(
      data?.message || 'Unable to sign in to POS Terminal. Please verify your credentials.',
    );
    err.status = res.status;
    err.level = res.status === 403 ? 'warning' : 'error';
    throw err;
  }

  if (typeof window !== 'undefined' && data?.token) {
    try {
      window.sessionStorage.setItem(POS_TOKEN_KEY, data.token);
      if (data.posContext) {
        window.sessionStorage.setItem(POS_CONTEXT_KEY, JSON.stringify(data.posContext));
      }
    } catch {
      // ignore storage quota errors
    }
  }

  return data;
}

export function getStoredPosToken() {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage.getItem(POS_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getStoredPosContext() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(POS_CONTEXT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function logoutPos() {
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.removeItem(POS_TOKEN_KEY);
      window.sessionStorage.removeItem(POS_CONTEXT_KEY);
    } catch {
      // ignore
    }
  }
  await fetch('/api/auth/pos/logout', {
    method: 'POST',
    cache: 'no-store',
  });
}
