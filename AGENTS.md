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

## Aturan folder — JANGAN DICAMPUR (penting!)
- Satu folder = satu proyek: Domain (editor) di `/root/projects`, DomainZ (Feed & Buku) di `/root/projects/DomainZ`.
- Sesi OpenCode lain WAJIB dibuka di folder proyeknya sendiri. Dua proyek di satu folder = rusak (pernah kejadian Des 2026: editor ketimpa feed).
- Repo GitHub terpisah: `Domain` = editor ini, `Domainz` = feed. Push hanya dari folder yang benar. Push dari folder yang salah bisa menimpa situs orang.
- Sebelum mulai kerja: cek `git status` + `git log --oneline -5` dulu. Ada perubahan asing belum commit? JANGAN commit/overwrite — lapor ke user dulu.
- Hasil pemisahan 21 Des 2026: versi campur aman di branch `backup-mixed-a27fd73` repo Domain; WIP sesi DomainZ tersimpan di stash repo ini + file `/root/DomainZ-wip.patch`.

## Fakta teknis penting
- Token GitHub pernah diberikan user (sudah dipakai, TIDAK disimpan di config).
- Connection string Neon ada di Vercel env `DATABASE_URL` (pooled).
- Sandbox ini: akses jaringan diblokir kecuali github/vercel/npm — tidak bisa akses DB Neon langsung.
- Deploy via Git: push ke main → Vercel build otomatis.
