// Tiny client for the BuildMySystem backend (Netlify Functions).
// Session token lives in localStorage and is sent as a Bearer header.
const BASE = '/.netlify/functions';
const TOKEN_KEY = 'bms_token';

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {}
}

export function clearToken() {
  setToken(null);
}

async function req(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  let res;
  try {
    res = await fetch(BASE + path, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Cannot reach the server. Check your connection and try again.');
  }
  let data = null;
  try {
    data = await res.json();
  } catch {}
  if (!res.ok) {
    throw new Error((data && data.error) || `Request failed (${res.status}).`);
  }
  return data || {};
}

export const apiSignup = (name, email, password) =>
  req('/auth-signup', { method: 'POST', body: { name, email, password } });

export const apiLogin = (email, password) =>
  req('/auth-login', { method: 'POST', body: { email, password } });

export const apiMe = () => req('/auth-me');

export const apiLogout = () => req('/auth-logout', { method: 'POST' });

export const apiSaveBuild = (build) =>
  req('/builds-save', { method: 'POST', body: build });

export const apiListBuilds = async () => {
  const data = await req('/builds-list');
  return data.builds || [];
};
