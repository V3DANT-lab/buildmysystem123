// src/auth.js
// Shared authentication helpers for BuildMySystem (simple token backend).
// - Strong password policy (client-side mirror of the server policy)
// - Centralized session guard (requireAuthed)
// - Idle session timeout (30 minutes)
// - Logout helper

import { apiLogout, apiMe, clearToken, getToken } from './api.js';

const IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes
const IDLE_CHECK_INTERVAL_MS = 60 * 1000; // 1 minute
const LAST_ACTIVITY_KEY = 'bms_last_activity';

/**
 * Validate password strength (mirrors the server-side policy).
 * Returns { ok: boolean, message: string }.
 */
export function validatePassword(password) {
  if (typeof password !== 'string' || password.length === 0) {
    return { ok: false, message: 'Password is required.' };
  }
  if (password.length < 12) {
    return { ok: false, message: 'Password must be at least 12 characters long.' };
  }
  if (password.length > 128) {
    return { ok: false, message: 'Password cannot exceed 128 characters.' };
  }
  if (/\s/.test(password)) {
    return { ok: false, message: 'Password cannot contain spaces.' };
  }
  if (!/[A-Z]/.test(password)) {
    return { ok: false, message: 'Password must include at least one uppercase letter.' };
  }
  if (!/[a-z]/.test(password)) {
    return { ok: false, message: 'Password must include at least one lowercase letter.' };
  }
  if (!/[0-9]/.test(password)) {
    return { ok: false, message: 'Password must include at least one digit.' };
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    return { ok: false, message: 'Password must include at least one symbol.' };
  }
  return { ok: true, message: 'Password is strong.' };
}

/**
 * Validate email format. Returns true if the address is acceptable.
 */
export function isValidEmail(email) {
  if (typeof email !== 'string') return false;
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  return re.test(email.trim());
}

/**
 * Get the current user. Redirects to /login.html when not logged in
 * or when the session expired / went idle.
 *
 * @param {object} [opts]
 * @returns {Promise<{user: object}|null>}
 */
export async function requireAuthed(opts = {}) {
  const redirectTo = opts.redirectTo || '/login.html';
  const enforceIdleTimeout = opts.enforceIdleTimeout !== false;

  if (!getToken()) {
    window.location.replace(redirectTo);
    return null;
  }

  if (enforceIdleTimeout) {
    const lastActivity = Number(localStorage.getItem(LAST_ACTIVITY_KEY) || Date.now());
    if (Date.now() - lastActivity > IDLE_TIMEOUT_MS) {
      await logout(true);
      window.location.replace(redirectTo + '?reason=idle');
      return null;
    }
    localStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now()));
  }

  // Server-validated: the token must exist in the backend session store.
  try {
    const { user } = await apiMe();
    if (!user) throw new Error('No user.');
    return { user };
  } catch {
    clearToken();
    window.location.replace(redirectTo);
    return null;
  }
}

/**
 * Start the idle-timeout watcher. Call once on each protected page.
 */
export function startActivityWatcher() {
  const update = () => {
    try {
      localStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now()));
    } catch {}
  };
  const events = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];
  events.forEach((evt) => window.addEventListener(evt, update, { passive: true }));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') update();
  });

  setInterval(async () => {
    let lastActivity = Date.now();
    try {
      lastActivity = Number(localStorage.getItem(LAST_ACTIVITY_KEY) || Date.now());
    } catch {}
    if (Date.now() - lastActivity > IDLE_TIMEOUT_MS) {
      await logout(true);
      window.location.replace('/login.html?reason=idle');
    }
  }, IDLE_CHECK_INTERVAL_MS);
}

/**
 * Log out (server-side session deleted) and redirect to login.
 * @param {boolean} silent - skip the server call (already invalid).
 */
export async function logout(silent = false) {
  if (!silent) {
    try {
      await apiLogout();
    } catch (error) {
      console.error('Logout error:', error);
    }
  }
  clearToken();
  try {
    localStorage.removeItem(LAST_ACTIVITY_KEY);
  } catch {}
  window.location.replace('/login.html');
}
