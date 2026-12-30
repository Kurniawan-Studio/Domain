# Domain — Active Recall Learning Platform

Dua backend, satu database, 100% cloud, tanpa Termux:

| Layer | Teknologi | Tanggung jawab |
|-------|-----------|----------------|
| Frontend | Vercel + Vite (TypeScript) | PWA pembelajaran |
| Core Learning Engine | Rust (Axum, SQLx) | Active Recall grading, SM-2 spaced repetition, review queue, knowledge graph, analytics |
| Platform & Auth API | Laravel 11 (PHP 8.3) | JWT auth + refresh rotation, rate limit, security headers, proxy terautentikasi ke Rust |
| Database | Neon PostgreSQL | 6 tabel bersama (`users`, `refresh_tokens`, `user_concept_progress`, `user_attempts`, `user_goals`, `user_tracks`) |

Tidak ada C#/gateway/Redis/Elasticsearch yang diperlukan.

## Arsitektur

```
Frontend (Vercel)
   ├── /api/v1/auth/*  ──► Laravel API (auth: login, register, refresh, logout, me)
   └── /api/v1/*       ──► Rust Core API (learning engine)
                                ▲
Laravel learning routes ────────┘ (proxy dengan Bearer JWT)

Semua menulis ke Neon PostgreSQL yang sama.
```

JWT Secret dipakai bersama: Laravel menerbitkan token HS256, Rust memverifikasi token yang sama dan mengambil `sub` sebagai user id.

## Fitur

### Rust Core
- Keyword-based deterministic grading (skor 0–100, lulus ≥ 60)
- Mastery state: `not_started → introduced → practicing → tentative → mastered → needs_review`
- SM-2: `interval_minutes`, `ease_factor`, `repetitions`, `last_reviewed`
- Review queue: `GET /api/v1/reviews/due`, `GET /api/v1/reviews/upcoming`
- Knowledge graph: `GET /api/v1/graph`, `GET /api/v1/graph/path?target=...`
- Analytics: mastery rate, pass rate, average score, streak, weak concepts, activity 14 hari
- Tracks & progressive gating (Web Developer & Frontend Developer, 82 topik)
- Security: rate limiting, security headers, request body limit, timeout

### Laravel Platform API
- Register, login, refresh token rotation (30 hari), logout, me
- Password bcrypt (`password_hash`), JWT HS256 (15 menit), blacklist
- Rate limit auth (15/menit) dan API (120/menit)
- CORS + security headers + trusted proxies
- Semua endpoint learning meneruskan JWT ke Rust (single source of truth)

## Endpoint Utama

```
GET    /api/v1/health                 # Rust & Laravel health
POST   /api/v1/auth/register          # Laravel
POST   /api/v1/auth/login             # Laravel
POST   /api/v1/auth/refresh           # Laravel
POST   /api/v1/auth/logout            # Laravel (Bearer)
GET    /api/v1/auth/me                # Laravel (Bearer)

GET    /api/v1/tracks
GET    /api/v1/tracks/{track}
POST   /api/v1/tracks/{track}/select
GET    /api/v1/tracks/{track}/topics/{topic}
GET    /api/v1/concepts
GET    /api/v1/concepts/{id}
POST   /api/v1/concepts/{id}/introduce
POST   /api/v1/concepts/{id}/attempts
POST   /api/v1/goal
GET    /api/v1/progress
GET    /api/v1/reviews/due
GET    /api/v1/reviews/upcoming
GET    /api/v1/analytics
GET    /api/v1/graph
GET    /api/v1/graph/path?target={concept_id}
```

## Environment Variables

### Laravel (Koyeb / Docker host)
```
DATABASE_URL=postgresql://user:pass@ep-xxx.region.aws.neon.tech/domain?sslmode=require
DB_SSLMODE=require
JWT_SECRET=<secret bersama, minimal 32 karakter>
JWT_TTL=15
JWT_BLACKLIST_ENABLED=true
RUST_API_URL=https://<domain-vercel-kamu>      # atau URL Rust publik
CORS_ALLOWED_ORIGINS=https://<domain-vercel-kamu>
RUN_MIGRATIONS=true
```
`APP_KEY` dibuat otomatis saat container start jika tidak diisi.

### Vercel (frontend + Rust serverless functions)
```
DATABASE_URL=<Neon connection string>
JWT_SECRET=<sama dengan Laravel>
VITE_AUTH_URL=https://<laravel-koyeb-domain>
JWT_TTL=15
```
`VITE_API_URL` boleh kosong (Rust dipanggil same-origin lewat `/api/v1`).

### Lokal (opsional)
```bash
cp .env.example .env
docker compose up -d
# Rust:    http://localhost:8081
# Laravel: http://localhost:8082
```

## Deploy 100% Cloud (tanpa Termux, tanpa kartu kredit)

1. **Neon** — jalankan `migrations/000000_all_tables.sql` di SQL Editor (sudah mencakup kolom SM-2). Laravel juga menjalankan migration idempoten saat start (`RUN_MIGRATIONS=true`).
2. **Vercel** — import repo GitHub. Framework Vite. Tambahkan env `DATABASE_URL`, `JWT_SECRET`, `VITE_AUTH_URL`. Frontend + fungsi Rust (`api/health.rs`, `api/learning.rs`) langsung deploy.
3. **Laravel** — deploy folder `laravel/` (Dockerfile sudah siap) ke host Docker gratis seperti Koyeb. Tambahkan env di atas; `RUST_API_URL` arahkan ke domain Vercel kamu (rewrite `/api/v1/*` ke fungsi Rust) atau ke URL Rust lain.
4. Push ke `main` → semua auto-deploy.

> Termux tidak dipakai sama sekali oleh aplikasi. Semua berjalan di cloud dari GitHub.

## Struktur

```
backend/                  # Rust core learning engine
  src/domain.rs           # Model + Quality SM-2
  src/learning.rs         # Engine + catalog + gating
  src/learning/spaced_repetition.rs
  src/learning/grading.rs
  src/learning/graph.rs
  src/learning/analytics.rs
  src/persistence.rs      # Repository PostgreSQL
  src/app.rs              # Router Axum + verifikasi JWT
  src/security.rs         # Rate limit + hardening
api/                      # Entrypoint Vercel serverless (Rust)
laravel/                  # Laravel 11 auth & platform API
migrations/               # Migration Neon idempoten
src/                      # Frontend Vite/TypeScript
docker-compose.yml        # Dev lokal
```
