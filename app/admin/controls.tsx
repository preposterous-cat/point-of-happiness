"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";

export function AdminControls({ eventId, slug, canRotate }: { eventId: string; slug: string; canRotate: boolean }) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [qrImage, setQrImage] = useState("");
  useEffect(() => {
    let active = true;
    fetch(`/api/admin/events/${eventId}/qr/active`, { cache: "no-store" }).then(async (response) => {
      const result = await response.json().catch(() => null) as { error?: string; slug?: string; token?: string; origin?: string } | null;
      if (!response.ok || !result?.slug || !result.token) { if (response.status !== 409) setError(result?.error ?? "QR aktif tidak dapat dimuat."); return; }
      const activeUrl = `${result.origin ?? window.location.origin}/e/${result.slug}?k=${result.token}`;
      const image = await QRCode.toDataURL(activeUrl, { errorCorrectionLevel: "M", margin: 2, width: 256 });
      if (active) { setUrl(activeUrl); setQrImage(image); }
    }).catch(() => { if (active) setError("QR aktif tidak dapat dimuat."); });
    return () => { active = false; };
  }, [eventId]);
  async function rotateQr() {
    setBusy(true); setError(""); setUrl("");
    try {
      const response = await fetch(`/api/admin/events/${eventId}/qr`, { method: "POST" });
      const result = await response.json().catch(() => null) as { error?: string; token?: unknown; origin?: string } | null;
      if (!response.ok) return setError(result?.error ?? "Gagal membuat QR.");
      if (typeof result?.token !== "string" || !result.token) return setError("Token QR tidak valid.");
      const activeUrl = `${result.origin ?? window.location.origin}/e/${slug}?k=${result.token}`;
      setUrl(activeUrl);
      setQrImage(await QRCode.toDataURL(activeUrl, { errorCorrectionLevel: "M", margin: 2, width: 256 }));
    } catch { setError("Koneksi bermasalah. Silakan coba lagi."); } finally { setBusy(false); }
  }
  return <div className="min-w-52">
    {canRotate ? <button type="button" disabled={busy} onClick={() => setConfirmOpen(true)} className="min-h-11 rounded-lg bg-[var(--theme-primary)] px-4 text-sm font-semibold text-[var(--color-background)] transition hover:bg-[var(--theme-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-focus)] disabled:opacity-60">{busy ? "Menyiapkan..." : "Ubah QR"}</button> : <span className="text-xs text-zinc-500">Akses admin</span>}
    {url && <div className="mt-3 border border-[var(--theme-border)] bg-[var(--theme-surface-muted)] p-3 text-sm"><p className="font-semibold text-[var(--theme-primary)]">QR aktif untuk tamu</p>{qrImage && <img src={qrImage} alt={`Kode QR aktif untuk acara ${slug}`} width={192} height={192} className="mx-auto mt-3 size-48 rounded-lg bg-[var(--color-background)] p-2" />}<a className="mt-2 block break-all text-xs text-zinc-700 underline" href={url}>{url}</a><CopyLink url={url} /><p className="mt-2 text-[11px] text-zinc-600">Tamu dapat memindai kode ini. QR tetap aktif sampai pemilik menggantinya.</p></div>}
    {error && <p role="alert" className="mt-2 text-xs text-red-700">{error}</p>}
    <QrConfirmDialog open={confirmOpen} busy={busy} onCancel={() => setConfirmOpen(false)} onConfirm={() => { setConfirmOpen(false); void rotateQr(); }} />
  </div>;
}

function QrConfirmDialog({ open, busy, onCancel, onConfirm }: { open: boolean; busy: boolean; onCancel: () => void; onConfirm: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return <dialog ref={dialogRef} aria-labelledby="qr-confirm-title" aria-describedby="qr-confirm-description" onCancel={(event) => { event.preventDefault(); onCancel(); }} onClick={(event) => { if (event.target === dialogRef.current) onCancel(); }} className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-[var(--theme-border)] bg-[var(--color-background)] p-0 text-zinc-950 shadow-2xl backdrop:bg-zinc-950/45">
    <div className="p-6 sm:p-7"><span aria-hidden="true" className="grid size-11 place-items-center rounded-full bg-[var(--theme-primary-soft)] text-lg text-[var(--theme-primary)]">↻</span><h2 id="qr-confirm-title" className="mt-5 font-serif text-2xl">Ubah QR acara?</h2><p id="qr-confirm-description" className="mt-2 text-sm leading-6 text-zinc-600">QR lama akan langsung dinonaktifkan dan tidak dapat digunakan lagi. Pastikan Anda siap membagikan tautan QR yang baru.</p><div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end"><button type="button" disabled={busy} onClick={onCancel} className="min-h-11 rounded-lg border border-zinc-300 px-4 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-zinc-700 disabled:opacity-60">Batal</button><button type="button" disabled={busy} onClick={onConfirm} className="min-h-11 rounded-lg bg-[var(--theme-primary)] px-4 text-sm font-semibold text-[var(--color-background)] hover:bg-[var(--theme-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-focus)] disabled:opacity-60">Ya, ubah QR</button></div></div>
  </dialog>;
}

function CopyLink({ url }: { url: string }) {
  const [message, setMessage] = useState("");
  async function copy() { try { if (!navigator.clipboard) throw new Error(); await navigator.clipboard.writeText(url); setMessage("Tautan disalin."); } catch { setMessage("Salin tautan secara manual."); } }
  return <><button type="button" onClick={copy} className="mt-2 min-h-10 rounded-lg border border-[var(--theme-border-strong)] bg-[var(--color-background)] px-3 text-xs font-semibold text-[var(--theme-primary)] transition hover:bg-[var(--theme-primary-soft)] focus-visible:outline-2 focus-visible:outline-[var(--theme-focus)]">Salin tautan</button>{message && <p aria-live="polite" className="mt-1 text-[11px] text-zinc-600">{message}</p>}</>;
}

export function LogoutButton() {
  const router = useRouter(); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  async function logout() { setBusy(true); setError(""); try { const response = await fetch("/api/admin/logout", { method: "POST" }); if (!response.ok) throw new Error(); router.replace("/admin/login"); router.refresh(); } catch { setError("Tidak dapat keluar."); } finally { setBusy(false); } }
  return <div className="relative z-10"><button type="button" disabled={busy} onClick={logout} className="relative z-10 inline-flex min-h-11 min-w-11 touch-manipulation items-center justify-center rounded-lg border border-zinc-300 bg-[var(--color-background)] px-4 text-sm font-semibold text-zinc-700 transition hover:border-zinc-950 hover:text-zinc-950 focus-visible:outline-2 focus-visible:outline-zinc-700 disabled:opacity-60">{busy ? "Keluar..." : "Keluar"}</button>{error && <p role="alert" className="mt-1 text-[11px] text-red-700">{error}</p>}</div>;
}
