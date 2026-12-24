"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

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
  const router = useRouter(); const [busy, setBusy] = useState(false); const [message, setMessage] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return; setBusy(true); setMessage("");
    try {
      const formElement = event.currentTarget; const form = new FormData(formElement); const selected = form.get("photo");
      if (!(selected instanceof File)) throw new Error("Pilih satu foto terlebih dahulu.");
      form.set("photo", await toUploadFile(selected));
      const response = await fetch(`/api/guest/events/${slug}/photos`, { method: "POST", body: form });
      const result = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) { setMessage(result?.error ?? "Gagal mengunggah foto."); return; }
      formElement.reset(); setMessage("Foto berhasil ditambahkan ke album."); router.refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Foto tidak dapat diproses. Silakan coba lagi."); } finally { setBusy(false); }
  }
  return <form onSubmit={submit} className="mt-8 rounded-2xl border border-[#dce6df] bg-[#f5f8f5] p-5 sm:p-6"><label className="block text-sm font-semibold">Pilih atau jepret foto<input required type="file" name="photo" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif" capture="environment" className="mt-3 block w-full text-sm file:mr-4 file:min-h-10 file:rounded-lg file:border-0 file:bg-white file:px-4 file:font-semibold file:text-[#315b43]" /></label><p className="mt-2 text-xs text-zinc-600">Bisa pilih dari galeri atau buka kamera · JPG, PNG, WebP, HEIC · maksimal 10 MB sebelum diproses</p>{message && <p role="status" className="mt-3 text-sm text-zinc-700">{message}</p>}<button disabled={busy} className="mt-5 min-h-11 rounded-lg bg-[#315b43] px-5 text-sm font-semibold text-white disabled:opacity-60">{busy ? "Memproses & mengunggah..." : "Tambahkan ke album"}</button></form>;
}

export function GuestUploadDock({ slug, open }: { slug: string; open: boolean }) {
  const [camera, setCamera] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function send() {
    if (!file || busy) return;
    setBusy(true); setMessage("");
    try {
      const form = new FormData(); form.set("photo", await toUploadFile(file));
      const response = await fetch(`/api/guest/events/${slug}/photos`, { method: "POST", body: form });
      const result = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) { setMessage(result?.error ?? "Foto gagal diunggah."); return; }
      setFile(null); setCamera(false); setMessage("Momen berhasil dibagikan."); router.refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Foto tidak dapat diproses. Coba file lain."); } finally { setBusy(false); }
  }
  if (!open) return null;
  return <><div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#dce6df] bg-white/95 px-4 pb-[max(env(safe-area-inset-bottom),0.75rem)] pt-3 shadow-[0_-12px_35px_rgba(36,71,51,.12)] backdrop-blur-md"><div className="mx-auto flex max-w-xl items-center gap-3"><button type="button" onClick={() => { setCamera(true); input.current?.click(); }} disabled={busy} className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-[#315b43] px-4 text-sm font-semibold text-white shadow-sm hover:bg-[#244733] disabled:opacity-60"><span aria-hidden="true" className="text-lg">◉</span>{file ? "Ambil ulang" : "Jepret foto"}</button><button type="button" onClick={() => { setCamera(false); input.current?.click(); }} disabled={busy} className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl border border-[#b7c9bb] bg-[#f5f8f5] px-4 text-sm font-semibold text-[#315b43] disabled:opacity-60"><span aria-hidden="true" className="text-lg">▧</span>Pilih foto</button>{file && <button type="button" onClick={() => void send()} disabled={busy} className="min-h-12 rounded-2xl bg-[#ead7b4] px-4 text-sm font-semibold text-[#41331f] disabled:opacity-60">{busy ? "Mengirim…" : "Kirim"}</button>}<input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif" capture={camera ? "environment" : undefined} className="sr-only" onChange={(event) => setFile(event.target.files?.[0] ?? null)} /></div>{message && <p role="status" className="mx-auto mt-2 max-w-xl text-center text-xs text-zinc-600">{message}</p>}</div></>;
}
