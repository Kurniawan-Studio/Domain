# AGENTS.md — Catatan Proyek

## Gaya bicara (wajib)
- Bahasa Indonesia, santai, seperti ngajar pemula.
- Jawab SINGKAT dan SIMPLE. Tanpa jargon susah. Hemat token.
- Jangan tanya berulang. Kalau diminta, langsung eksekusi.

## Status proyek: SELESAI & LIVE 🟢
- Repo: https://github.com/Kurniawan-Studio/Domain (branch main, push = auto deploy)
- Situs: https://domain-neo-5128.vercel.app
- Neon (Postgres) sudah connected + tabel sudah dibuat (7 statement sukses)
- CI GitHub hijau (74 test frontend, 13 test backend)
- Command wajib hijau sebelum push: `npm run verify` (ingat: `export PATH="/root/.cargo/bin:$PATH"`)

## Cara pakai (untuk user)
- Buka situs → tab Preview (hasil langsung kelihatan) → tab Code (ketik, autosave sendiri) → Undo/Redo.

## Yang belum / nanti (Phase 3)
- Fitur AI (plan → review → apply). Butuh `AI_API_KEY` + `AI_BASE_URL` di Vercel.
- Tabel `ai_executions` di database sudah siap dipakai.
- Custom domain opsional (domain.vercel.app sudah dipakai orang lain).

## Fakta teknis penting
- Token GitHub pernah diberikan user (sudah dipakai, TIDAK disimpan di config).
- Connection string Neon ada di Vercel env `DATABASE_URL` (pooled).
- Sandbox ini: akses jaringan diblokir kecuali github/vercel/npm — tidak bisa akses DB Neon langsung.
- Deploy via Git: push ke main → Vercel build otomatis.
