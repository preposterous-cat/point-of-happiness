"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { UploadProgress } from "./progress";

type QueueItem = { id: string; slug: string; guestId: string; file: ArrayBuffer | Blob; thumbnail: ArrayBuffer | Blob; name: string; status: "queued" | "uploading" | "failed"; attempts: number; progress: number; analysis?: { sharpnessScore: number; brightnessScore: number; perceptualHash: string }; claimedAt?: number; retryAt?: number; error?: string };
const queueDb = "point-of-happiness-upload-queue";
const queueStore = "photos";
const maxConcurrentUploads = 2;
const staleUploadTimeout = 300_000;
const maxQueueAttempts = 3;

function createQueueId() {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi?.randomUUID) return cryptoApi.randomUUID();
  const bytes = new Uint8Array(16);
  if (cryptoApi?.getRandomValues) cryptoApi.getRandomValues(bytes);
  else for (let index = 0; index < bytes.length; index += 1) bytes[index] = Math.floor(Math.random() * 256);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function openQueue() { return new Promise<IDBDatabase>((resolve, reject) => { const request = indexedDB.open(queueDb, 1); request.onupgradeneeded = () => request.result.createObjectStore(queueStore, { keyPath: "id" }); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); }); }
async function readQueue(slug: string, guestId: string) { const db = await openQueue(); return new Promise<QueueItem[]>((resolve, reject) => { const request = db.transaction(queueStore).objectStore(queueStore).getAll(); request.onsuccess = () => resolve((request.result as QueueItem[]).filter((item) => item.slug === slug && item.guestId === guestId)); request.onerror = () => reject(request.error); }); }
async function writeQueue(item: QueueItem) { const db = await openQueue(); return new Promise<void>((resolve, reject) => { const request = db.transaction(queueStore, "readwrite").objectStore(queueStore).put(item); request.onsuccess = () => resolve(); request.onerror = () => reject(request.error); }); }
async function removeQueue(id: string) { const db = await openQueue(); return new Promise<void>((resolve, reject) => { const request = db.transaction(queueStore, "readwrite").objectStore(queueStore).delete(id); request.onsuccess = () => resolve(); request.onerror = () => reject(request.error); }); }
async function claimQueueItem(slug: string, guestId: string, id: string) { const db = await openQueue(); return new Promise<QueueItem | null>((resolve, reject) => { const transaction = db.transaction(queueStore, "readwrite"); const store = transaction.objectStore(queueStore); const request = store.get(id); request.onsuccess = () => { const item = request.result as QueueItem | undefined; if (!item || item.slug !== slug || item.guestId !== guestId || item.status === "failed" || (item.status === "uploading" && (item.claimedAt ?? 0) > Date.now() - staleUploadTimeout)) return resolve(null); const claimed = { ...item, status: "uploading" as const, claimedAt: Date.now() }; store.put(claimed); resolve(claimed); }; request.onerror = () => reject(request.error); }); }

class UploadTimeoutError extends Error {}
class TransientUploadError extends Error {}

function retryDelay(attempt: number) { return Math.min(30_000, 500 * 2 ** attempt + Math.random() * 500); }

async function completeUpload(slug: string, body: Record<string, string | number>) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 20_000);
    try {
      const response = await fetch(`/api/guest/events/${slug}/photos/complete`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: controller.signal });
      const result = await response.json().catch(() => null) as { error?: string; remaining?: number } | null;
      if (response.status === 429 || response.status >= 500) throw new TransientUploadError(result?.error ?? "Layanan sedang sibuk.");
      if (!response.ok) throw new Error(result?.error ?? "Upload belum dapat diselesaikan.");
      return result;
    } catch (error) {
      if (error instanceof TransientUploadError) { if (attempt === 2) throw error; await new Promise((resolve) => window.setTimeout(resolve, retryDelay(attempt))); continue; }
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        if (error instanceof TypeError) throw new TransientUploadError("Koneksi layanan terganggu.");
        throw error;
      }
      if (attempt === 2) throw new UploadTimeoutError("Upload masih diproses. Akan dicek kembali otomatis.");
      await new Promise((resolve) => window.setTimeout(resolve, 1_000 * 2 ** attempt));
    } finally { window.clearTimeout(timer); }
  }
  throw new UploadTimeoutError("Upload masih diproses. Akan dicek kembali otomatis.");
}

async function uploadPhoto(slug: string, item: QueueItem, progress: (value: number) => void, setRemaining: (value: number) => void) {
  const fileBytes = item.file instanceof Blob ? await item.file.arrayBuffer() : item.file;
  const thumbnailBytes = item.thumbnail instanceof Blob ? await item.thumbnail.arrayBuffer() : item.thumbnail;
  const file = new Blob([fileBytes], { type: "image/jpeg" });
  const thumbnail = new Blob([thumbnailBytes], { type: "image/jpeg" });
  let prepared: Response;
  const prepareController = new AbortController();
  const prepareTimer = window.setTimeout(() => prepareController.abort(), 20_000);
  try { prepared = await fetch(`/api/guest/events/${slug}/photos/prepare`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: item.id, type: "image/jpeg", size: fileBytes.byteLength, thumbnailType: "image/jpeg", thumbnailSize: thumbnailBytes.byteLength }), signal: prepareController.signal }); } catch { throw new TransientUploadError("Koneksi layanan terganggu saat menyiapkan foto."); } finally { window.clearTimeout(prepareTimer); }
  const data = await prepared.json().catch(() => null) as { id?: string; key?: string; uploadUrl?: string; type?: string; size?: number; thumbnailKey?: string; thumbnailUploadUrl?: string; error?: string } | null;
  if (prepared.status === 429 || prepared.status >= 500) throw new TransientUploadError(data?.error ?? "Layanan sedang sibuk.");
  if (!prepared.ok || !data?.id || !data.key || !data.type || !data.thumbnailKey) throw new Error(data?.error ?? "Upload belum dapat disiapkan.");
  const preparedData = data as typeof data & { remaining?: number };
  if (typeof preparedData.remaining === "number") setRemaining(preparedData.remaining);
  if ((preparedData as typeof preparedData & { ready?: boolean }).ready) return;
  if (!data.uploadUrl || !data.thumbnailUploadUrl) throw new Error("Upload belum dapat disiapkan.");
  const put = (url: string, body: Blob, target: "original" | "thumbnail") => new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("PUT", url);
    request.setRequestHeader("Content-Type", body.type);
    request.timeout = 60_000;
    request.upload.onprogress = (event) => { if (event.lengthComputable) updateProgress(target, event.loaded); };
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) { updateProgress(target, body.size); return resolve(); }
      reject(request.status === 408 || request.status === 429 || request.status >= 500 ? new TransientUploadError(`Penyimpanan sedang sibuk (${request.status}).`) : new Error(`Upload ${target === "thumbnail" ? "thumbnail" : "foto"} ditolak (${request.status}).`));
    };
    request.ontimeout = () => reject(new UploadTimeoutError("Upload foto waktu habis."));
    request.onerror = () => reject(new TransientUploadError("Koneksi ke penyimpanan gagal. Periksa CORS R2 dan jaringan."));
    request.send(body);
  });
  const loaded = { original: 0, thumbnail: 0 };
  let lastProgress = 0;
  function updateProgress(target: "original" | "thumbnail", value: number) {
    loaded[target] = Math.max(loaded[target], value);
    lastProgress = Math.max(lastProgress, Math.round((loaded.original + loaded.thumbnail) / (file.size + thumbnail.size) * 100));
    progress(lastProgress);
  }
  const uploads = await Promise.allSettled([put(data.uploadUrl!, file, "original"), put(data.thumbnailUploadUrl, thumbnail, "thumbnail")]);
  const failedUpload = uploads.find((result): result is PromiseRejectedResult => result.status === "rejected");
  if (failedUpload) throw failedUpload.reason;
  const result = await completeUpload(slug, { id: data.id, key: data.key, type: data.type, size: data.size!, thumbnailKey: data.thumbnailKey, thumbnailType: "image/jpeg", thumbnailSize: thumbnail.size, ...(item.analysis ? { analysisVersion: "v1", sharpnessScore: item.analysis.sharpnessScore, brightnessScore: item.analysis.brightnessScore, perceptualHash: item.analysis.perceptualHash } : {}) });
  if (typeof result?.remaining === "number") setRemaining(result.remaining);
}

async function toUploadFile(file: File) {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 2048 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas"); canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Tidak dapat memproses gambar.");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((result) => result ? resolve(result) : reject(new Error("Tidak dapat mengompres gambar.")), "image/jpeg", 0.84));
    if (blob.type !== "image/jpeg") throw new Error("Perangkat tidak dapat mengonversi foto ini. Coba pilih foto JPG.");
    const thumbCanvas = document.createElement("canvas"); const thumbScale = Math.min(1, 320 / Math.max(bitmap.width, bitmap.height)); thumbCanvas.width = Math.max(1, Math.round(bitmap.width * thumbScale)); thumbCanvas.height = Math.max(1, Math.round(bitmap.height * thumbScale)); const thumbContext = thumbCanvas.getContext("2d"); if (!thumbContext) throw new Error("Tidak dapat membuat thumbnail."); thumbContext.drawImage(bitmap, 0, 0, thumbCanvas.width, thumbCanvas.height);
    const pixels = thumbContext.getImageData(0, 0, thumbCanvas.width, thumbCanvas.height).data; const gray = (x: number, y: number) => { const index = (y * thumbCanvas.width + x) * 4; return 0.299 * pixels[index] + 0.587 * pixels[index + 1] + 0.114 * pixels[index + 2]; }; let brightness = 0; let sharpness = 0; const hashBits: number[] = [];
    for (let y = 0; y < thumbCanvas.height; y += 1) for (let x = 0; x < thumbCanvas.width; x += 1) { const value = gray(x, y); brightness += value; if (x > 0 && x < thumbCanvas.width - 1 && y > 0 && y < thumbCanvas.height - 1) sharpness += Math.abs(4 * value - gray(x - 1, y) - gray(x + 1, y) - gray(x, y - 1) - gray(x, y + 1)); }
    for (let y = 0; y < 8; y += 1) for (let x = 0; x < 8; x += 1) hashBits.push(gray(Math.min(thumbCanvas.width - 1, Math.floor(x * thumbCanvas.width / 8)), Math.min(thumbCanvas.height - 1, Math.floor(y * thumbCanvas.height / 8))) < gray(Math.min(thumbCanvas.width - 1, Math.floor((x + 1) * thumbCanvas.width / 8)), Math.min(thumbCanvas.height - 1, Math.floor(y * thumbCanvas.height / 8))) ? 1 : 0);
    let perceptualHash = ""; for (let index = 0; index < 64; index += 4) perceptualHash += Number.parseInt(hashBits.slice(index, index + 4).join(""), 2).toString(16);
    const thumbnail = await new Promise<Blob>((resolve, reject) => thumbCanvas.toBlob((result) => result ? resolve(result) : reject(new Error("Tidak dapat membuat thumbnail.")), "image/jpeg", 0.76));
    const interiorPixels = Math.max(1, (thumbCanvas.width - 2) * (thumbCanvas.height - 2));
    return { file: new File([blob], `${file.name.replace(/\.[^.]+$/, "")}.jpg`, { type: blob.type }), thumbnail, analysis: { sharpnessScore: sharpness / interiorPixels, brightnessScore: brightness / Math.max(1, thumbCanvas.width * thumbCanvas.height), perceptualHash } };
  } finally { bitmap.close(); }
}

async function cancelReservation(slug: string, id: string) { const controller = new AbortController(); const timer = window.setTimeout(() => controller.abort(), 10_000); try { const response = await fetch(`/api/guest/events/${slug}/photos/cancel`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }), signal: controller.signal }); return response.ok || response.status === 409; } catch { return false; } finally { window.clearTimeout(timer); } }

function useUploadQueue(slug: string, guestId: string, initialRemaining: number, onUploaded?: () => void, onFailed?: (item: QueueItem) => void) {
  const [items, setItems] = useState<QueueItem[]>([]); const [remaining, setRemaining] = useState(initialRemaining); const running = useRef(new Set<string>());
  const refresh = useCallback(async () => { if (typeof indexedDB === "undefined") return; const list = await readQueue(slug, guestId); setItems(list); const failed = list.find((item) => item.status === "failed"); if (failed) onFailed?.(failed); }, [guestId, onFailed, slug]);
  const enqueue = useCallback(async (file: File) => { const compressed = await toUploadFile(file); const item: QueueItem = { id: createQueueId(), slug, guestId, file: await compressed.file.arrayBuffer(), thumbnail: await compressed.thumbnail.arrayBuffer(), analysis: compressed.analysis, name: file.name, status: "queued", attempts: 0, progress: 0, retryAt: Date.now() + 5_000 }; await writeQueue(item); await refresh(); return item; }, [guestId, refresh, slug]);
  const process = useCallback(async (item: QueueItem, onProgress?: (value: number) => void): Promise<"done" | "queued" | "failed"> => { if (running.current.has(item.id) || running.current.size >= maxConcurrentUploads) return "queued"; running.current.add(item.id); let current: QueueItem | null; try { current = await claimQueueItem(slug, guestId, item.id); } catch { running.current.delete(item.id); return "queued"; } if (!current) { running.current.delete(item.id); return "queued"; } setItems((list) => list.map((value) => value.id === item.id ? current : value)); try { let attempt = 0; while (true) { try { await uploadPhoto(slug, current, (progress) => { onProgress?.(progress); setItems((list) => list.map((value) => value.id === item.id ? { ...value, progress } : value)); }, setRemaining); break; } catch (error) { attempt += 1; if (attempt >= 4 || !(error instanceof UploadTimeoutError || error instanceof TransientUploadError)) throw error; await new Promise((resolve) => window.setTimeout(resolve, retryDelay(attempt - 1))); } } await removeQueue(item.id); setItems((list) => list.filter((value) => value.id !== item.id)); return "done"; } catch (error) { const message = error instanceof Error ? error.message : "Upload gagal."; if ((error instanceof UploadTimeoutError || error instanceof TransientUploadError) && current.attempts + 1 < maxQueueAttempts) { const pending = { ...current, status: "queued" as const, claimedAt: undefined, retryAt: Date.now() + retryDelay(current.attempts), attempts: current.attempts + 1, error: message }; await writeQueue(pending); setItems((list) => list.map((value) => value.id === item.id ? pending : value)); return "queued"; } const cancelled = await cancelReservation(slug, item.id); const failed = { ...current, status: "failed" as const, claimedAt: undefined, retryAt: undefined, attempts: current.attempts + 1, error: cancelled ? message : "Upload gagal dan pembatalan belum terkonfirmasi. Coba batalkan lagi sebelum mengulang." }; await writeQueue(failed); setItems((list) => list.map((value) => value.id === item.id ? failed : value)); onFailed?.(failed); return "failed"; } finally { running.current.delete(item.id); } }, [guestId, onFailed, slug]);
  useEffect(() => { const timer = window.setTimeout(() => { void refresh(); }, 0); return () => window.clearTimeout(timer); }, [refresh]);
  useEffect(() => { const timer = window.setInterval(() => { void readQueue(slug, guestId).then((list) => list.filter((item) => (item.status === "queued" && (item.retryAt ?? 0) <= Date.now()) || (item.status === "uploading" && (item.claimedAt ?? 0) <= Date.now() - staleUploadTimeout)).slice(0, Math.max(0, maxConcurrentUploads - running.current.size)).forEach((item) => void process(item).then((result) => { if (result === "done") onUploaded?.(); }))).catch(() => undefined); }, 500); return () => window.clearInterval(timer); }, [onUploaded, process, slug, guestId]);
  useEffect(() => { const warn = (event: BeforeUnloadEvent) => { if (items.length) { event.preventDefault(); event.returnValue = ""; } }; window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn); }, [items.length]);
  const retry = useCallback(async (item: QueueItem) => { if (!(await cancelReservation(slug, item.id))) return false; await removeQueue(item.id); await writeQueue({ ...item, id: createQueueId(), status: "queued", attempts: 0, progress: 0, claimedAt: undefined, retryAt: Date.now() + 5_000, error: undefined }); await refresh(); return true; }, [refresh, slug]);
  const remove = useCallback(async (id: string) => { if (!(await cancelReservation(slug, id))) return false; await removeQueue(id); await refresh(); return true; }, [refresh, slug]);
  return { items, remaining, enqueue, process, retry, remove };
}

function BrowserGuide() {
  const [inApp] = useState(() => typeof navigator !== "undefined" && /fbav|fban|instagram|line\/|wv\)|webview|; wv/.test(navigator.userAgent.toLowerCase()));
  if (!inApp) return null;
  return <aside role="note" className="guest-glass mb-4 rounded-[var(--guest-radius)] p-4 text-sm text-[var(--color-text)]"><p className="font-semibold">Buka di browser untuk upload yang lebih stabil</p><p className="mt-1">Gunakan menu Bagikan lalu pilih Chrome atau Safari agar antrean foto dapat dilanjutkan saat koneksi terputus.</p></aside>;
}

function UploadToast({ message, onClose, onRetry, onRemove }: { message: string; onClose: () => void; onRetry?: () => void; onRemove?: () => void }) {
  useEffect(() => { if (onRetry || onRemove) return; const timer = window.setTimeout(onClose, 4_000); return () => window.clearTimeout(timer); }, [message, onClose, onRemove, onRetry]);
  return <div role="status" aria-live="polite" className="fixed right-4 top-[max(1rem,env(safe-area-inset-top))] z-[120] flex max-w-[calc(100vw-2rem)] items-start gap-3 rounded-2xl border border-white/80 bg-[var(--color-background)] px-4 py-3 text-sm text-[var(--color-text)] shadow-[0_10px_30px_var(--theme-shadow)]"><span className="flex-1">{message}{(onRetry || onRemove) && <span className="mt-2 flex gap-3 text-xs font-semibold">{onRetry && <button type="button" onClick={onRetry} className="underline">Coba lagi</button>}{onRemove && <button type="button" onClick={onRemove} className="underline">Hapus</button>}</span>}</span><button type="button" onClick={onClose} aria-label="Tutup notifikasi" className="grid size-6 shrink-0 place-items-center rounded-full text-lg leading-none text-[var(--color-text)]/70 hover:bg-[var(--color-soft)]">×</button></div>;
}

export function GuestUpload({ slug, guestId, remaining: initialRemaining = 50 }: { slug: string; guestId: string; remaining?: number }) {
  const router = useRouter(); const refreshUploaded = useCallback(() => router.refresh(), [router]); const [toast, setToast] = useState(""); const [failedItem, setFailedItem] = useState<QueueItem | null>(null); const closeToast = useCallback(() => { setToast(""); setFailedItem(null); }, []); const notifyFailed = useCallback((item: QueueItem) => { setFailedItem(item); setToast(item.error ?? "Foto gagal dikirim."); }, []); const { remaining, enqueue, process, retry, remove } = useUploadQueue(slug, guestId, initialRemaining, refreshUploaded, notifyFailed); const [busy, setBusy] = useState(false); const [progress, setProgress] = useState(0);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return; setBusy(true); setToast("");
    const formElement = event.currentTarget;
    let queued = false;
    try {
      const form = new FormData(formElement); const selected = form.get("photo");
      if (!(selected instanceof File)) throw new Error("Pilih satu foto terlebih dahulu.");
      const item = await enqueue(selected);
      queued = true;
      setProgress(0); const result = await process(item, setProgress);
      if (result === "failed") { formElement.reset(); return; }
       setFailedItem(null); formElement.reset(); setToast(result === "done" ? "Foto sudah masuk ke album." : "Foto masih dikirim di latar belakang."); if (result === "done") router.refresh();
    } catch (error) { if (queued) formElement.reset(); setToast(error instanceof Error ? error.message : "Foto belum masuk album. Silakan coba lagi."); } finally { setBusy(false); }
  }
  return <>{busy && <UploadProgress progress={progress} />}{toast && <UploadToast message={toast} onClose={closeToast} onRetry={failedItem ? async () => { if (await retry(failedItem)) closeToast(); } : undefined} onRemove={failedItem ? async () => { if (await remove(failedItem.id)) closeToast(); } : undefined} />}<BrowserGuide /><form onSubmit={submit} className="guest-glass mt-6 rounded-[var(--guest-radius)] p-4"><label className="block text-base font-medium text-[var(--color-text)]">Pilih foto<input required type="file" name="photo" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif" capture="environment" className="mt-3 block w-full text-sm file:mr-4 file:min-h-11 file:rounded-full file:border-0 file:bg-[var(--color-background)] file:px-4 file:font-medium text-[var(--color-text)]" /></label><p className="mt-2 text-sm text-[var(--color-text)]">Sisa kuota: {remaining} foto · JPG, PNG, WebP, HEIC</p><button disabled={busy || remaining < 1} className="guest-pill mt-4 min-h-12 w-full bg-[var(--color-primary)] px-5 text-base font-medium text-[var(--color-background)] disabled:opacity-60">{busy ? "Memproses foto..." : "Tambahkan ke album"}</button></form></>;
}

function Icon({ name }: { name: "timeline" | "album" | "add" | "profile" | "camera" | "gallery" }) {
  const paths = {
    timeline: <><path d="M5 5h14M5 12h14M5 19h14"/><circle cx="3" cy="5" r=".7"/><circle cx="3" cy="12" r=".7"/><circle cx="3" cy="19" r=".7"/></>,
    album: <><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9" r="1.5"/><path d="m21 15-5-5L5 20"/></>,
    add: <><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></>,
    profile: <><circle cx="12" cy="8" r="3.5"/><path d="M5 20c.7-3.2 3.2-5 7-5s6.3 1.8 7 5"/></>,
    camera: <><path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13.5" r="3.2"/></>,
    gallery: <><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8" cy="9" r="1.5"/><path d="m21 15-5-5L5 20"/></>,
  };
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="size-5">{paths[name]}</svg>;
}

export function GuestUploadDock({ slug, guestId, open, uploadEnabled = true, activePage = "album", remaining: initialRemaining = 50 }: { slug: string; guestId: string; open: boolean; uploadEnabled?: boolean; activePage?: "album" | "info"; remaining?: number }) {
  const [camera, setCamera] = useState(false); const [file, setFile] = useState<File | null>(null); const [chooseSource, setChooseSource] = useState(false); const input = useRef<HTMLInputElement>(null); const router = useRouter();
  const refreshUploaded = useCallback(() => router.refresh(), [router]);
  const [toast, setToast] = useState(""); const [failedItem, setFailedItem] = useState<QueueItem | null>(null); const closeToast = useCallback(() => { setToast(""); setFailedItem(null); }, []); const notifyFailed = useCallback((item: QueueItem) => { setFailedItem(item); setToast(item.error ?? "Foto gagal dikirim."); }, []);
  const { remaining, enqueue, process, retry, remove } = useUploadQueue(slug, guestId, initialRemaining, refreshUploaded, notifyFailed); const [busy, setBusy] = useState(false); const [progress, setProgress] = useState(0); const [message, setMessage] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const previewRef = useRef("");
  useEffect(() => () => { if (previewRef.current) URL.revokeObjectURL(previewRef.current); }, []);
  useEffect(() => {
    if (!file || !previewUrl) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function closeOnEscape(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape" && !busy) { setFile(null); clearPreview(); if (input.current) input.current.value = ""; }
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener("keydown", closeOnEscape); };
  }, [busy, file, previewUrl]);
  function clearPreview() { if (previewRef.current) URL.revokeObjectURL(previewRef.current); previewRef.current = ""; setPreviewUrl(""); }
  function setPreview(selected: File | null) {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = selected ? URL.createObjectURL(selected) : "";
    setPreviewUrl(previewRef.current);
  }
  function pickPhoto(useCamera: boolean) {
    if (input.current) { input.current.value = ""; if (useCamera) input.current.setAttribute("capture", "environment"); else input.current.removeAttribute("capture"); input.current.click(); }
    setChooseSource(false); setCamera(useCamera);
  }
  async function send() {
    if (!file || busy) return;
    setBusy(true); setMessage(""); setFailedItem(null); setToast("");
    let queued = false;
    try {
      if (remaining < 1) throw new Error("Kuota foto Anda sudah tercapai.");
      const item = await enqueue(file);
      queued = true;
      setProgress(0);
      const result = await process(item, setProgress);
      if (result === "failed") { setFile(null); clearPreview(); setCamera(false); if (input.current) input.current.value = ""; return; }
      if (result === "done") {
        setFile(null); clearPreview(); setCamera(false); if (input.current) input.current.value = ""; setFailedItem(null); setToast("Foto sudah masuk ke album.");
        if (activePage === "info") router.push(`/e/${slug}/upload`);
        else router.refresh();
      } else {
        setToast("Foto sedang dikirim.");
      }
    } catch (error) { if (queued) { setFile(null); clearPreview(); if (input.current) input.current.value = ""; } setToast(error instanceof Error ? error.message : "Foto belum masuk album. Silakan coba lagi."); } finally { setBusy(false); }
  }
  if (!open) return null;
  return <>{busy && <UploadProgress progress={progress} />}{toast && <UploadToast message={toast} onClose={closeToast} onRetry={failedItem ? async () => { if (await retry(failedItem)) { setFailedItem(null); closeToast(); } } : undefined} onRemove={failedItem ? async () => { if (await remove(failedItem.id)) { setFailedItem(null); closeToast(); } } : undefined} />}<BrowserGuide />{file && previewUrl && <section role="dialog" aria-modal="true" aria-label="Pratinjau foto pilihan" className="fixed inset-0 z-[100] flex h-[100dvh] max-h-[100dvh] w-screen flex-col items-center overflow-hidden bg-[var(--color-text)] px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-0 text-[var(--color-background)]"><div className="absolute inset-x-0 top-0 z-20 flex w-full justify-between bg-[var(--color-text)] px-4 pb-3 pt-[max(1.25rem,env(safe-area-inset-top))]"><button type="button" autoFocus onClick={() => { setFile(null); clearPreview(); if (input.current) input.current.value = ""; }} disabled={busy} className="guest-pill min-h-11 rounded-full bg-[var(--color-background)] px-4 text-sm font-semibold text-[var(--color-text)] shadow-lg disabled:opacity-60">Batal</button><button type="button" onClick={() => pickPhoto(true)} disabled={busy} className="guest-pill min-h-11 rounded-full bg-[var(--color-secondary)] px-4 text-sm font-semibold text-[var(--color-text)] shadow-lg disabled:opacity-60">Ambil ulang</button></div><div className="relative flex min-h-0 w-full min-w-0 flex-1 items-center justify-center px-2 pb-28 pt-[max(5rem,calc(env(safe-area-inset-top)+4rem))]"><img src={previewUrl} alt={`Pratinjau ${file.name}`} className={`block max-h-full w-auto max-w-full rounded-2xl object-contain shadow-2xl transition duration-300 ${busy ? "scale-[1.02] blur-md" : ""}`}/>{busy && <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-2xl bg-black/25" role="status" aria-live="polite"><span aria-hidden="true" className="size-12 animate-spin rounded-full border-4 border-white/30 border-t-white"/><span className="rounded-full bg-black/45 px-4 py-2 text-sm font-semibold">Mengirim foto...</span></div>}</div><div className="absolute bottom-[7rem] left-4 right-4 flex flex-col items-center gap-1">{message && !busy && <p role="alert" className="max-w-md text-center text-sm text-[var(--color-background)]">{message}</p>}</div><button type="button" onClick={() => void send()} disabled={busy} aria-label="Bagikan momen" className="guest-pill absolute bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-1/2 z-20 grid size-24 -translate-x-1/2 place-items-center rounded-full border-4 border-[var(--color-background)]/70 bg-[var(--color-accent)] px-4 text-center text-sm font-bold leading-tight text-[var(--color-text)] shadow-[0_10px_30px_var(--theme-shadow)] transition hover:scale-105 disabled:cursor-wait disabled:opacity-70"><span className="flex flex-col items-center gap-1">{busy ? <><span aria-hidden="true" className="size-5 animate-spin rounded-full border-2 border-[var(--color-text)]/30 border-t-[var(--color-text)]" /><span className="text-[11px]">Mengirim</span></> : <>Bagikan<span>momen</span></>}</span></button></section>}{!file && <div className="guest-bottom-nav fixed inset-x-4 bottom-4 z-30 mx-auto max-w-md rounded-full border border-white/80 bg-[var(--guest-glass-powder)] px-3 pt-2 shadow-[0_10px_35px_var(--theme-shadow)] backdrop-blur-2xl"><nav aria-label="Navigasi album tamu" className="flex items-center justify-around gap-2">
    <a href={`/e/${slug}/upload`} aria-label="Album" aria-current={activePage === "album" ? "page" : undefined} className={`grid min-h-12 min-w-14 place-items-center rounded-full transition ${activePage === "album" ? "bg-[var(--color-primary)] text-[var(--color-background)]" : "text-[var(--color-primary)]"}`}><Icon name="album" /></a>
     {uploadEnabled && remaining > 0 && <button type="button" onClick={() => { setMessage(""); setFile(null); clearPreview(); setChooseSource((current) => !current); }} aria-label="Tambah foto, buka kamera atau galeri" aria-expanded={chooseSource} className="-mt-5 grid size-16 shrink-0 place-items-center rounded-full border-4 border-[var(--color-background)] bg-[var(--color-accent)] text-[var(--color-text)] shadow-lg transition hover:scale-105"><Icon name="add" /></button>}
    <a href={`/e/${slug}/about`} aria-label="Informasi Point of Happiness" aria-current={activePage === "info" ? "page" : undefined} className={`grid min-h-12 min-w-14 place-items-center rounded-full transition ${activePage === "info" ? "bg-[var(--color-primary)] text-[var(--color-background)]" : "text-[var(--color-primary)]"}`}><Icon name="profile" /></a>
    </nav>{chooseSource && <div className="absolute bottom-20 left-1/2 z-40 flex -translate-x-1/2 gap-3 rounded-full bg-[var(--color-background)]/20 p-2 backdrop-blur-md"><button type="button" onClick={() => pickPhoto(true)} className="guest-pill grid size-14 place-items-center rounded-full bg-[var(--color-background)] text-[var(--color-text)] shadow-lg" aria-label="Buka kamera"><Icon name="camera" /></button><button type="button" onClick={() => pickPhoto(false)} className="guest-pill grid size-14 place-items-center rounded-full bg-[var(--color-background)] text-[var(--color-text)] shadow-lg" aria-label="Buka galeri"><Icon name="gallery" /></button></div>}</div>}<input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif" capture={camera ? "environment" : undefined} className="sr-only" onChange={(event) => { const selectedFile = event.currentTarget.files?.[0] ?? null; event.currentTarget.value = ""; if (selectedFile) { setMessage(""); setFile(selectedFile); setPreview(selectedFile); } }} /></>;
}




