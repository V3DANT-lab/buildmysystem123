// GET /.netlify/functions/auth-me  (Authorization: Bearer <token>)
// Returns the logged-in user or 401. Used as the page guard backend.
import { dbGet, getSessionEmail, json, readBearer, userKey } from './_lib.js';

export async function handler(event) {
  if (event.httpMethod !== 'GET') {
    return json(405, { error: 'Method Not Allowed' });
  }
  const email = await getSessionEmail(readBearer(event));
  if (!email) return json(401, { error: 'Not logged in. Please log in.' });
  const user = await dbGet(userKey(email));
  if (!user) return json(401, { error: 'Account no longer exists. Please sign up again.' });
  return json(200, { user: { name: user.name, email: user.email } });
}
