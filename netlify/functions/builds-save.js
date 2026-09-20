// POST /.netlify/functions/builds-save  (Authorization: Bearer <token>)
// Body: { name?, description?, prompt?, components[15] }
import {
  dbGet,
  dbSet,
  getSessionEmail,
  json,
  newId,
  readBearer,
  readJson,
  userKey,
  validateBuild,
} from './_lib.js';

export async function handler(event) {
  if (event.httpMethod !== 'POST') {
    return json(405, { error: 'Method Not Allowed' });
  }
  const email = await getSessionEmail(readBearer(event));
  if (!email) return json(401, { error: 'Please log in and try again.' });
  const user = await dbGet(userKey(email));
  if (!user) return json(401, { error: 'Account no longer exists. Please sign up again.' });

  const body = readJson(event);
  if (!body) return json(400, { error: 'Invalid JSON body.' });
  const err = validateBuild(body);
  if (err) return json(400, { error: err });

  const id = newId();
  const build = {
    id,
    name: (body.name && body.name.trim()) || `PC ${new Date().toLocaleDateString()}`,
    description: typeof body.description === 'string' ? body.description.trim().slice(0, 500) : '',
    prompt: typeof body.prompt === 'string' ? body.prompt.slice(0, 1000) : '',
    components: body.components.map((c) => c.trim()),
    createdAt: Date.now(),
  };
  await dbSet(`builds/${email}/${id}`, build);
  return json(200, { id });
}
