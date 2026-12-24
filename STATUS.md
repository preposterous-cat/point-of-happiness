# STATUS

- **Stack:** Next.js 16.5.3 App Router, React 19, TypeScript strict, Tailwind CSS 4, Supabase.
- **Arsitektur singkat:** UI di `app/`; auth/server helpers di `lib/`; migrasi di `supabase/migrations/`.
- **Sudah selesai:** schema multi-acara/RLS, login admin, daftar dan pembuatan acara atomik, penerbitan/rotasi QR.
- **Sedang dikerjakan:** QA Tahap (a); belum ada sesi tamu/upload.
- **Aturan khusus:** semua data produk wajib terikat `event_id`; akses database hanya server-side, RLS aktif.
