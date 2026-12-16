import { useCallback, useEffect, useState } from 'react';
import { ROLES, SEED_USERS } from './authConfig';
import { apiUrl } from '../lib/apiConfig';

const USERS_KEY = 'rudra_inn_auth_users_v1';
const SESSION_KEY = 'rudra_inn_auth_session_v1';
const AUTH_CHANNEL = 'rudra_inn_auth_sync';
const API_USERS_URL = apiUrl('/api/oms/users');
const API_STREAM_URL = apiUrl('/api/oms/stream');

function loadUsers() {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // fallback to seed users
  }
  return SEED_USERS;
}

function loadSession(users) {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.id) {
        const fresh = users.find((u) => u.id === parsed.id && u.active);
        return fresh || null;
      }
    }
  } catch {
    // ignore
  }
  return null;
}

export function useAuthStore() {
  const [users, setUsers] = useState(loadUsers);
  const [currentUser, setCurrentUser] = useState(() => loadSession(loadUsers()));

  const persistUsers = useCallback((updater) => {
    setUsers((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      try {
        localStorage.setItem(USERS_KEY, JSON.stringify(next));
        fetch(API_USERS_URL, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(next),
        }).catch(() => {
          // fallback stays in localStorage
        });
        if (typeof BroadcastChannel !== 'undefined') {
          const ch = new BroadcastChannel(AUTH_CHANNEL);
          ch.postMessage({ type: 'users', users: next });
          ch.close();
        }
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const persistSession = useCallback((user) => {
    setCurrentUser(user);
    try {
      if (user) {
        localStorage.setItem(SESSION_KEY, JSON.stringify({ id: user.id }));
      } else {
        localStorage.removeItem(SESSION_KEY);
      }
      if (typeof BroadcastChannel !== 'undefined') {
        const ch = new BroadcastChannel(AUTH_CHANNEL);
        ch.postMessage({ type: 'session', userId: user ? user.id : null });
        ch.close();
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch(API_USERS_URL)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('HTTP ' + r.status))))
      .then((val) => {
        if (cancelled) return;
        if (Array.isArray(val) && val.length > 0) {
          setUsers(val);
          try {
            localStorage.setItem(USERS_KEY, JSON.stringify(val));
          } catch {
            // ignore
          }
          setCurrentUser((prev) =>
            prev ? val.find((u) => u.id === prev.id && u.active) || null : null
          );
        }
      })
      .catch(() => {
        // fallback stays in localStorage
      });

    let es = null;
    if (typeof EventSource !== 'undefined') {
      es = new EventSource(API_STREAM_URL);
      es.onmessage = (ev) => {
        try {
          const parsed = JSON.parse(ev.data);
          const val = parsed?.users;
          if (Array.isArray(val) && val.length > 0) {
            setUsers(val);
            try {
              localStorage.setItem(USERS_KEY, JSON.stringify(val));
            } catch {
              // ignore
            }
            setCurrentUser((prev) =>
              prev ? val.find((u) => u.id === prev.id && u.active) || null : null
            );
          }
        } catch {
          // ignore
        }
      };
    }

    const onStorage = (e) => {
      if (e.key === USERS_KEY && e.newValue) {
        try {
          const nextUsers = JSON.parse(e.newValue);
          setUsers(nextUsers);
          setCurrentUser((prev) =>
            prev ? nextUsers.find((u) => u.id === prev.id && u.active) || null : null
          );
        } catch {
          // ignore
        }
      }
      if (e.key === SESSION_KEY) {
        const nextUsers = loadUsers();
        setCurrentUser(loadSession(nextUsers));
      }
    };
    window.addEventListener('storage', onStorage);

    let ch = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        ch = new BroadcastChannel(AUTH_CHANNEL);
        ch.onmessage = (ev) => {
          if (ev.data?.type === 'users' && Array.isArray(ev.data.users)) {
            setUsers(ev.data.users);
            setCurrentUser((prev) =>
              prev ? ev.data.users.find((u) => u.id === prev.id && u.active) || null : null
            );
          } else if (ev.data?.type === 'session') {
            const nextUsers = loadUsers();
            const found = ev.data.userId
              ? nextUsers.find((u) => u.id === ev.data.userId && u.active) || null
              : null;
            setCurrentUser(found);
          }
        };
      } catch {
        ch = null;
      }
    }

    return () => {
      cancelled = true;
      if (es) es.close();
      window.removeEventListener('storage', onStorage);
      if (ch) ch.close();
    };
  }, []);

  const login = useCallback(
    (username, password) => {
      const cleanUser = String(username || '').trim().toLowerCase();
      const cleanPass = String(password || '');
      const match = users.find((u) => u.username.toLowerCase() === cleanUser);
      if (!match || match.password !== cleanPass) {
        return { ok: false, error: 'Invalid username or password.' };
      }
      if (!match.active) {
        return { ok: false, error: 'This profile is disabled. Contact Super Admin.' };
      }
      persistSession(match);
      return { ok: true, user: match };
    },
    [users, persistSession]
  );

  const logout = useCallback(() => {
    persistSession(null);
  }, [persistSession]);

  const addUser = useCallback(
    ({ username, password, name, role }) => {
      const clean = String(username || '').trim().toLowerCase();
      if (!clean || !password || !name) {
        return { ok: false, error: 'Name, username, and password are required.' };
      }
      if (users.some((u) => u.username.toLowerCase() === clean)) {
        return { ok: false, error: `Username "${clean}" already exists.` };
      }
      const newUser = {
        id: `usr-${Date.now()}`,
        username: clean,
        password,
        name: name.trim(),
        role: Object.values(ROLES).includes(role) ? role : ROLES.KITCHEN,
        active: true,
        isDefault: false,
      };
      persistUsers((prev) => [...prev, newUser]);
      return { ok: true, user: newUser };
    },
    [users, persistUsers]
  );

  const updateUser = useCallback(
    (id, patch) => {
      let result = { ok: true };
      persistUsers((prev) => {
        const target = prev.find((u) => u.id === id);
        if (!target) {
          result = { ok: false, error: 'User not found.' };
          return prev;
        }
        // Prevent demoting or disabling the last active super admin
        const activeSupers = prev.filter(
          (u) => u.role === ROLES.SUPER_ADMIN && u.active && u.id !== id
        );
        const willBeSuper = (patch.role ?? target.role) === ROLES.SUPER_ADMIN;
        const willBeActive = patch.active ?? target.active;
        if (target.role === ROLES.SUPER_ADMIN && activeSupers.length === 0 && (!willBeSuper || !willBeActive)) {
          result = { ok: false, error: 'At least one active Super Admin is required.' };
          return prev;
        }
        return prev.map((u) => (u.id === id ? { ...u, ...patch } : u));
      });
      if (currentUser?.id === id && result.ok) {
        const updated = { ...currentUser, ...patch };
        if (!updated.active) {
          persistSession(null);
        } else {
          persistSession(updated);
        }
      }
      return result;
    },
    [persistUsers, currentUser, persistSession]
  );

  const deleteUser = useCallback(
    (id) => {
      let result = { ok: true };
      persistUsers((prev) => {
        const target = prev.find((u) => u.id === id);
        if (!target) return prev;
        if (target.id === currentUser?.id) {
          result = { ok: false, error: 'You cannot delete the currently signed-in profile.' };
          return prev;
        }
        if (target.role === ROLES.SUPER_ADMIN) {
          const otherSupers = prev.filter((u) => u.role === ROLES.SUPER_ADMIN && u.id !== id);
          if (otherSupers.length === 0) {
            result = { ok: false, error: 'Cannot delete the last Super Admin.' };
            return prev;
          }
        }
        return prev.filter((u) => u.id !== id);
      });
      return result;
    },
    [persistUsers, currentUser]
  );

  return {
    users,
    currentUser,
    login,
    logout,
    addUser,
    updateUser,
    deleteUser,
  };
}
