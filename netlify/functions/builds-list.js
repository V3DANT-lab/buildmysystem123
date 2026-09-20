// GET /.netlify/functions/builds-list  (Authorization: Bearer <token>)
import { dbGet, dbList, getSessionEmail, json, readBearer } from './_lib.js';

export async function handler(event) {
  if (event.httpMethod !== 'GET') {
    return json(405, { error: 'Method Not Allowed' });
  }
  const email = await getSessionEmail(readBearer(event));
  if (!email) return json(401, { error: 'Please log in and try again.' });

  const keys = await dbList(`builds/${email}/`);
  const builds = [];
  for (const key of keys) {
    const b = await dbGet(key);
    if (b && b.id) builds.push(b);
  }
  builds.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  return json(200, { builds });
}
