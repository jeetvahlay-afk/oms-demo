import { useCallback, useEffect, useState } from 'react';
import { ROLES } from './authConfig';
import { apiUrl } from '../lib/apiConfig';

export const AUTH_SESSION_KEY = 'rudra_inn_auth_session_v2';
const AUTH_CHANNEL = 'rudra_inn_auth_sync_v2';

function loadStoredSession() {
  try {
    const raw = localStorage.getItem(AUTH_SESSION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.token && parsed.user?.id && parsed.user?.active) {
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  return { token: null, user: null };
}

export function getAuthToken() {
  return loadStoredSession().token;
}

export function useAuthStore() {
  const [session, setSession] = useState(loadStoredSession);
  const [users, setUsers] = useState([]);

  const persistSession = useCallback((nextSession) => {
    const cleanSession = nextSession?.token && nextSession?.user
      ? { token: nextSession.token, user: nextSession.user }
      : { token: null, user: null };
    setSession(cleanSession);
    try {
      if (cleanSession.token) {
        localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(cleanSession));
      } else {
        localStorage.removeItem(AUTH_SESSION_KEY);
      }
      if (typeof BroadcastChannel !== 'undefined') {
        const ch = new BroadcastChannel(AUTH_CHANNEL);
        ch.postMessage({ type: 'session', session: cleanSession });
        ch.close();
      }
    } catch {
      // ignore
    }
  }, []);

  // Verify stored token on mount
  useEffect(() => {
    if (!session.token) return;
    let cancelled = false;
    fetch(apiUrl('/api/auth/me'), {
      headers: { Authorization: `Bearer ${session.token}` },
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('expired'))))
      .then((data) => {
        if (!cancelled && data?.user) {
          persistSession({ token: session.token, user: data.user });
        }
      })
      .catch(() => {
        if (!cancelled) persistSession({ token: null, user: null });
      });
    return () => {
      cancelled = true;
    };
  }, [session.token, persistSession]);

  // Fetch users list only when signed in as Super Admin
  const refreshUsers = useCallback(async () => {
    if (!session.token || session.user?.role !== ROLES.SUPER_ADMIN) {
      setUsers([]);
      return;
    }
    try {
      const res = await fetch(apiUrl('/api/oms/users'), {
        headers: { Authorization: `Bearer ${session.token}` },
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) setUsers(data);
      }
    } catch {
      // ignore
    }
  }, [session.token, session.user?.role]);

  useEffect(() => {
    if (!session.token || session.user?.role !== ROLES.SUPER_ADMIN) {
      return;
    }
    let cancelled = false;
    fetch(apiUrl('/api/oms/users'), {
      headers: { Authorization: `Bearer ${session.token}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && Array.isArray(data)) setUsers(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [session.token, session.user?.role]);

  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === AUTH_SESSION_KEY) {
        setSession(loadStoredSession());
      }
    };
    window.addEventListener('storage', onStorage);

    let ch = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        ch = new BroadcastChannel(AUTH_CHANNEL);
        ch.onmessage = (ev) => {
          if (ev.data?.type === 'session') {
            setSession(ev.data.session || { token: null, user: null });
          }
        };
      } catch {
        ch = null;
      }
    }

    return () => {
      window.removeEventListener('storage', onStorage);
      if (ch) ch.close();
    };
  }, []);

  const login = useCallback(
    async (username, password) => {
      try {
        const res = await fetch(apiUrl('/api/auth/login'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.token || !data.user) {
          const fallbackMsg =
            res.status === 404 || res.status >= 500
              ? `Server error (${res.status}). Restart npm run dev and refresh.`
              : 'Invalid username or password.';
          return { ok: false, error: data.error || fallbackMsg };
        }
        persistSession({ token: data.token, user: data.user });
        return { ok: true, user: data.user };
      } catch {
        return { ok: false, error: 'Authentication server unreachable.' };
      }
    },
    [persistSession]
  );

  const logout = useCallback(() => {
    persistSession({ token: null, user: null });
    setUsers([]);
  }, [persistSession]);

  const addUser = useCallback(
    async ({ username, password, name, role }) => {
      try {
        const res = await fetch(apiUrl('/api/oms/users'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.token}`,
          },
          body: JSON.stringify({ username, password, name, role }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) return { ok: false, error: data.error || 'Failed to create user.' };
        await refreshUsers();
        return { ok: true, user: data.user };
      } catch {
        return { ok: false, error: 'Server unreachable.' };
      }
    },
    [session.token, refreshUsers]
  );

  const updateUser = useCallback(
    async (id, patch) => {
      try {
        const res = await fetch(apiUrl(`/api/oms/users/${encodeURIComponent(id)}`), {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.token}`,
          },
          body: JSON.stringify(patch),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) return { ok: false, error: data.error || 'Failed to update user.' };
        if (Array.isArray(data.users)) setUsers(data.users);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Server unreachable.' };
      }
    },
    [session.token]
  );

  const deleteUser = useCallback(
    async (id) => {
      try {
        const res = await fetch(apiUrl(`/api/oms/users/${encodeURIComponent(id)}`), {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${session.token}` },
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) return { ok: false, error: data.error || 'Failed to delete user.' };
        await refreshUsers();
        return { ok: true };
      } catch {
        return { ok: false, error: 'Server unreachable.' };
      }
    },
    [session.token, refreshUsers]
  );

  return {
    users,
    currentUser: session.user,
    token: session.token,
    login,
    logout,
    addUser,
    updateUser,
    deleteUser,
  };
}
