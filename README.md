# Domain

Platform pembelajaran Web Developer: konsep singkat, Deep Learning Mode,
Active Recall, Feynman Technique, dan Spaced Repetition. Kemajuan diukur dari
**bukti pemahaman** (jawaban yang dievaluasi), bukan halaman yang dibuka.

> Repo ini sebelumnya berisi "AI Code Editor". Implementasi itu sudah diganti
> total oleh permintaan pemilik repo. Riwayat Git tetap utuh; kode lama
> diarsipkan di `/root/domain-editor-4d2a339.tar.gz` dan branch
> `pre-replacement-backup` / `backup-mixed-a27fd73`.

## Stack
- Backend: Rust + Axum (modular monolith), API `/api/v1`, PostgreSQL via SQLx
  (tahap berikutnya — lihat `docs/adr/0003`).
- Frontend v0.1: web statis (TypeScript + Vite) di `src/`.
- Frontend .NET MAUI Blazor Hybrid: menyusul (lihat ADR-0002).

## Menjalankan lokal
```bash
export PATH="/root/.cargo/bin:$PATH"
cargo run --bin local-server        # backend di 127.0.0.1:8080
npm ci && npm run dev               # frontend di 127.0.0.1:5173 (proxy /api)
```

## Tes
```bash
cargo test --all-targets
npx tsc --noEmit && npm run build
```

## Dokumentasi
- `docs/PROJECT_STATE.md` — kondisi & langkah berikutnya
- `docs/ARCHITECTURE.md` — arsitektur & kontrak API
- `docs/specs/learning-engine.md` — spesifikasi Learning Engine v1
- `docs/adr/` — keputusan teknis
- `docs/RISK_REGISTER.md`, `docs/TESTING.md`

## Yang dikerjakan manual oleh pemilik (HP saja — tanpa komputer)
1. **Pasang Domain ke layar utama HP**: buka situsnya di Chrome → menu ⋮ →
   "Tambahkan ke Layar utama" / "Instal aplikasi". Domain jadi seperti aplikasi
   beneran (PWA) dan terbuka tanpa alamat browser.
2. **Cabut token GitHub yang pernah dikirim di chat** (Settings → Developer
   settings → Personal access tokens → Revoke). Push berikutnya cukup minta
   token baru saat perlu saja — jangan kirim token di chat publik.
3. **Bila nanti ada komputer**: install .NET SDK + MAUI workload untuk versi
   Blazor Hybrid (memanggil API yang sama). Sekarang tidak wajib.
4. **Set env di Vercel** (opsional): `DATABASE_URL` untuk persistence nanti,
   `AI_API_KEY` + `AI_BASE_URL` untuk fitur AI di masa depan. Lewat dashboard
   Vercel di browser HP bisa.
