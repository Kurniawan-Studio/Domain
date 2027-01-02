# Domain — Active Recall Learning Platform

Tiga bahasa, satu deployment, satu database:

| Layer | Bahasa / Runtime | Tanggung jawab |
|-------|------------------|----------------|
| Frontend | TypeScript + Vite (Vercel) | PWA pembelajaran, dashboard, recall, peta jalur |
| Core Learning Engine | Rust (Axum + SQLx, Vercel Serverless) | Active Recall + latihan kode, SM-2 spaced repetition, review queue, knowledge graph, analytics, 218 topik lintas 4 jalur |
| Auth & Platform API | TypeScript/Node.js (Vercel Serverless + `pg`) | Register/login, JWT HS256, refresh-token rotation, session management, profile, asesmen level 10 menit, reset password via email, admin analytics |
| AI Learning Coach | Python (Vercel Serverless, stdlib) | Semantic coaching (formatif), learning readiness, rekomendasi, rencana belajar 7 hari |
| Database | Neon PostgreSQL | 14+ tabel bersama; migrasi idempoten |

**Tidak perlu Termux, Koyeb, Render, Docker, kartu kredit, atau layanan berbayar.** Semua berjalan di **Vercel + Neon** dari repo GitHub. Laravel, C#, Go, dan layanan lain sudah dihapus.

## Arsitektur

```
Browser (Vercel)
  ├── /api/v1/auth/*      ──► TypeScript  (api/auth.ts)
  ├── /api/v1/platform/*  ──► TypeScript  (api/platform.ts, admin only)
  ├── /api/v1/ai/*        ──► Python      (api/ai.py + backend_py/)
  └── /api/v1/*           ──► Rust        (api/learning.rs)
                                    │
                                    ▼
                            Neon PostgreSQL

JWT HS256 diterbitkan TypeScript, diverifikasi Rust + Python dengan JWT_SECRET yang sama.
```

- **Rust adalah satu-satunya penentu mastery** (skor keyword deterministik + transisi state + jadwal SM-2).
- **Python hanya formatif**: memberi umpan balik semantik, kesiapan belajar, dan rencana 7 hari. Tidak pernah mengubah progres atau jadwal review.
- Tidak ada fallback `?user=`; semua endpoint learning wajib Bearer JWT yang valid.

## Fitur

### Rust Core
- Keyword grading deterministik (0–100, lulus ≥ 95), state `not_started → introduced → practicing → tentative → mastered → needs_review`
- SM-2 lengkap: `interval_minutes`, `ease_factor`, `repetitions`, `last_reviewed`, `quality`
- Antrean review: `GET /reviews/due`, `GET /reviews/upcoming`
- Knowledge graph + jalur prasyarat: `GET /graph`, `GET /graph/path?target=...`
- Analytics: mastery, pass rate, rata-rata skor, streak, konsep lemah, aktivitas 14 hari
- 4 jalur (Web 42, Frontend 40, Backend 76, AI Engineer 60 = 218 topik) sesuai roadmap pengguna, dengan progressive gating
- Hardening: rate limit, security headers, body limit 64 KB, timeout, verifikasi JWT HS256 (menolak `alg: none`)

### TypeScript Auth & Platform
- Register, login (scrypt), refresh rotation 30 hari (transaksional, `FOR UPDATE`), logout, `me`
- Sessions list + revoke session, ganti password, update profil/topik/preferensi kode, guard level naik hanya lewat asesmen
- Asesmen level 10 menit (16 soal IQ-style, kunci jawaban hanya di server, satu asesmen aktif per user, layar terkunci, auto-submit saat waktu habis)
- Forgot/reset password via email dengan kode 32 karakter (Brevo/Resend), token disimpan sebagai hash dan single-use
- JWT akses 15 menit, JWT diverifikasi Rust & Python
- Admin platform (`ADMIN_EMAILS`): ringkasan pengguna/learning, distribusi state, top concepts, tren 14 hari, daftar & detail pengguna
- Validasi input ketat, error generik di production, timing-safe password check, batasi 5 refresh token aktif per pengguna
- Refresh token disimpan sebagai hash SHA-256; reuse token yang sudah dirotasi mencabut semua sesi pengguna (deteksi pencurian token)
- Rate limit login per IP + per email, register, refresh, dan ganti password (tabel `auth_rate_limits`, gagal-aman bila belum dimigrasi)
- JWT wajib `exp` + issuer `domain-api`, `alg` hanya HS256, `JWT_SECRET` minimal 32 karakter di production/preview

### Python AI Coach
- `POST /ai/grade`: analisis semantik formatif — cakupan istilah kunci (dengan sinonim Indonesia/Inggris), panjang, struktur, contoh/kode, strategi perbaikan
- `POST /ai/insight`: skor kesiapan, momentum, risiko retensi, fokus konsep lemah, aksi berikutnya, rekomendasi
- `POST /ai/plan`: rencana belajar 7 hari
- Deterministik, tanpa API key, tanpa biaya per request, data tetap di batas Vercel/Neon
- Verifikasi Bearer JWT HS256 jika `JWT_SECRET` diset

### Frontend
- Onboarding survei → tersimpan ke profil + goal; memilih level di atas Pemula saat daftar langsung membuka asesmen 10 menit
- Alur belajar linier: materi → Active Recall → latihan kode (bila aktif); tanpa pilihan materi-vs-jawaban
- Menu akun: Ganti Level, toggle Belajar Kode, batalkan jalur tanpa menghapus progres
- Dashboard: progres bab inti 3 bulan vs expert, langkah berikutnya yang kontekstual, peta jalur dengan panduan & sumber
- Dashboard: statistik, streak, jalur, peta materi, staged concepts, Active Recall, antrean tinjauan, AI Coach, rencana 7 hari
- Refresh token otomatis saat access token kedaluwarsa, retry request sekali

## Endpoint

```
GET    /api/v1/health
POST   /api/v1/auth/register
POST   /api/v1/auth/login
POST   /api/v1/auth/refresh
POST   /api/v1/auth/logout
GET    /api/v1/auth/me
GET    /api/v1/auth/sessions
POST   /api/v1/auth/revoke_session
POST   /api/v1/auth/change_password
POST   /api/v1/auth/profile
GET    /api/v1/auth/assessment
POST   /api/v1/auth/assessment/start
POST   /api/v1/auth/assessment/complete
POST   /api/v1/auth/forgot_password
POST   /api/v1/auth/reset_password
GET    /api/v1/auth/verify

GET    /api/v1/ai/health
POST   /api/v1/ai/grade
POST   /api/v1/ai/insight
POST   /api/v1/ai/plan

GET    /api/v1/platform/overview          (admin)
GET    /api/v1/platform/users             (admin)
GET    /api/v1/platform/users/{id}        (admin)

GET    /api/v1/tracks
GET    /api/v1/tracks/{track}
POST   /api/v1/tracks/{track}/select
GET    /api/v1/tracks/{track}/topics/{topic}
POST   /api/v1/tracks/{track}/topics/{topic}/code-attempts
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

## Environment Variables (Vercel)

Cukup isi di **Vercel → Project Settings → Environment Variables**:

| Variable | Wajib | Keterangan |
|----------|-------|------------|
| `DATABASE_URL` | ya | Connection string Neon (`?sslmode=require`) |
| `JWT_SECRET` | ya | String acak ≥ 32 karakter; dipakai Rust, TypeScript, Python |
| `JWT_TTL` | tidak | Menit masa berlaku access token (default 15) |
| `ADMIN_EMAILS` | tidak | Email admin, pisahkan koma, untuk `/api/v1/platform/*` |
| `RUST_LOG` | tidak | Default `info` |

Jika `JWT_SECRET` kosong di production, auth TypeScript menolak menerbitkan token dan Rust menolak request (fail closed). Tidak ada `APP_KEY`, `RUST_API_URL`, `CORS_ALLOWED_ORIGINS`, atau env Laravel lain yang diperlukan.

## Deploy (100% Gratis, Tanpa Kartu)

1. **Neon** — buka SQL Editor, jalankan berurutan file di `migrations/` (`000000_all_tables.sql` sampai `000006_level_assessment.sql`). Semua migrasi idempoten dan tidak mengaktifkan migrasi otomatis saat cold start.
2. **Vercel** — import repo GitHub ini. Framework: Vite. Tambahkan env `DATABASE_URL`, `JWT_SECRET` (wajib ≥ 32 karakter di production/preview), opsional `ADMIN_EMAILS`.
   Untuk database lama, jalankan juga `migrations/000003_topic_views.sql`, `migrations/000004_password_reset.sql`, `migrations/000005_code_practice.sql`, dan `migrations/000006_level_assessment.sql` (semua idempoten).
3. **Deploy** — Vercel otomatis mendeteksi frontend Vite, fungsi Rust (`api/*.rs`), TypeScript (`api/*.ts`), dan Python (`api/*.py` + `backend_py/`).
4. Buka domain Vercel, daftar akun, selesai.

Tidak ada server lain yang perlu disewa. Tidak ada Termux yang dipakai aplikasi.

## Local Development (opsional)

```bash
cp .env.example .env
npm ci
docker compose up -d          # PostgreSQL + Rust core di :8081
npx vercel dev                # frontend + auth TS + AI Python + Rust serverless
```

Atau untuk pengecekan cepat tanpa server:

```bash
npm run typecheck
npm run test:ts
npm run test:py
npm run build
SQLX_OFFLINE=true DATABASE_URL=postgresql://u:p@localhost/db cargo test --lib
SQLX_OFFLINE=true DATABASE_URL=postgresql://u:p@localhost/db cargo clippy --all-targets -- -D warnings
```

## Struktur

```
backend/                  # Rust core learning engine
  src/learning/           # spaced_repetition.rs, grading.rs, graph.rs, analytics.rs
  src/app.rs              # Router Axum + verifikasi JWT HS256
  src/persistence.rs      # Repository PostgreSQL (SQLx)
api/                      # Entrypoint Vercel: health.rs, learning.rs, auth.ts, platform.ts, ai.py
backend-ts/               # Modul TypeScript: db.ts, security.ts, validation.ts
backend_py/               # Modul Python: text.py, semantic.py, insights.py, auth.py
migrations/               # SQL idempoten (schema + upgrade SM-2)
src/                      # Frontend Vite/TypeScript
tests-ts/, tests-py/      # Unit test TypeScript & Python
```
