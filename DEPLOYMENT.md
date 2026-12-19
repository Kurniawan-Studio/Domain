# Deployment guide: GitHub, Vercel, Rust, and Neon

## Architecture

- **Frontend:** Vite + TypeScript, deployed as static assets by Vercel.
- **Backend:** Rust using Axum and Vercel's official Rust runtime.
- **Database:** Neon Postgres using `sqlx` and a pooled `DATABASE_URL`.
- **API routes:** `/api/health` and `/api/config` are implemented by Rust functions in `api/`.

The frontend uses same-origin `/api/*` requests in production. During local development, Vite proxies `/api` to the Rust server at `http://127.0.0.1:8787`.

## 1. Prepare Neon

1. Create a Neon project in the region closest to the Vercel function region.
2. Use the **pooled** connection string for `DATABASE_URL` in the Vercel function.
3. Apply the initial schema from `backend/migrations/0001_initial.sql` using the Neon Console SQL editor or `psql`. Use the direct connection (`DATABASE_URL_UNPOOLED`) for migrations when available.
4. Do not expose the connection string in frontend environment variables.

The Vercel Marketplace **Neon Postgres** integration can provision Neon and inject `DATABASE_URL` automatically. Enable preview branching if each pull request should use an isolated database branch.

## 2. Configure the GitHub repository

1. Initialize and push this directory to a GitHub repository.
2. Keep `.env`, `.env.local`, and other secret files untracked.
3. Connect the repository to a new Vercel project.

## 3. Configure Vercel

The committed `vercel.json` sets:

- Framework: Vite
- Build command: `npm run build`
- Output directory: `dist`
- Rust function memory: 1024 MB
- Rust function timeout: 30 seconds

Add these environment variables in the Vercel project settings:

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
```

A healthy response includes `"status":"ok"`. The database status becomes `"connected"` when Neon is configured and reachable.

## 5. Git workflow

- Pull requests receive Vercel preview deployments.
- Neon preview branches can be attached automatically through the Neon integration.
- Merge to the production branch after reviewing the preview, migration, and function logs.
