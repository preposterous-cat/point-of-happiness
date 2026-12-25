"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export function GuestEntry({ slug, token, hasSession }: { slug: string; token: string; hasSession: boolean }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (hasSession) return <div className="guest-glass rounded-[var(--guest-radius)] p-5"><p className="font-serif text-2xl text-[var(--color-text)]">Senang bertemu lagi!</p><p className="mt-1 text-base leading-relaxed text-[var(--color-text)]">Sesi tamu Anda masih aktif. Album siap dibuka kembali.</p><button type="button" onClick={() => router.push(`/e/${slug}/upload`)} className="guest-pill mt-4 min-h-12 w-full bg-[var(--color-primary)] px-5 text-base font-medium text-[var(--color-background)] transition hover:bg-[var(--theme-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-focus)]">Kembali ke album <span aria-hidden="true">→</span></button></div>;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return; setBusy(true); setError("");
    try {
      const response = await fetch("/api/guest/session", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug, accessToken: token, name: new FormData(event.currentTarget).get("name") }) });
      const result = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) { setError(result?.error ?? "Gagal memulai sesi."); return; }
      router.replace(`/e/${slug}/upload`); router.refresh();
    } catch { setError("Koneksi bermasalah. Silakan coba lagi."); } finally { setBusy(false); }
  }
  return <form onSubmit={submit} className="space-y-4"><label className="block text-base font-medium text-[var(--color-text)]">Nama Anda<input name="name" required maxLength={100} autoComplete="name" placeholder="Tulis nama panggilanmu" className="mt-2 min-h-12 w-full rounded-2xl border border-[var(--theme-border)] bg-[var(--color-background)]/75 px-4 text-base font-normal text-[var(--color-text)] outline-none transition placeholder:text-zinc-500 focus:border-[var(--theme-focus)] focus:ring-2 focus:ring-[var(--theme-focus)]/30" /></label>{error && <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-base text-red-800">{error}</p>}<button disabled={busy} className="guest-pill min-h-12 w-full bg-[var(--color-primary)] px-5 text-base font-medium text-[var(--color-background)] transition hover:bg-[var(--theme-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-focus)] disabled:cursor-wait disabled:opacity-60">{busy ? "Menyiapkan album…" : <>Masuk ke album <span aria-hidden="true">→</span></>}</button><p className="text-center text-base text-[var(--color-text)]">Nama ini akan ditampilkan bersama foto yang Anda unggah.</p></form>;
}
