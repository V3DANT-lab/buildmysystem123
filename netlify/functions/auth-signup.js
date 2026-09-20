// POST /.netlify/functions/auth-signup  { name?, email, password }
// Creates the account and returns a session token. No email verification.
import {
  createSession,
  dbGet,
  dbSet,
  hashPassword,
  isValidEmail,
  json,
  normalizeEmail,
  readJson,
  userKey,
  validatePassword,
} from './_lib.js';

export async function handler(event) {
  if (event.httpMethod !== 'POST') {
    return json(405, { error: 'Method Not Allowed' });
  }
  const body = readJson(event);
  if (!body) return json(400, { error: 'Invalid JSON body.' });

  const email = typeof body.email === 'string' ? body.email : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const name = typeof body.name === 'string' && body.name.trim()
    ? body.name.trim().slice(0, 80)
    : email.split('@')[0] || 'User';

  if (!isValidEmail(email)) return json(400, { error: 'Please enter a valid email address.' });
  const pwError = validatePassword(password);
  if (pwError) return json(400, { error: pwError });

  if (await dbGet(userKey(email))) {
    return json(409, { error: 'An account with this email already exists. Please log in.' });
  }

  await dbSet(userKey(email), {
    name,
    email: normalizeEmail(email),
    pass: hashPassword(password),
    createdAt: Date.now(),
  });
  const token = await createSession(email);
  return json(200, { token, user: { name, email: normalizeEmail(email) } });
}
