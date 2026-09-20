// POST /.netlify/functions/auth-logout  (Authorization: Bearer <token>)
import { deleteSession, json, readBearer } from './_lib.js';

export async function handler(event) {
  if (event.httpMethod !== 'POST') {
    return json(405, { error: 'Method Not Allowed' });
  }
  await deleteSession(readBearer(event));
  return json(200, { ok: true });
}
