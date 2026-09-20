// POST /.netlify/functions/auth-login  { email, password }
import {
  createSession,
  dbGet,
  json,
  normalizeEmail,
  readJson,
  userKey,
  verifyPassword,
} from './_lib.js';

export async function handler(event) {
  if (event.httpMethod !== 'POST') {
    return json(405, { error: 'Method Not Allowed' });
  }
  const body = readJson(event);
  if (!body) return json(400, { error: 'Invalid JSON body.' });

  const email = typeof body.email === 'string' ? body.email : '';
  const password = typeof body.password === 'string' ? body.password : '';
  if (!email || !password) {
    return json(400, { error: 'Email and password are required.' });
  }

  const user = await dbGet(userKey(email));
  // Same message either way: never reveal whether the email exists.
  if (!user || !verifyPassword(password, user.pass)) {
    return json(401, { error: 'Invalid login credentials. Check the email and password — or create an account first.' });
  }
  const token = await createSession(email);
  return json(200, { token, user: { name: user.name, email: user.email } });
}
