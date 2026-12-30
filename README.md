# Domain — Multi-Language Learning Platform

Platform pembelajaran Web Developer dengan **Active Recall** + **Spaced Repetition**.

Backend tersedia dalam 3 bahasa: **Rust (Primary)**, **C#**, **Laravel PHP** — semua berbagi database PostgreSQL yang sama.

## 🏗️ Arsitektur

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                            Frontend (Vanilla TS)                            │
│  Landing → Topic → Level → Login → Dashboard → Recall/Map                   │
└────────────────────────────────────────┬────────────────────────────────────┘
                                         │
                                         ▼
                    ┌─────────────────────────────────────────┐
                    │         API Gateway (YARP) :8080        │
                    │  Auth • Rate Limit • Routing • Security │
                    └─────────────────────────────────────────┘
                                         │
        ┌────────────────────────────────┼────────────────────────────────┐
        ▼                                ▼                                ▼
┌───────────────────┐          ┌───────────────────┐          ┌───────────────────┐
│      Rust         │          │        C#         │          │      Laravel      │
│      Axum         │          │     ASP.NET       │          │       PHP         │
│  Core Learning    │          │  AI • Realtime    │          │  Auth • Admin     │
│  Engine           │          │  Jobs • Search    │          │  Curriculum       │
│  :8081 (internal) │          │  Integrations     │          │  :8083 (internal) │
└────────┬──────────┘          └────────┬──────────┘          └────────┬──────────┘
         │                               │                               │
         └───────────────────────────────┼───────────────────────────────┘
                                         ▼
                    ┌─────────────────────────────────────────┐
                    │            Shared Infrastructure         │
                    │  PostgreSQL • Redis • Elasticsearch      │
                    │  Meilisearch • MinIO (optional)          │
                    └─────────────────────────────────────────┘
```

### Tanggung Jawab per Backend

| Backend | Tanggung Jawab Utama | Port Internal |
|---------|---------------------|---------------|
| **Rust (Axum)** | Core Learning Engine: Grading, Spaced Repetition, Mind Map, Progress | 8081 |
| **C# (ASP.NET)** | AI Semantic Grading, SignalR Realtime, Hangfire Jobs, Integrations (GitHub/Vercel/Slack), Elasticsearch/Meilisearch | 8082 |
| **Laravel (PHP)** | Authentication, User Profiles, Admin Dashboard, Curriculum Management | 8083 |

**Semua backend:**
- API identik (`/api/v1/*`) di-belakang gateway
- Database schema identik (shared PostgreSQL)
- JWT auth dengan refresh token rotation
- Rate limiting (120 req/min default)
- Security headers ketat (CSP, HSTS, COOP, CORP, Permissions-Policy)
- Grading keyword-deterministik (sama di ketiga backend)

## 🚀 Quick Start

### Prasyarat
- Docker & Docker Compose
- PostgreSQL (atau gunakan Neon cloud)

### 1. Clone & Setup
```bash
git clone https://github.com/Kurniawan-Studio/Domain.git
cd Domain
cp .env.example .env
# Edit .env dengan password & JWT secret Anda
```

### 2. Generate JWT Secrets
```bash
# Generate secrets (min 32 chars each)
openssl rand -base64 32  # JWT_SECRET (shared)
openssl rand -base64 32  # ENCRYPTION_KEY (32 bytes base64)
openssl rand -base64 16  # ENCRYPTION_IV (16 bytes base64)
openssl rand -base64 32  # MEILI_MASTER_KEY
```

### 3. External API Keys (Optional)
```bash
# AI Grading
AI_API_KEY=sk-...
AI_BASE_URL=https://api.openai.com/v1

# GitHub Integration
GITHUB_APP_ID=12345
GITHUB_PRIVATE_KEY="-----BEGIN RSA PRIVATE KEY-----..."
GITHUB_WEBHOOK_SECRET=...
GITHUB_CLIENT_ID=...
GITHUB_CLIENT_SECRET=...

# Vercel Integration
VERCEL_CLIENT_ID=...
VERCEL_CLIENT_SECRET=...

# Slack Integration
SLACK_CLIENT_ID=...
SLACK_CLIENT_SECRET=...

# Encryption (for OAuth tokens)
ENCRYPTION_KEY=...  # 32 bytes base64
ENCRYPTION_IV=...   # 16 bytes base64
```

### 4. Jalankan dengan Docker Compose
```bash
# Semua service (Gateway + Rust + C# + Laravel + Postgres + Redis + ES + Meili)
docker compose up -d

# Hanya core (Gateway + Rust + Postgres + Redis)
docker compose up -d gateway rust-api postgres redis

# Development dengan frontend Vite
docker compose --profile dev up -d
```

### 5. Akses
| Service | URL | Deskripsi |
|---------|-----|-----------|
| Frontend | http://localhost:5173 | Vite dev server |
| **API Gateway** | http://localhost:8080 | **Single entry point** |
| Rust API | (internal) | Core Learning Engine |
| C# API | (internal) | AI, Realtime, Jobs, Search |
| Laravel API | (internal) | Auth, Admin, Curriculum |
| PostgreSQL | localhost:5432 | Database |
| Redis | localhost:6379 | Cache, SignalR, Hangfire |
| Elasticsearch | localhost:9200 | Search engine |
| Meilisearch | localhost:7700 | Lightweight search |
| Hangfire Dashboard | http://localhost:8080/hangfire | Job monitoring |
| Swagger (Gateway) | http://localhost:8080/swagger | API docs |

**Semua API diakses via Gateway: `http://localhost:8080/api/v1/*`**

## 📚 API Endpoints

### Auth (Laravel)
```
POST /api/v1/auth/login      # Login
POST /api/v1/auth/register   # Register
POST /api/v1/auth/refresh    # Refresh access token
POST /api/v1/auth/logout     # Logout (revoke refresh token)
GET  /api/v1/auth/me         # Current user
```

### Learning Core (Rust)
```
GET  /api/v1/tracks                    # List tracks
GET  /api/v1/tracks/{track}            # Track detail (mind map)
GET  /api/v1/tracks/{track}/topics/{topic}  # Topic detail + lesson
POST /api/v1/tracks/{track}/select     # Select active track

GET  /api/v1/concepts                  # List concepts (track-scoped)
GET  /api/v1/concepts/{id}             # Concept detail
POST /api/v1/concepts/{id}/introduce   # Mark introduced
POST /api/v1/concepts/{id}/attempts    # Submit recall attempt

POST /api/v1/goal                      # Set learning goal
GET  /api/v1/progress                  # Progress summary
```

### AI Enhancement (C#)
```
POST /api/v1/ai/grade-semantic         # Semantic grading (embedding + LLM)
POST /api/v1/ai/grade-semantic-rag     # Semantic grading with RAG
POST /api/v1/ai/embeddings             # Generate embeddings
POST /api/v1/ai/rag/query              # RAG query for context
POST /api/v1/ai/rag/index              # Index concept (admin)
```

### Realtime / SignalR (C#)
```
WS   /hubs/learning                    # SignalR hub
# Events: presence, recall sessions, typing indicators, notifications
```

### Background Jobs / Hangfire (C#)
```
POST /api/v1/jobs/spaced-repetition    # Schedule review
POST /api/v1/jobs/analytics/rollup     # Trigger analytics rollup
POST /api/v1/jobs/email/digest         # Send email digests
POST /api/v1/jobs/export               # Generate reports
POST /api/v1/jobs/search/sync          # Sync search index
GET  /hangfire                         # Hangfire Dashboard
```

### Integrations (C#)
```
POST /api/v1/integrations/github/sync  # Sync GitHub repos/PRs
GET  /api/v1/integrations/github/repos # List repositories
POST /api/v1/integrations/vercel/deploy # Trigger Vercel deploy
POST /api/v1/integrations/slack/message # Send Slack message
```

### Search (C#)
```
POST /api/v1/search                    # Full-text + semantic search
POST /api/v1/search/suggestions        # Autocomplete suggestions
POST /api/v1/search/concepts           # Search concepts (track-filtered)
POST /api/v1/search/user-progress      # Search user's progress
```

### Admin / Curriculum (Laravel)
```
GET  /api/v1/admin/users               # User management
POST /api/v1/admin/curriculum          # Manage tracks/chapters/topics
GET  /api/v1/admin/analytics           # Platform analytics
```

### Health
```
GET /api/v1/health
GET /health                            # Gateway health
```

## 🗄️ Database Schema

```sql
users                    -- Pengguna (uuid, name, email, password_hash, level, topics[])
refresh_tokens           -- JWT refresh tokens dengan rotasi
user_concept_progress    -- Progress per konsep (state, attempts, passes, best_score)
user_attempts            -- Riwayat jawaban recall
user_goals               -- Tujuan belajar per user
user_tracks              -- Track aktif per user

-- C# specific tables
ai_grading_jobs          -- Queue untuk semantic grading async
embeddings               -- Vector cache (concept_id, answer_hash, vector)
signalr_connections      -- Connection mapping (user_id, connection_id, hub)
integration_accounts     -- OAuth tokens per provider (GitHub, Slack, etc.)
webhook_events           -- Incoming event log + processing status
hangfire_*               -- Job queue (auto-managed)
search_index_sync        -- Meilisearch/Elasticsearch sync cursor
analytics_rollups        -- Hourly/daily/weekly/monthly metrics
export_reports           -- Generated report tracking
scheduled_reviews        -- Spaced repetition scheduling
```

**Enum `knowledge_state`:** `not_started` → `introduced` → `practicing` → `tentative` → `mastered` / `needs_review`

## 🎯 Grading Logic (Deterministik - Sama di 3 Backend)

```python
# Keyword-based grading (Rust, C#, Laravel identical)
keywords = ["dns", "request", "response", "http", "https", "server", "browser"]
score = (matched_keywords / total_keywords) * 100
passed = score >= 60

# Mastery: 2x pass dengan best_score >= 70
state_transitions:
  passed + passes>=2 + best>=70 → mastered
  passed                      → tentative
  failed + mastered           → needs_review
  failed                      → practicing
```

### AI Semantic Grading Enhancement (C# Only)
```
User submit recall (via Rust API)
         │
         ▼
Rust: keyword grading (60%+ pass) ──► Tentative/Mastered
         │
         ├─► If score 40-59 (gray zone) ──► Enqueue ke C# /ai/grade-semantic
         │                                    │
         │                                    ▼
         │                          C#: Embedding similarity + LLM judge
         │                                    │
         │                                    ▼
         │                          Return: { passed, confidence, feedback }
         │                                    │
         └────────────────────────────────────┘
                              │
                              ▼
                      Rust update state (final authority)
```

## 🔧 Development

### Frontend Only
```bash
npm install
npm run dev
# Proxy ke http://localhost:8080 (Gateway)
```

### Rust Backend
```bash
cd Domain
cargo run --bin learning
# Atau: cargo run --bin local_server
```

### C# Backend
```bash
cd csharp/Domain.Api
dotnet restore
dotnet run
# Swagger: http://localhost:8082/swagger
```

### Laravel Backend
```bash
cd laravel
composer install
cp .env.example .env
php artisan key:generate
php artisan jwt:secret
php artisan migrate
php artisan serve --port=8083
```

### Run C# Solution
```bash
cd csharp
dotnet restore
dotnet build
dotnet run --project Domain.Api.Gateway
```

## 🧪 Testing

```bash
# Rust
cargo test

# C#
cd csharp && dotnet test

# Laravel
cd laravel && ./vendor/bin/pest
```

## 📦 Production Deployment

### Environment Variables (Production)
```env
# Database (Neon recommended)
DATABASE_URL=postgresql://user:pass@ep-xxx.aws.neon.tech/domain?sslmode=require

# JWT Secrets (UNIQUE per backend!)
JWT_SECRET=...                    # Gateway validates, each backend signs own
RUST_JWT_SECRET=...
CSHARP_JWT_SECRET=...
LARAVEL_JWT_SECRET=...

# Search
ELASTICSEARCH_URL=https://xxx.es.amazonaws.com
MEILISEARCH_URL=https://xxx.meilisearch.cloud
MEILI_MASTER_KEY=...

# Redis
REDIS_CONNECTION=xxx.redis.cache.windows.net:6380,ssl=true,password=...

# CORS
CORS_ALLOWED_ORIGINS=https://yourdomain.com,https://www.yourdomain.com

# Rate limiting (adjust for traffic)
RATE_LIMIT_REQUESTS=300
```

### Docker Production
```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d
```

### Database Migration
```bash
# Rust: Auto-migrate on startup (sqlx)
# C#: EF Core migrations
cd csharp/Domain.Api && dotnet ef database update

# Laravel
cd laravel && php artisan migrate --force
```

## 🎓 Learning Flow

1. **Landing** → Pilih topik (checkbox, multi-select)
2. **Level** → Pilih tingkat (radio, single-select)
3. **Auth** → Login/Register (JWT + refresh token, persistent)
4. **Dashboard** → Stats, Track selection, Continue learning
5. **Mind Map** → Progressive disclosure (bab → topik → materi)
6. **Lesson** → Materi on-demand + Active Recall
7. **Recall** → Tulis jawaban → Grading keyword → State update
8. **AI Enhancement** (opsional) → Semantic grading untuk gray zone
9. **Realtime** (opsional) → Live recall sessions, presence, notifications
10. **Background** → Spaced repetition scheduling, email digests, analytics

## 🔐 Security Features

- **JWT RS256/HS256** dengan access token 15min + refresh 30 hari
- **Refresh token rotation** (reuse detection → revoke all)
- **Rate limiting** per IP (120 req/min default di gateway)
- **Security headers**: CSP, HSTS, X-Frame, COOP, CORP, Permissions-Policy
- **Password**: bcrypt (cost 12)
- **SQL injection protection**: Parameterized queries / ORM
- **CORS**: Strict origin whitelist
- **Encryption**: AES-256 untuk OAuth tokens di database
- **Webhook signature validation**: HMAC-SHA256 untuk GitHub/Vercel/Slack

## 📁 Project Structure

```
Domain/
├── src/                          # Frontend (TS + CSS)
│   ├── main.ts                   # App logic (4-page flow + recall)
│   └── styles.css                # Design system + logo bg
├── index.html                    # SPA entry point
├── backend/                      # Rust Axum backend (Core Learning)
│   ├── src/
│   │   ├── app.rs               # Router + handlers
│   │   ├── learning.rs          # Learning engine (core logic)
│   │   ├── catalog.rs           # Track/chapter/topic definitions
│   │   ├── domain.rs            # Domain models
│   │   ├── security.rs          # Rate limit, headers, JWT
│   │   ├── config.rs            # Env config
│   │   └── persistence.rs       # PostgreSQL repo (sqlx)
│   └── Cargo.toml
├── csharp/
│   ├── Domain.Api/              # Main C# API (AI, Realtime, Jobs, etc.)
│   │   ├── Controllers/         # Auth, Learning, AI, Jobs, Integrations, Search
│   │   ├── Models/              # DTOs + Entities
│   │   ├── Services/            # LearningEngine, Auth, AI, Realtime, Jobs, Search, Integrations
│   │   ├── Data/                # AppDbContext (EF Core)
│   │   └── Domain.Api.csproj
│   ├── Domain.AI/               # AI Services (Embedding, Semantic Grading, RAG)
│   ├── Domain.Realtime/         # SignalR Hubs (LearningHub)
│   ├── Domain.Jobs/             # Hangfire Jobs (Spaced Repetition, Analytics, Email, Export, Search Sync)
│   ├── Domain.Integrations/     # GitHub, Vercel, Slack, Webhooks
│   ├── Domain.Search/           # Elasticsearch + Meilisearch
│   ├── Domain.Api.Gateway/      # YARP Reverse Proxy
│   ├── Domain.Shared/           # Shared DTOs, Interfaces, Config
│   └── Domain.sln
├── laravel/                     # Laravel PHP (Auth, Admin, Curriculum)
│   ├── app/
│   │   ├── Http/Controllers/Api/
│   │   ├── Models/              # Eloquent models
│   │   ├── Services/            # LearningEngine, Catalog
│   │   └── Http/Requests/       # Form requests validation
│   ├── database/migrations/
│   ├── routes/api.php
│   └── composer.json
├── docker-compose.yml           # Full stack orchestration
├── csharp/docker-compose.yml    # C# specific services
├── Dockerfile.rust              # Rust production image
├── Dockerfile.frontend          # Vite dev server
├── .env.example
└── README.md
```

## 🤝 Contributing

1. Fork & branch
2. Implement feature di **semua 3 backend** (Rust, C#, Laravel)
3. Test: `cargo test && dotnet test && ./vendor/bin/pest`
4. PR dengan deskripsi perubahan

## 📄 License

MIT — Kurniawan Studio