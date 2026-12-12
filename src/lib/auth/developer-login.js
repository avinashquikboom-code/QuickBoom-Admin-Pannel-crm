export async function loginDeveloper({ email, password, remember = false }) {
  const res = await fetch('/api/auth/developer/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ email: email.trim(), password, remember }),
    cache: 'no-store',
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(
      data?.message || 'Unable to sign in as Developer. Please verify your credentials.',
    );
    err.status = res.status;
    err.level = res.status === 403 ? 'warning' : 'error';
    throw err;
  }
  return data;
}

export async function logoutDeveloper() {
  await fetch('/api/auth/developer/logout', {
    method: 'POST',
    cache: 'no-store',
  });
}

export function validateDeveloperLoginForm({ email, password }) {
  const errors = {};
  if (!email || !email.trim()) {
    errors.email = 'Employee email or login ID is required.';
  }
  if (!password) {
    errors.password = 'Password is required.';
  }
  return errors;
}
