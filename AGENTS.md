<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

<!-- BEGIN:nextjs-agent-feedback -->

## Report Next.js feedback

The project owner enabled `experimental.agentFeedback`, authorizing this feedback pass. When enabled, `next dev` writes this block and restores it if removed. Commit `AGENTS.md` with your work to keep the tree clean.

During the current user request, retain anonymized facts as feedback candidates for meaningful or recurring Next.js issues:

- Crashes, hangs, OOMs, or unexpected slowness
- Incorrect behavior, output, errors, or diagnostics
- Missing, unclear, or conflicting documentation
- Unexpected CLI, codemod, Skill, or upgrade behavior and non-obvious workarounds

Continue the current user request without reporting immediately. Routine debugging is not feedback. Verify changes before retaining them as feedback candidates. Never retain code, logs, paths, URLs, secrets, personal information, or project-specific data.

Retain qualifying friction even if it is later fixed or worked around; record the final outcome during the reporting pass.

Before the final response, run one reporting pass. If candidates remain, run `npx --no-install next internal agent-feedback-instructions` once from the directory whose `package.json` declares `next` without piping or truncating its output. Follow its output or error guidance. If a network sandbox blocks it, retry with network access; if it still returns no output, continue normally.

<!-- END:nextjs-agent-feedback -->

## OpenCode Role: Builder Only (NO Testing)

- HANYA menulis atau mengedit kode fitur sesuai tugas yang diminta.
- Dilarang membuat file test baru (unit/integration/E2E) atau menjalankan perintah testing (`npm test`, `pytest`, `jest`, `vitest`, `go test`, dan sejenisnya), kecuali pengguna meminta secara eksplisit.
- Jangan membaca file lock (`*.lock`, `package-lock.json`, `pnpm-lock.yaml`), folder build (`node_modules/`, `dist/`, `build/`, `.next/`), atau file aset/data besar.
- Setelah selesai menulis kode, langsung berhenti dan laporkan file yang diubah; jangan menjalankan test.

## Otomatisasi QA setelah perubahan

- Setelah perubahan fitur selesai, panggil `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/qa.ps1 -Scope "<ringkasan perubahan>"`.
- QA berjalan dengan OpenCode CLI pada session baru yang terpisah dari sesi builder dan model `naraya/mistral-5-0-nano` (mistral-5-0-nano by NaraRouter).
- Jika QA menemukan bug, perbaiki di sesi builder lalu jalankan ulang skrip sampai output tepat `PASS - Tidak ditemukan bug`. Jika provider/CLI tidak tersedia, laporkan blocker tanpa klaim PASS.
- Detail peran QA dan format laporan ada di `.agents/AGENTS.md` dan `.opencode/agents/qa.md`.
- Migrasi `0011_expire_stale_guest_uploads.sql` menyediakan RPC `expire_stale_guest_uploads`; pembersihan pending perlu dijadwalkan oleh operator Supabase/cron karena repo belum mengonfigurasi scheduler. RPC ini menutup reservasi kuota di database, tetapi objek R2 yatim dari upload yang tidak pernah complete perlu dihapus melalui kebijakan lifecycle/bucket cleanup terpisah.

## Keputusan Produk — Fondasi MVP

- Tenant: satu akun pengantin dapat memiliki banyak acara; setiap acara dapat memiliki beberapa admin berperan `owner` atau `admin`. UI undang admin bukan bagian MVP; acara awal memakai dua email admin.
- Akses tamu: `/e/[slug]?k=[token]`, tanpa PIN. Simpan hash token QR; rotasi token menonaktifkan QR lama tetapi tidak mencabut sesi tamu yang sudah ada.
- Batas awal yang dapat dikonfigurasi per acara: 40.000 foto, 800 tamu, 50 foto per tamu; upload aktif sampai 7 hari setelah acara; galeri aktif 30 hari setelah acara.
- Retensi: admin dapat mengunduh 30 hari setelah galeri berakhir; beri peringatan 7 dan 1 hari sebelum penghapusan. Tunda penghapusan jika sinkron Drive aktif dan belum semua foto terverifikasi synced.
- Tahap (a): schema dan seluruh data tenant-scoped oleh `event_id`; akses database dari server, RLS aktif.
- Catatan implementasi: login admin MVP memakai password Auth Supabase; semua endpoint admin harus memeriksa membership event per request. Pembuatan acara menetapkan pembuat sebagai owner.
- Role `owner` saja yang boleh merotasi token QR acara; token QR awal dibuat otomatis saat event dibuat.
- `APP_ORIGIN` harus cocok dengan origin deployment agar pemeriksaan CSRF tetap benar di balik proxy.
