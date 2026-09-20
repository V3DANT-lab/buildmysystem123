// Shared backend library for BuildMySystem Netlify Functions.
// Storage: Netlify Blobs in production, local JSON files when Blobs is
// unavailable (local dev / tests). Same API either way, so the functions
// never care which backend is active.
//
// Auth: simple email + password. Passwords are scrypt-hashed (Node built-in
// crypto, no extra deps). Sessions are opaque Bearer tokens, valid 7 days.
// No email verification — this is a college demo backend.
import { getStore } from '@netlify/blobs';
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';

function fileDir() {
  // Read lazily (not at import time) so tests can point it anywhere.
  return process.env.BMS_FILE_STORE || '/tmp/bms-store';
}
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

// ---------------------------------------------------------------- storage ---
// Order of preference:
//   1. Zero-config Blobs (normal Netlify sites inject the context).
//   2. Explicit credentials via BLOBS_SITE_ID + BLOBS_TOKEN (for runtimes
//      like this one where Netlify injects no Blobs context).
//   3. Local JSON files — local dev / tests ONLY. In a Lambda runtime
//      (AWS_LAMBDA_FUNCTION_NAME set) file mode is REFUSED, because /tmp
//      diverges between isolates and silently breaks login. Loud 500 >
//      silent wrong.
let mode = null; // 'blobs' | 'file'

function explicitStore() {
  const siteID = process.env.BLOBS_SITE_ID;
  const token = process.env.BLOBS_TOKEN;
  if (!siteID || !token) return null;
  return getStore({ name: 'bms', siteID, token });
}

async function getMode() {
  if (mode) return mode;
  const isLambda = !!process.env.AWS_LAMBDA_FUNCTION_NAME;
  if (!isLambda) {
    // Local dev / tests: plain JSON files, always available.
    mode = 'file';
    mkdirSync(fileDir(), { recursive: true });
    return mode;
  }
  // Lambda: Blobs only — isolation makes files diverge, so file mode is
  // forbidden here (it caused cross-request 401s). Zero-config first
  // (normal sites), then explicit credentials, retried: a single cold-start
  // flake must never poison an isolate. Failure is NEVER cached — the next
  // request re-probes, and total failure is a loud 500, never silent wrong.
  const attempts = [];
  try {
    await getStore('bms').list({ limit: 1 });
    mode = 'blobs';
    return mode;
  } catch (e) {
    attempts.push(`zero-config: ${slimErr(e)}`);
  }
  if (explicitStore()) {
    for (let i = 0; i < 3; i++) {
      try {
        await explicitStore().list({ limit: 1 });
        mode = 'blobs-explicit';
        return mode;
      } catch (e) {
        attempts.push(`explicit try${i + 1}: ${slimErr(e)}`);
        await new Promise((r) => setTimeout(r, 200 * (i + 1)));
      }
    }
  }
  throw new Error(`Storage unavailable: ${attempts.join(' | ')}`);
}

function slimErr(e) {
  return String((e && e.message) || e).slice(0, 160);
}

// True for BOTH Blobs modes. (An old version checked === 'blobs' only,
// which silently routed 'blobs-explicit' isolates to ephemeral files and
// broke login across requests — the exact production bug.)
function useBlobs(m) {
  return m === 'blobs' || m === 'blobs-explicit';
}

function activeStore() {
  if (mode === 'blobs-explicit') {
    const s = explicitStore();
    if (!s) throw new Error('Blobs credentials disappeared.');
    return s;
  }
  return getStore('bms');
}

function filePath(key) {
  return join(fileDir(), ...key.split('/')) + '.json';
}

export async function dbGet(key) {
  if (useBlobs(await getMode())) {
    try {
      return await activeStore().get(key, { type: 'json' });
    } catch {
      return null;
    }
  }
  const p = filePath(key);
  if (!existsSync(p)) return null;
  try {
    return JSON.parse(readFileSync(p, 'utf8'));
  } catch {
    return null;
  }
}

export async function dbSet(key, value) {
  if (useBlobs(await getMode())) {
    await activeStore().setJSON(key, value);
    return;
  }
  const p = filePath(key);
  mkdirSync(join(p, '..'), { recursive: true });
  writeFileSync(p, JSON.stringify(value));
}

export async function dbDelete(key) {
  if (useBlobs(await getMode())) {
    try {
      await activeStore().delete(key);
    } catch {}
    return;
  }
  const p = filePath(key);
  if (existsSync(p)) unlinkSync(p);
}

export async function dbList(prefix) {
  if (useBlobs(await getMode())) {
    const out = [];
    let cursor;
    do {
      const page = await activeStore().list({ prefix, cursor });
      for (const b of page.blobs || []) out.push(b.key);
      cursor = page.next_cursor;
    } while (cursor);
    return out;
  }
  const dir = join(fileDir(), ...prefix.split('/'));
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => prefix + f.slice(0, -5));
}

// For tests only: force file mode + reset it.
export function __testReset(dir) {
  mode = 'file';
  process.env.BMS_FILE_STORE = dir;
  mkdirSync(dir, { recursive: true });
}

// ------------------------------------------------------------------ crypto ---
export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  try {
    const [salt, hash] = String(stored).split(':');
    if (!salt || !hash) return false;
    const check = scryptSync(password, salt, 64);
    const expected = Buffer.from(hash, 'hex');
    return check.length === expected.length && timingSafeEqual(check, expected);
  } catch {
    return false;
  }
}

export function newId() {
  return randomBytes(16).toString('hex');
}

// --------------------------------------------------------------- validation ---
export function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

// Same 12-char strong policy the client enforces. Server re-checks so the
// API can never be bypassed with a weak password via curl.
export function validatePassword(password) {
  if (typeof password !== 'string' || !password) return 'Password is required.';
  if (password.length < 12) return 'Password must be at least 12 characters long.';
  if (password.length > 128) return 'Password cannot exceed 128 characters.';
  if (/\s/.test(password)) return 'Password cannot contain spaces.';
  if (!/[A-Z]/.test(password)) return 'Password must include at least one uppercase letter.';
  if (!/[a-z]/.test(password)) return 'Password must include at least one lowercase letter.';
  if (!/[0-9]/.test(password)) return 'Password must include at least one digit.';
  if (!/[^A-Za-z0-9]/.test(password)) return 'Password must include at least one symbol.';
  return null;
}

export function normalizeEmail(email) {
  return email.trim().toLowerCase();
}

export function userKey(email) {
  const digest = createHash('sha256').update(normalizeEmail(email)).digest('hex');
  return `users/${digest}`;
}

export function validateBuild({ name, components }) {
  if (!Array.isArray(components) || components.length !== 15) {
    return 'A build must contain exactly 15 components.';
  }
  if (components.some((c) => typeof c !== 'string' || !c.trim())) {
    return 'Component names must be non-empty strings.';
  }
  if (name !== undefined && (typeof name !== 'string' || !name.trim() || name.trim().length > 120)) {
    return 'Build name must be 1–120 characters.';
  }
  return null;
}

// ---------------------------------------------------------------- sessions ---
export async function createSession(email) {
  const token = newId() + newId(); // 256-bit opaque token
  await dbSet(`sessions/${token}`, { email: normalizeEmail(email), createdAt: Date.now() });
  return token;
}

export async function getSessionEmail(token) {
  if (!token) return null;
  const s = await dbGet(`sessions/${token}`);
  if (!s || typeof s.email !== 'string') return null;
  if (Date.now() - (s.createdAt || 0) > SESSION_TTL_MS) {
    await dbDelete(`sessions/${token}`);
    return null;
  }
  return s.email;
}

export async function deleteSession(token) {
  if (token) await dbDelete(`sessions/${token}`);
}

export function readBearer(event) {
  const h = event.headers || {};
  const auth = h.authorization || h.Authorization || '';
  return auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
}

// ------------------------------------------------------------------ http -----
export function json(statusCode, payload) {
  return {
    statusCode,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    body: JSON.stringify(payload),
  };
}

export function readJson(event) {
  try {
    return JSON.parse(event.body || '{}');
  } catch {
    return null;
  }
}
