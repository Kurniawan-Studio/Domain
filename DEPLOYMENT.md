# Deployment guide: GitHub, Vercel, Rust, and Neon

## Architecture

- **Frontend:** Vite + TypeScript, deployed as static assets by Vercel.
- **Backend:** Rust using Axum and Vercel's official Rust runtime.
- **Database:** Neon Postgres using `sqlx` and a pooled `DATABASE_URL`.
- **API routes:** `/api/health` and `/api/config` are implemented by Rust functions in `api/`.

The frontend uses same-origin `/api/*` requests in production. During local development, Vite proxies `/api` to the Rust server at `http://127.0.0.1:8787`.

Security headers are configured in two places and must stay consistent:

- `vercel.json` → CSP and hardening headers for the static frontend.
- `backend/src/security.rs` → headers, per-IP rate limit, body limit, and timeout for every API response.

## 0. Verify locally before publishing

```bash
npm ci
npm run verify          # tsc + 74 frontend tests + cargo check + 13 backend tests
npm run build           # produces dist/
cargo fmt --all -- --check
cargo clippy --all-targets -- -D warnings
```

All of the above must exit 0. CI (`.github/workflows/ci.yml`) runs the same gates on every push and pull request.

## 1. Prepare Neon

1. Create a Neon project in the region closest to the Vercel function region.
2. Use the **pooled** connection string for `DATABASE_URL` in the Vercel function.
3. Apply the initial schema from `backend/migrations/0001_initial.sql` using the Neon Console SQL editor or `psql`. Use the direct connection (`DATABASE_URL_UNPOOLED`) for migrations when available.
4. Never expose a connection string in a frontend environment variable (no `VITE_` prefix for secrets).

The Vercel Marketplace **Neon Postgres** integration can provision Neon and inject `DATABASE_URL` automatically. Enable preview branching if each pull request should use an isolated database branch.

## 2. Push to GitHub

Create an empty repository (no README, no `.gitignore`) on GitHub, then from this directory:

```bash
git remote add origin https://github.com/YOUR_USER/YOUR_REPO.git
git push -u origin main
```

If authentication is required, use a Personal Access Token (classic, `repo` scope) as the password, or configure the GitHub CLI first. Keep `.env`, `.env.*` (except `.env.example`), and `.vercel/` untracked — `.gitignore` already excludes them.

After the first push, CI runs automatically; both the `frontend` and `backend` jobs must pass before merging anything.

## 3. Configure Vercel

1. Import the GitHub repository at vercel.com/new (framework preset: **Vite** is detected from `vercel.json`).
2. Keep the defaults from `vercel.json`: build command `npm run build`, output directory `dist`, Rust functions `api/*.rs` with 1024 MB memory and 30 s max duration.

Add these environment variables in the Vercel project settings (Settings → Environment Variables):

| Variable | Scope | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Production + Preview | Neon pooled Postgres connection string |
| `DATABASE_URL_UNPOOLED` | Optional | Neon direct connection for migrations only |
| `AI_API_KEY` | Production + Preview | Server-only AI provider key |
| `AI_BASE_URL` | Production + Preview | Server-only AI provider base URL |
| `VITE_API_BASE_URL` | Optional | Leave empty to use the same Vercel origin |

`AI_API_KEY` and `DATABASE_URL` are read only by Rust functions and are never bundled into frontend assets.

## 4. Verify the deployment

After the first Vercel deployment:

```bash
curl https://YOUR_PROJECT.vercel.app/api/health
curl https://YOUR_PROJECT.vercel.app/api/config
curl -I https://YOUR_PROJECT.vercel.app/          # check CSP + hardening headers
```

Checklist:

- Health returns `"status":"ok"`; database status becomes `"connected"` once Neon is reachable (`"not_configured"` before environment variables are set).
- `curl -I` shows `content-security-policy`, `x-content-type-options: nosniff`, `x-frame-options: DENY`, and `strict-transport-security`.
- `curl -I https://YOUR_PROJECT.vercel.app/api/health` shows **no** `access-control-allow-origin` header (the API is same-origin only).
- Open the site on a phone: the **Preview** tab renders the default project, **Code** edits save automatically ("Saved on this device"), and Undo/Redo work.

## 5. Git workflow

- Pull requests receive Vercel preview deployments.
- Neon preview branches can be attached automatically through the Neon integration.
- Merge to the production branch after reviewing the preview, migration, and function logs.

## Troubleshooting

| Symptom | Likely cause |
| --- | --- |
| `/api/health` → 404 on Vercel | Rust function failed to build; check Vercel function logs |
| Health → `503 degraded` | `DATABASE_URL` set but unreachable; check the Neon connection pooler region |
| CSP blocks a script in production | A `VITE_`-prefixed inline script; prefer bundled assets (CSP allows `'unsafe-inline'` only for legacy reasons) |
| Rate limit 429 in local dev | Request budget exhausted (`RATE_LIMIT_REQUESTS`, default 120/min per client); restart the local server |
