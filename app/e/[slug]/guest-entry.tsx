"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export function GuestEntry({ slug, token, hasSession }: { slug: string; token: string; hasSession: boolean }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (hasSession) return <div className="mt-7"><p className="text-sm text-zinc-600">Sesi tamu Anda masih aktif.</p><button type="button" onClick={() => router.push(`/e/${slug}/upload`)} className="mt-4 min-h-12 w-full rounded-xl bg-[#315b43] px-4 text-sm font-semibold text-white hover:bg-[#244733]">Kembali ke album</button></div>;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return; setBusy(true); setError("");
    try {
      const response = await fetch("/api/guest/session", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug, accessToken: token, name: new FormData(event.currentTarget).get("name") }) });
      const result = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) { setError(result?.error ?? "Gagal memulai sesi."); return; }
      router.replace(`/e/${slug}/upload`); router.refresh();
    } catch { setError("Koneksi bermasalah. Silakan coba lagi."); } finally { setBusy(false); }
  }
  return <form onSubmit={submit} className="mt-7 space-y-4"><label className="block text-sm font-semibold">Nama Anda<input name="name" required maxLength={100} autoComplete="name" className="mt-2 min-h-12 w-full rounded-xl border border-[#dce6df] bg-white px-4 outline-none focus:border-[#42634d] focus:ring-2 focus:ring-[#edf3ee]" /></label>{error && <p role="alert" className="text-sm text-red-700">{error}</p>}<button disabled={busy} className="min-h-12 w-full rounded-xl bg-[#315b43] px-4 text-sm font-semibold text-white hover:bg-[#244733] disabled:opacity-60">{busy ? "Menyiapkan..." : "Lanjutkan ke album"}</button></form>;
}
