"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export function GuestEntry({ slug, token, hasSession }: { slug: string; token: string; hasSession: boolean }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [continueEmbedded, setContinueEmbedded] = useState(false);
  const embedded = useSyncExternalStore(() => () => undefined, () => {
    const ua = navigator.userAgent.toLowerCase();
    return /(fbav|fban|instagram|line\/|wv\)|; wv|snapchat|twitter|whatsapp|telegram|tiktok|linkedin|musical_ly)/.test(ua) || (/iphone|ipad|ipod/.test(ua) && !/safari/.test(ua));
  }, () => false);
  function openBrowser() {
    const current = window.location.href;
    if (/android/.test(navigator.userAgent.toLowerCase())) {
      const url = new URL(current);
      window.location.href = `intent://${url.host}${url.pathname}${url.search}#Intent;scheme=${url.protocol.replace(":", "")};end`;
      return;
    }
    window.open(current, "_blank", "noopener,noreferrer");
  }
  if (hasSession) return <div className="guest-glass rounded-[var(--guest-radius)] p-5"><p className="font-serif text-2xl text-[var(--color-text)]">Senang bertemu lagi!</p><p className="mt-1 text-base leading-relaxed text-[var(--color-text)]">Sesi tamu Anda masih aktif. Album siap dibuka kembali.</p><button type="button" onClick={() => router.push(`/e/${slug}/upload`)} className="guest-pill mt-4 min-h-12 w-full bg-[var(--color-primary)] px-5 text-base font-medium text-[var(--color-background)] transition hover:bg-[var(--theme-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-focus)]">Kembali ke album <span aria-hidden="true">→</span></button><button type="button" onClick={openBrowser} className="mt-3 min-h-11 w-full rounded-full border border-[var(--theme-border)] px-4 text-sm font-semibold text-[var(--color-text)] transition hover:bg-[var(--color-background)]/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-focus)]">Buka di browser perangkat <span aria-hidden="true">↗</span></button></div>;
  if (embedded && !continueEmbedded) return <div className="guest-glass rounded-[var(--guest-radius)] p-5"><p className="font-serif text-2xl text-[var(--color-text)]">Buka album di browser</p><p className="mt-2 text-base leading-relaxed text-[var(--color-text)]">Pilih browser di perangkat Anda agar kamera dan album bekerja lebih lengkap.</p><button type="button" onClick={openBrowser} className="guest-pill mt-4 min-h-12 w-full bg-[var(--color-primary)] px-5 text-base font-medium text-[var(--color-background)] transition hover:bg-[var(--theme-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-focus)]">Buka di browser perangkat <span aria-hidden="true">↗</span></button><button type="button" onClick={() => setContinueEmbedded(true)} className="mt-3 min-h-11 w-full rounded-full border border-[var(--theme-border)] px-4 text-sm font-semibold text-[var(--color-text)] transition hover:bg-[var(--color-background)]/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-focus)]">Lanjutkan di browser ini</button></div>;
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
