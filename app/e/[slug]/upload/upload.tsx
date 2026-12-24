"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { UploadProgress } from "./progress";

async function uploadPhoto(slug: string, file: File, progress: (value: number) => void) {
  const prepared = await fetch(`/api/guest/events/${slug}/photos/prepare`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: file.type, size: file.size }) });
  const data = await prepared.json().catch(() => null) as { id?: string; key?: string; uploadUrl?: string; type?: string; size?: number; error?: string } | null;
  if (!prepared.ok || !data?.id || !data.key || !data.uploadUrl || !data.type) throw new Error(data?.error ?? "Upload belum dapat disiapkan.");
  try { await new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest(); request.open("PUT", data.uploadUrl!); request.setRequestHeader("Content-Type", data.type!);
    request.upload.onprogress = (event) => { if (event.lengthComputable) progress(Math.round(event.loaded / event.total * 100)); };
    request.onload = () => request.status >= 200 && request.status < 300 ? resolve() : reject(new Error("Upload ke penyimpanan gagal. Periksa koneksi dan pengaturan R2 CORS."));
    request.onerror = () => reject(new Error(`Koneksi ke penyimpanan gagal (${request.status || "CORS/jaringan"}). Periksa pengaturan R2 CORS.`)); request.send(file);
  }); } catch (error) {
    await fetch(`/api/guest/events/${slug}/photos/cancel`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: data.id }) }).catch(() => undefined);
    throw error;
  }
  let completed: Response;
  try { completed = await fetch(`/api/guest/events/${slug}/photos/complete`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: data.id, key: data.key, type: data.type, size: data.size }) }); }
  catch (error) {
    await fetch(`/api/guest/events/${slug}/photos/cancel`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: data.id }) }).catch(() => undefined);
    throw error;
  }
  const result = await completed.json().catch(() => null) as { error?: string } | null;
  if (!completed.ok) {
    await fetch(`/api/guest/events/${slug}/photos/cancel`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: data.id }) }).catch(() => undefined);
    throw new Error(result?.error ?? "Upload belum dapat diselesaikan.");
  }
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
    return new File([blob], `${file.name.replace(/\.[^.]+$/, "")}.jpg`, { type: blob.type });
  } finally { bitmap.close(); }
}

export function GuestUpload({ slug }: { slug: string }) {
  const router = useRouter(); const [busy, setBusy] = useState(false); const [message, setMessage] = useState(""); const [progress, setProgress] = useState(0);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return; setBusy(true); setMessage("");
    try {
      const formElement = event.currentTarget; const form = new FormData(formElement); const selected = form.get("photo");
      if (!(selected instanceof File)) throw new Error("Pilih satu foto terlebih dahulu.");
      const compressed = await toUploadFile(selected); setProgress(0);
      await uploadPhoto(slug, compressed, setProgress);
      formElement.reset(); setMessage("Foto berhasil ditambahkan ke album."); router.refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Foto tidak dapat diproses. Silakan coba lagi."); } finally { setBusy(false); setProgress(0); }
  }
  return <><form onSubmit={submit} className="guest-glass mt-6 rounded-[var(--guest-radius)] p-4"><label className="block text-base font-medium text-[var(--color-text)]">Pilih foto<input required type="file" name="photo" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif" capture="environment" className="mt-3 block w-full text-sm file:mr-4 file:min-h-11 file:rounded-full file:border-0 file:bg-[var(--color-background)] file:px-4 file:font-medium file:text-[var(--color-text)]" /></label><p className="mt-2 text-sm text-[var(--color-text)]">JPG, PNG, WebP, HEIC · maksimal 10 MB sebelum diproses</p>{message && <p role="status" className="mt-3 text-base text-[var(--color-text)]">{message}</p>}<button disabled={busy} className="guest-pill mt-4 min-h-12 w-full bg-[var(--color-primary)] px-5 text-base font-medium text-[var(--color-background)] disabled:opacity-60">{busy ? "Memproses & mengunggah..." : "Tambahkan ke album"}</button></form>{busy && <UploadProgress progress={progress} />}</>;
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

export function GuestUploadDock({ slug, open, uploadEnabled = true, activePage = "album" }: { slug: string; open: boolean; uploadEnabled?: boolean; activePage?: "album" | "info" }) {
  const [camera, setCamera] = useState(false); const [file, setFile] = useState<File | null>(null); const [chooseSource, setChooseSource] = useState(false); const input = useRef<HTMLInputElement>(null); const router = useRouter();
  const [busy, setBusy] = useState(false); const [message, setMessage] = useState(""); const [progress, setProgress] = useState(0);
  const [previewUrl, setPreviewUrl] = useState("");
  const previewRef = useRef("");
  useEffect(() => () => { if (previewRef.current) URL.revokeObjectURL(previewRef.current); }, []);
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
    setBusy(true); setMessage("");
    try {
      const compressed = await toUploadFile(file); setProgress(0);
      await uploadPhoto(slug, compressed, setProgress);
      setFile(null); clearPreview(); setCamera(false); if (input.current) input.current.value = ""; setMessage("Momen berhasil dibagikan.");
      if (activePage === "info") router.push(`/e/${slug}/upload`);
      else router.refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Foto tidak dapat diproses. Coba file lain."); } finally { setBusy(false); setProgress(0); }
  }
  if (!open) return null;
  return <>{file && previewUrl && <section role="dialog" aria-modal="true" aria-label="Pratinjau foto pilihan" className="fixed inset-0 z-[100] flex min-h-[100vh] min-h-[100dvh] w-screen flex-col items-center justify-center bg-[var(--color-text)]/90 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] backdrop-blur-sm"><img src={previewUrl} alt={`Pratinjau ${file.name}`} className="block h-auto max-h-[calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom)-8rem)] w-auto max-w-full rounded-2xl object-contain shadow-2xl"/><p className="mt-4 w-full max-w-md truncate text-center text-sm text-[var(--color-background)]">{file.name}</p>{message && <p role="alert" className="mt-2 max-w-md text-center text-sm text-[var(--color-background)]">{message}</p>}<div className="mt-4 grid w-full max-w-md grid-cols-3 gap-2"><button type="button" onClick={() => { setFile(null); clearPreview(); if (input.current) input.current.value = ""; }} disabled={busy} className="guest-pill min-h-12 bg-[var(--color-background)] px-3 text-sm font-medium text-[var(--color-text)] disabled:opacity-60">Batal</button><button type="button" onClick={() => pickPhoto(true)} disabled={busy} className="guest-pill min-h-12 bg-[var(--color-secondary)] px-3 text-sm font-medium text-[var(--color-text)] disabled:opacity-60">Ambil ulang</button><button type="button" onClick={() => void send()} disabled={busy} className="guest-pill min-h-12 bg-[var(--color-primary)] px-3 text-sm font-medium text-[var(--color-background)] disabled:opacity-60">{busy ? "Mengirim..." : "Bagikan momen"}</button></div></section>}{!file && <div className="guest-bottom-nav fixed inset-x-4 bottom-4 z-30 mx-auto max-w-md rounded-full border border-white/80 bg-[var(--guest-glass-powder)] px-3 pt-2 shadow-[0_10px_35px_var(--theme-shadow)] backdrop-blur-2xl"><nav aria-label="Navigasi album tamu" className="flex items-center justify-around gap-2">
    <a href={`/e/${slug}/upload`} aria-label="Album" aria-current={activePage === "album" ? "page" : undefined} className={`grid min-h-12 min-w-14 place-items-center rounded-full transition ${activePage === "album" ? "bg-[var(--color-primary)] text-[var(--color-background)]" : "text-[var(--color-primary)]"}`}><Icon name="album" /></a>
    {uploadEnabled && <button type="button" onClick={() => { setMessage(""); setFile(null); clearPreview(); setChooseSource((current) => !current); }} aria-label="Tambah foto, buka kamera atau galeri" aria-expanded={chooseSource} className="-mt-5 grid size-16 shrink-0 place-items-center rounded-full border-4 border-[var(--color-background)] bg-[var(--color-accent)] text-[var(--color-text)] shadow-lg transition hover:scale-105"><Icon name="add" /></button>}
    <a href={`/e/${slug}/about`} aria-label="Informasi Point of Happiness" aria-current={activePage === "info" ? "page" : undefined} className={`grid min-h-12 min-w-14 place-items-center rounded-full transition ${activePage === "info" ? "bg-[var(--color-primary)] text-[var(--color-background)]" : "text-[var(--color-primary)]"}`}><Icon name="profile" /></a>
  </nav>{chooseSource && <div className="grid grid-cols-2 gap-2 px-2 pb-2"><button type="button" onClick={() => pickPhoto(true)} className="guest-pill flex min-h-11 items-center justify-center gap-2 bg-[var(--color-background)] text-sm font-medium text-[var(--color-text)]"><Icon name="camera"/>Kamera</button><button type="button" onClick={() => pickPhoto(false)} className="guest-pill flex min-h-11 items-center justify-center gap-2 bg-[var(--color-background)] text-sm font-medium text-[var(--color-text)]"><Icon name="gallery"/>Galeri</button></div>}{message && <p role="status" className="px-3 pb-2 text-center text-sm text-[var(--color-text)]">{message}</p>}</div>}<input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif" capture={camera ? "environment" : undefined} className="sr-only" onChange={(event) => { const selectedFile = event.currentTarget.files?.[0] ?? null; event.currentTarget.value = ""; if (selectedFile) { setMessage(""); setFile(selectedFile); setPreview(selectedFile); } }} />{busy && <UploadProgress progress={progress} />}</>;
}
