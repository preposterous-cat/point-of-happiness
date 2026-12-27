"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import QRCode from "qrcode";

export function AdminControls({ eventId, slug, eventName, canRotate }: { eventId: string; slug: string; eventName?: string; canRotate: boolean }) {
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
    setBusy(true); setError(""); setUrl(""); setQrImage("");
    try {
      const response = await fetch(`/api/admin/events/${eventId}/qr`, { method: "POST" });
      const result = await response.json().catch(() => null) as { error?: string; token?: unknown; origin?: string } | null;
      if (!response.ok) return setError(result?.error ?? "Gagal membuat QR.");
      if (typeof result?.token !== "string" || !result.token) return setError("Token QR tidak valid.");
      const activeUrl = `${result.origin ?? window.location.origin}/e/${slug}?k=${result.token}`;
      try {
        const image = await QRCode.toDataURL(activeUrl, { errorCorrectionLevel: "M", margin: 2, width: 256 });
        setQrImage(image);
        setUrl(activeUrl);
      } catch {
        setError("QR baru berhasil dibuat, tetapi gambar QR gagal ditampilkan. Muat ulang halaman untuk mencoba lagi.");
      }
    } catch { setError("Koneksi bermasalah. Silakan coba lagi."); } finally { setBusy(false); }
  }
  return <div className="min-w-52">
    {canRotate ? <button type="button" disabled={busy} onClick={() => setConfirmOpen(true)} className="min-h-11 rounded-lg bg-[var(--theme-primary)] px-4 text-sm font-semibold text-[var(--color-background)] transition hover:bg-[var(--theme-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-focus)] disabled:opacity-60">{busy ? "Menyiapkan..." : "Ubah QR"}</button> : <span className="text-xs text-zinc-500">Akses admin</span>}
    {url && <div className="mt-3 border border-[var(--theme-border)] bg-[var(--theme-surface-muted)] p-3 text-sm"><p className="font-semibold text-[var(--theme-primary)]">QR aktif untuk tamu</p>{qrImage && <img src={qrImage} alt={`Kode QR aktif untuk acara ${slug}`} width={192} height={192} className="mx-auto mt-3 size-48 rounded-lg bg-[var(--color-background)] p-2" />}<a className="mt-2 block break-all text-xs text-zinc-700 underline" href={url}>{url}</a><div className="mt-2 flex flex-wrap gap-2"><CopyLink url={url} /><QrExportButtons qrImage={qrImage} eventName={eventName ?? slug} /></div><p className="mt-2 text-[11px] text-zinc-600">Tamu dapat memindai kode ini. QR tetap aktif sampai pemilik menggantinya.</p></div>}
    {error && <p role="alert" className="mt-2 text-xs text-red-700">{error}</p>}
    <QrConfirmDialog open={confirmOpen} busy={busy} onCancel={() => setConfirmOpen(false)} onConfirm={() => { setConfirmOpen(false); void rotateQr(); }} />
  </div>;
}

function QrExportButtons({ qrImage, eventName }: { qrImage: string; eventName: string }) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const menuId = `qr-export-menu-${useId().replace(/:/g, "")}`;
  const [exportError, setExportError] = useState("");
  useEffect(() => {
    if (open) itemRefs.current[0]?.focus();
    function closeOnOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", closeOnOutside);
    return () => document.removeEventListener("mousedown", closeOnOutside);
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") { setOpen(false); triggerRef.current?.focus(); } };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [open]);
  function safeName() { return eventName.trim().replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "acara"; }
  function loadImage(source: string) { return new Promise<HTMLImageElement>((resolve, reject) => { const image = new Image(); image.onload = () => resolve(image); image.onerror = reject; image.src = source; }); }
  async function exportPng() {
    if (!qrImage) return;
    setExportError("");
    try {
      const canvas = document.createElement("canvas"); canvas.width = 1200; canvas.height = 1500;
      const context = canvas.getContext("2d"); if (!context) return;
      context.fillStyle = "#FFFDF5"; context.fillRect(0, 0, canvas.width, canvas.height);
      drawFlower(context, 90, 100, 34, "#E8B8B8"); drawFlower(context, 1110, 100, 30, "#A8C6E7");
      drawFlower(context, 90, 1390, 28, "#A8C6E7"); drawFlower(context, 1110, 1390, 36, "#E8B8B8");
      const logo = await loadImage("/logo-point-of-happiness.png"); context.drawImage(logo, 560, 45, 80, 80);
      context.fillStyle = "#2F4466"; context.font = "bold 34px Georgia"; context.textAlign = "center"; context.fillText("Point of Happiness", 600, 170);
      context.fillStyle = "#2F4466"; context.font = "bold 64px Georgia";
      const title = eventName.length > 30 ? `${eventName.slice(0, 29)}...` : eventName; context.font = `bold ${Math.max(34, 64 - Math.max(0, title.length - 18))}px Georgia`; context.fillText(title, 600, 285);
      context.fillStyle = "#6B7890"; context.font = "28px Arial"; context.fillText("Abadikan momen, bagikan kebahagiaan.", 600, 350);
      const qr = await loadImage(qrImage); context.drawImage(qr, 180, 360, 840, 840);
      context.fillStyle = "#2F4466"; context.font = "24px Arial"; context.fillText("Pindai untuk membuka album dan mengunggah foto", 600, 1300);
      context.fillStyle = "#A8C6E7"; context.fillRect(180, 1360, 840, 8);
      const link = document.createElement("a"); link.download = `qr-${safeName()}.png`; link.href = canvas.toDataURL("image/png"); link.click();
    } catch { setExportError("PNG tidak dapat dibuat. Silakan coba lagi."); }
  }
  async function exportPdf() {
    if (!qrImage) return;
    setExportError("");
    const logo = "/logo-point-of-happiness.png";
    const popup = window.open("", "_blank", "width=700,height=900");
    if (!popup) { setExportError("Popup PDF diblokir browser. Izinkan popup lalu coba lagi."); return; }
    popup.document.write(`<!doctype html><html><head><title>QR ${escapeHtml(eventName)}</title><style>@page{size:A5;margin:0}*{box-sizing:border-box}body{margin:0;background:#fffdf5;color:#2f4466;font-family:Arial,sans-serif;text-align:center}.sheet{position:relative;width:148mm;min-height:210mm;padding:18mm 12mm;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden}.flower{position:absolute;width:24mm;height:24mm;border-radius:50%;background:radial-gradient(circle at 50% 0,#e8b8b8 0 23%,transparent 25%),radial-gradient(circle at 100% 50%,#e8b8b8 0 23%,transparent 25%),radial-gradient(circle at 50% 100%,#e8b8b8 0 23%,transparent 25%),radial-gradient(circle at 0 50%,#e8b8b8 0 23%,transparent 25%);opacity:.8}.flower.one{left:-7mm;top:12mm}.flower.two{right:-7mm;bottom:12mm;background:radial-gradient(circle at 50% 0,#a8c6e7 0 23%,transparent 25%),radial-gradient(circle at 100% 50%,#a8c6e7 0 23%,transparent 25%),radial-gradient(circle at 50% 100%,#a8c6e7 0 23%,transparent 25%),radial-gradient(circle at 0 50%,#a8c6e7 0 23%,transparent 25%)}.logo{width:42px;height:42px;object-fit:contain;margin-bottom:10px}h1{font:700 27px Georgia,serif;margin:8px 0 12px;overflow-wrap:anywhere}p{color:#6b7890;font-size:13px;margin:5px 0 18px}.qr{width:92mm;height:92mm;object-fit:contain;background:white;border-radius:8px;padding:4mm}.caption{font-size:11px;margin-top:18px;color:#2f4466}.line{width:92mm;height:2px;background:#a8c6e7;margin-top:15px}</style></head><body><main class="sheet"><span class="flower one" aria-hidden="true"></span><span class="flower two" aria-hidden="true"></span><img class="logo" src="${logo}" alt="Point of Happiness"><h1>${escapeHtml(eventName)}</h1><p>Abadikan momen, bagikan kebahagiaan.</p><img class="qr" src="${qrImage}" alt="Kode QR"><div class="caption">Pindai untuk membuka album dan mengunggah foto</div><div class="line"></div></main></body></html>`);
    popup.document.close(); popup.focus(); await new Promise((resolve) => window.setTimeout(resolve, 300)); popup.print();
  }
  function drawFlower(context: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
    context.save(); context.fillStyle = color; context.globalAlpha = 0.72;
    for (let index = 0; index < 5; index += 1) { const angle = (Math.PI * 2 * index) / 5; context.beginPath(); context.ellipse(x + Math.cos(angle) * size * 0.55, y + Math.sin(angle) * size * 0.55, size * 0.42, size * 0.26, angle, 0, Math.PI * 2); context.fill(); }
    context.globalAlpha = 1; context.fillStyle = "#D99A9A"; context.beginPath(); context.arc(x, y, size * 0.2, 0, Math.PI * 2); context.fill(); context.restore();
  }
  function moveFocus(index: number) { itemRefs.current[(index + 2) % 2]?.focus(); }
  function handleMenuKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const index = itemRefs.current.findIndex((item) => item === document.activeElement);
    if (event.key === "Escape") { event.preventDefault(); setOpen(false); triggerRef.current?.focus(); }
    if (event.key === "ArrowDown") { event.preventDefault(); moveFocus(index + 1); }
    if (event.key === "ArrowUp") { event.preventDefault(); moveFocus(index - 1); }
    if (event.key === "Home") { event.preventDefault(); itemRefs.current[0]?.focus(); }
    if (event.key === "End") { event.preventDefault(); itemRefs.current[1]?.focus(); }
  }
  return <div ref={wrapperRef} className="relative mt-2 inline-block align-top"><button ref={triggerRef} type="button" aria-haspopup="menu" aria-controls={menuId} aria-expanded={open} onClick={() => setOpen((value) => !value)} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-[var(--theme-border-strong)] bg-[var(--color-background)] px-3 text-xs font-semibold leading-none text-[var(--theme-primary)] transition hover:bg-[var(--theme-primary-soft)]"><span>Export QR</span><svg aria-hidden="true" viewBox="0 0 12 12" className={`size-3 shrink-0 transition-transform duration-200 ${open ? "rotate-90" : ""}`}><path d="M3 2.25 7.75 6 3 9.75" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6" /></svg></button>{open && <div id={menuId} ref={menuRef} role="menu" onKeyDown={handleMenuKeyDown} onBlur={(event) => { if (!wrapperRef.current?.contains(event.relatedTarget as Node)) setOpen(false); }} className="absolute right-0 z-20 mt-2 min-w-32 rounded-xl border border-[var(--theme-border)] bg-[var(--color-background)] p-1 shadow-lg"><button ref={(element) => { itemRefs.current[0] = element; }} type="button" role="menuitem" onClick={() => { setOpen(false); void exportPng(); }} className="block min-h-10 w-full rounded-lg px-3 text-left text-xs font-semibold text-[var(--theme-primary)] hover:bg-[var(--theme-primary-soft)]">PNG</button><button ref={(element) => { itemRefs.current[1] = element; }} type="button" role="menuitem" onClick={() => { setOpen(false); void exportPdf(); }} className="block min-h-10 w-full rounded-lg px-3 text-left text-xs font-semibold text-[var(--theme-primary)] hover:bg-[var(--theme-primary-soft)]">PDF</button></div>}{exportError && <p role="alert" className="mt-1 text-[11px] text-red-700">{exportError}</p>}</div>;
  function escapeHtml(value: string) { return value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[character] ?? character); }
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
