# BuildMySystem

AI-assisted PC builder using Vite, Netlify Functions + Netlify Blobs, and Groq.
No external database, no accounts to create anywhere: auth and storage run
on the same Netlify site.

## What this version fixes

- **Simple authentication**: email + password with scrypt hashing, opaque
  session tokens (7 days), 12+ char strong-password policy enforced on both
  client (`src/auth.js`) and server (`netlify/functions/_lib.js`).
- **Auth guard on every page**: `dashboard.html`, `specs.html`, `tutorial.html`, `save.html`, and `compare.html` all redirect to `/login.html` when no valid session exists.
- **3D models visible**: `specs.html` CSP whitelists `blob:` in `connect-src` and `worker-src` for `<model-viewer>`; `specs.js` retries on load failure and shows a fallback panel.
- **No-email flow**: signup logs you straight in — no confirmation emails, no redirect URLs, no dashboard toggles.

## Authentication

Email/password only. Passwords never touch the client in plain form beyond
the login form itself: they are scrypt-hashed server-side and only an opaque
Bearer token is stored in the browser (`localStorage`).

## Backend (Netlify Functions + Blobs)

| Endpoint | Purpose |
|---|---|
| `POST auth-signup` | Create account → `{ token, user }` |
| `POST auth-login` | Log in → `{ token, user }` |
| `GET auth-me` | Page-guard check → `{ user }` or 401 |
| `POST auth-logout` | Delete server session |
| `POST builds-save` | Save a 15-component build (validated) |
| `GET builds-list` | List your builds, newest first |
| `POST groq` | Generate 15 component names (login required) |

Storage layout in the `bms` Blobs store: `users/<sha256(email)>`,
`sessions/<token>`, `builds/<email>/<id>`. If the runtime provides no Blobs
context, the backend uses `BLOBS_SITE_ID` + `BLOBS_TOKEN` (a Netlify personal
access token, server-side only). Locally (no Blobs credentials and not in
Lambda) the same code falls back to JSON files under `/tmp/bms-store`, so
the full flow is testable with zero cloud setup. File mode is hard-refused
inside Lambda to avoid silent cross-isolate divergence.

First user to sign up is just a user — there are no admins in this build.
To start over, delete the Blobs store (or `/tmp/bms-store` locally).

## Groq / Netlify

Set `GROQ_API_KEY` and `GROQ_MODEL` as Netlify environment variables (Functions scope is enough). Do NOT put them in client-side code. The Groq function is login-protected: the frontend sends the session token and the function verifies it against the session store — anonymous calls get 401 before any quota is spent. Nothing else needs configuring: no redirect URLs, no providers, no SQL.

## 3D models

The GLB files live in `public/assets/` so Vite/Netlify serves them in production. `specs.html` uses `<model-viewer>` with:

- tight bounds + automatic camera framing,
- explicit `camera-orbit`, `field-of-view`, and `shadow-intensity`,
- `blob:` and `worker-src` whitelisted in the page CSP so the WebGL worker & blob textures load correctly,
- a one-shot retry on `error`, then a fallback panel.

## AI model vs 3D model behavior

- Groq generates the **15 component / specification names** shown on `specs.html`.
- The **3D models are fixed local `.glb` assets** and are not generated or replaced by Groq.
- The same 15 component positions and model mappings are preserved.

## Development

```bash
npm install
cp .env.example .env     # then fill in real values
npm run dev              # Vite on http://localhost:5173
```

## Netlify

```bash
npm run build            # outputs to dist/
```

`netlify.toml` already wires up the functions and the SPA fallback. Add `GROQ_API_KEY` and `GROQ_MODEL` in Netlify environment variables — that's the entire backend config.
