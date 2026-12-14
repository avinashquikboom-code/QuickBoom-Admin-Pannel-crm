'use client';

import * as React from 'react';
import { useAuthStore } from '../../../lib/store';
import { readSession } from './admin-session';

// Strict Super Admin check for settings that hold credentials.
//
// Do not use `isSuperAdmin` from admin-profile.js for this: it also returns true for
// `ADMIN` and for any user without a `customerId`. The backend only treats the
// `SUPER_ADMIN` role as top level (`isUserSuperAdmin`), so this check matches it.
// The backend still enforces the rule with a 403; this only decides what the UI shows.

const roleKey = (value) => String(value ?? '').trim().toUpperCase().replace(/[\s-]+/g, '_');

// A role can be a string ('SUPER_ADMIN', 'Super Admin') or an object ({ type, name }).
function roleKeys(role) {
  if (role && typeof role === 'object') return [roleKey(role.type), roleKey(role.name)];
  return [roleKey(role)];
}

export function isStrictSuperAdmin(user) {
  if (!user || typeof user !== 'object') return false;

  const roles = Array.isArray(user.roles) ? user.roles.flatMap(roleKeys) : [];
  if (roles.includes('SUPER_ADMIN')) return true;
  // admin-login.js stores `role: 'SUPER_ADMIN'` for a raw `ADMIN` user but keeps the raw
  // value in `roles`, so an ADMIN-only roles list means this is not a Super Admin.
  if (roles.includes('ADMIN')) return false;

  return [...roleKeys(user.role), ...roleKeys(user.roleType)].includes('SUPER_ADMIN');
}

// Reads the signed-in user the same way the rest of the admin does: the persisted auth
// store first, then the admin session in browser storage. `ready` is false on the server
// and on the first client render, so callers can avoid flashing the wrong state.
export function useSuperAdminAccess() {
  const storeUser = useAuthStore((state) => state.user);
  const [ready, setReady] = React.useState(false);
  const [sessionUser, setSessionUser] = React.useState(null);

  React.useEffect(() => {
    const sync = () => setSessionUser(readSession()?.user ?? null);
    sync();
    setReady(true);
    window.addEventListener('qb-admin-profile-updated', sync);
    window.addEventListener('qb-admin-session-cleared', sync);
    return () => {
      window.removeEventListener('qb-admin-profile-updated', sync);
      window.removeEventListener('qb-admin-session-cleared', sync);
    };
  }, []);

  const user = storeUser || sessionUser;
  return { ready, user, isSuperAdmin: ready && isStrictSuperAdmin(user) };
}
