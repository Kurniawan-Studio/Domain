# Domain — Platform Pembelajaran Paling Efektif

**Domain** adalah platform belajar coding yang dirancang agar *efektif beneran*: pakai **Teknik Feynman** + **Active Recall** (ambang lulus 95) + **Spaced Repetition (SM-2)** — kombinasi yang terbukti paling cepat membangun *mastery* jangka panjang.

Pendekatannya **mirip media sosial** yang bikin kamu *nge-scroll* berjam-jam, tapi diarahkan untuk belajar:
- **Micro-step & streak** → dopamin kecil tiap hari, bukan target besar yang menakutkan
- **Progress visual & feedback instan** → lihat pertumbuhan nyata, bukan "selesai course" palsu
- **Adaptive gating** → topik baru terbuka *hanya* setelah benar-benar menguasai yang sebelumnya
- **Session ringkas** → 15–25 menit, cukup untuk habit harian tanpa burnout

Tidak ada video panjang, tidak ada "tonton sampai habis", tidak ada sertifikat kosong. Hanya latihan *tulis jawaban sendiri*, *debug kode sendiri*, *ulang yang belum dikuasai* — sampai benar-benar bisa.

---

## Arsitektur (3 Bahasa, 1 Deployment, 1 Database)

| Layer | Bahasa / Runtime | Tanggung Jawab |
|-------|------------------|----------------|
| Frontend | TypeScript + Vite (Vercel) | PWA: dashboard, recall, IDE, peta jalur, tema Nyaman/Terang/Gelap |
| Core Learning Engine | Rust (Axum + SQLx, Vercel Serverless) | Active Recall grading, SM-2, review queue, knowledge graph, analytics, 218 topik |
| Auth & Platform API | TypeScript/Node.js (Vercel + `pg`) | Register/login, JWT HS256, refresh rotation, asesmen level 10 menit, admin |
| AI Learning Coach | Python (Vercel, stdlib) | Coaching formatif: grade semantik, kesiapan belajar, rencana 7 hari |
| Database | Neon PostgreSQL | 14+ tabel (users, attempts, progress, reviews, tracks, assessments, dll.) |

**Stack**: 100% gratis, **Vercel + Neon**, tanpa kartu kredit, tanpa Docker, tanpa Laravel/Go/C#/Termux/Koyeb/Render.

```
Browser (Vercel)
  ├── /api/v1/auth/*      ──► TypeScript  (api/auth.ts)
  ├── /api/v1/platform/*  ──► TypeScript  (api/platform.ts, admin only)
  ├── /api/v1/ai/*        ──► Python      (api/ai.py + backend_py/)
  └── /api/v1/*           ──► Rust        (api/learning.rs)
                                    │
                                    ▼
                            Neon PostgreSQL
```

- **Rust = satu-satunya otoritas mastery** (keyword grading deterministik + SM-2 + state machine).
- **Python = formatif saja** (umpan balik semantik, rekomendasi, rencana). Tidak pernah mengubah progres/jadwal.
- Semua endpoint learning wajib Bearer JWT valid (HS256, diverifikasi Rust + Python).

---

## Mengapa Efektif? (Ilmu di Baliknya)

### 1. Teknik Feynman (Inti Active Recall)
> "Jika kamu tidak bisa jelaskan dengan bahasa sendiri, kamu belum paham."
- Setiap topik: baca materi singkat → **tulis jawaban pakai kata sendiri** → sistem cek cakupan keyword (sinonim ID/EN) → skor 0–100.
- **Lulus ≥ 95** = bukti pemahaman, bukan hafal.

### 2. Active Recall + Spaced Repetition (SM-2)
- Recall paksa otak *retrieve* memori → penguatan synapse paling kuat.
- SM-2 jadwal ulang otomatis: `interval`, `ease factor`, `repetitions` disesuaikan performa.
- Gagal setelah *mastered* → turun ke `needs_review`, interval pendek, EF turun 0.32.
- Lulus ulang → pulih ke `mastered`.

### 3. Material-First Gate (Baca Dulu, Latihan Kemudian)
- `user_topic_views` mencatat apakah materi sudah dibuka.
- Coba recall sebelum baca → **400 error** ("Baca materi dulu").
- Menghindari ilusi kompetensi dari menebak/menyalin.

### 4. Code Practice Wajib (Non-AI Topics)
- 153 topik non-kolaborasi AI butuh latihan kode.
- Grading deterministik (test case + pattern match), ambang 95.
- Topik *completed* hanya kalau **Recall lulus DAN Code lulus**.

### 5. Desain Seperti Media Sosial (Habit Formation)
| Prinsip Sosial Media | Implementasi Domain |
|---------------------|---------------------|
| Infinite scroll → Micro-step | 1 topik = 1 langkah kecil (baca → recall → code) |
| Streak & badge | Hari beruntun, konsep dikuasai, topik selesai |
| Notifikasi dopamin | "Topik berikutnya terbuka", "Review siap", "Streak +1" |
| Algoritma personal | Jalur aktif (1 dari 4), gating progresif, review adaptif |
| FOMO positif | "Kamu 1 topik lagi selesai bab ini" |
| Dark pattern → *Light pattern* | Tidak ada manipulasi, hanya transparansi progres nyata |

### 6. Asesmen Level Server-Authoritative (10 Menit, IQ-Style)
- 16 MCQ logika/komputasi, kunci hanya di server.
- Timer 10 menit, tidak bisa keluar layar, auto-submit saat habis.
- Ambang: Basic 50, Intermediate 70, Advanced 85.
- **Tidak pernah menurunkan level**. Expired = gagal, level tetap, bisa ulang kapan saja.

---

## Fitur Utama

### Rust Core (Mastery Engine)
- Keyword grading deterministik (cakupan keyword + sinonim), state machine 6 tahap
- SM-2 lengkap: `interval_minutes`, `ease_factor`, `repetitions`, `quality`
- Review queue: `/reviews/due`, `/reviews/upcoming`
- Knowledge graph + prerequisite path: `/graph`, `/graph/path?target=...`
- Analytics: mastery rate, pass rate, avg score, streak, weak concepts, 14-day activity
- 4 jalur: **Web 42**, **Frontend 40**, **Backend 76**, **AI Engineer 60** = **218 topik**
- Progressive gating: chapter 0 selalu siap, topik terkunci = 404, cross-track = 404
- Hardening: rate limit, security headers, body limit 64 KB, timeout, JWT HS256 (tolak `alg: none`)

### TypeScript Auth & Platform
- Register, login (scrypt), refresh rotation 30 hari (transaksional `FOR UPDATE`), logout, `me`
- Sessions list + revoke, ganti password, update profil/topik/preferensi kode
- Guard level naik hanya lewat asesmen (bukan self-service)
- Forgot/reset password email (Brevo/Resend), kode 32 karakter CSPRNG, hash SHA-256, single-use, 1 jam expiry
- JWT access 15 menit, diverifikasi Rust & Python
- Admin (`ADMIN_EMAILS`): ringkasan pengguna/learning, distribusi state, top concepts, trend 14 hari
- Validasi ketat, error generik, timing-safe, max 5 refresh token aktif
- Replay token rotasi → cabut semua sesi (deteksi pencurian)
- Rate limit per IP + per email (register, login, refresh, change password)

### Python AI Coach (Formatif)
- `POST /ai/grade`: analisis semantik (cakupan keyword, panjang, struktur, contoh, strategi perbaikan)
- `POST /ai/insight`: readiness score, momentum, retention risk, weak concepts, next action, rekomendasi
- `POST /ai/plan`: rencana belajar 7 hari
- Deterministik, tanpa API key, tanpa biaya per request
- Verifikasi Bearer JWT HS256

### Frontend (PWA)
- Onboarding survei → tersimpan ke profil + goal; pilih level > Pemula → asesmen langsung
- Alur linier: **Materi → Active Recall → Code Practice** (tanpa pilihan materi-vs-jawaban)
- Menu akun: Ganti Level, toggle Belajar Kode, batalkan jalur (progres tersimpan)
- Dashboard: progres *core 3 bulan* vs *expert*, langkah berikutnya kontekstual, peta jalur dengan panduan & 2 sumber primer per bab
- Statistik, streak, staged concepts, Active Recall, antrean tinjauan, AI Coach, rencana 7 hari
- Tema: **Nyaman** (default, warm low-glare), Terang, Gelap; ukuran baca 15–22px (persist)
- Refresh token otomatis saat access token kedaluwarsa, retry sekali

---

## Endpoint Ringkas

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

---

## Environment Variables (Vercel)

| Variable | Wajib | Keterangan |
|----------|-------|------------|
| `DATABASE_URL` | ya | Neon connection string (`?sslmode=require`) |
| `JWT_SECRET` | ya | Random ≥ 32 karakter; dipakai Rust, TS, Python |
| `JWT_TTL` | tidak | Menit access token (default 15) |
| `ADMIN_EMAILS` | tidak | Email admin (koma-separated) untuk `/api/v1/platform/*` |
| `RUST_LOG` | tidak | Default `info` |

**Fail closed**: `JWT_SECRET` kosong di production → auth tolak terbit token, Rust tolak request.

---

## Deploy (100% Gratis, Tanpa Kartu)

1. **Neon**: buka SQL Editor, jalankan berurutan `migrations/000000_all_tables.sql` sampai `000006_level_assessment.sql` (semua idempoten).
2. **Vercel**: import repo GitHub ini. Framework: Vite. Tambahkan env `DATABASE_URL`, `JWT_SECRET` (wajib ≥ 32 char production), opsional `ADMIN_EMAILS`.
3. **Deploy**: Vercel otomatis deteksi Vite + Rust (`api/*.rs`) + TypeScript (`api/*.ts`) + Python (`api/*.py` + `backend_py/`).
4. Buka domain Vercel, daftar akun, mulai belajar.

Tidak ada server lain. Tidak ada Termux untuk aplikasi.

---

## Local Development (Opsional)

```bash
cp .env.example .env
npm ci
docker compose up -d          # PostgreSQL + Rust core di :8081
npx vercel dev                # frontend + auth TS + AI Python + Rust serverless
```

Atau cek cepat tanpa server:

```bash
npm run typecheck
npm run test:ts
npm run test:py
npm run build
SQLX_OFFLINE=true DATABASE_URL=postgresql://u:p@localhost/db cargo test --lib
SQLX_OFFLINE=true DATABASE_URL=postgresql://u:p@localhost/db cargo clippy --all-targets -- -D warnings
```

---

## Struktur Repo

```
backend/                  # Rust core learning engine
  src/learning/           # spaced_repetition.rs, grading.rs, graph.rs, analytics.rs
  src/app.rs              # Router Axum + verifikasi JWT HS256
  src/persistence.rs      # Repository PostgreSQL (SQLx)
api/                      # Entrypoint Vercel: health.rs, learning.rs, auth.ts, platform.ts, ai.py
backend-ts/               # Modul TypeScript: db.ts, security.ts, validation.ts, ...
backend_py/               # Modul Python: text.py, semantic.py, insights.py, auth.py
migrations/               # SQL idempoten (schema + upgrade SM-2)
src/                      # Frontend Vite/TypeScript
tests-ts/, tests-py/      # Unit test TypeScript & Python
```

---

## Live

**https://domain-neo-5128.vercel.app/**

Dibuat oleh **Neo Kurniawan Saman Raaf**.
