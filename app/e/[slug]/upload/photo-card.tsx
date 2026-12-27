"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";

type Photo = { id: string; guest_id: string; created_at: string; guests?: { name: string } | null };

export function PhotoCard({ slug, photo, index, onOpen, onKeyDown }: { slug: string; photo: Photo; index: number; onOpen: () => void; onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void }) {
  const [loaded, setLoaded] = useState(false);
  const image = useRef<HTMLImageElement>(null);
  const date = new Date(photo.created_at);
  useEffect(() => {
    if (image.current?.complete && image.current.naturalWidth > 0) setLoaded(true);
  }, []);
  return <button type="button" onClick={onOpen} onKeyDown={onKeyDown} aria-label={`Lihat foto ${index + 1} ukuran penuh`} className="group relative block h-fit w-full min-w-0 overflow-hidden rounded-[20px] border border-white/80 bg-[var(--color-surface)] text-left shadow-[0_5px_18px_var(--theme-shadow)] transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_var(--theme-shadow)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-focus)]">
    {!loaded && <span aria-hidden="true" className="absolute inset-0 min-h-56 animate-pulse bg-gradient-to-br from-[var(--color-soft)] via-[var(--color-surface)] to-[var(--color-background)]"><span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-2xl text-[var(--color-primary)]">✦</span></span>}
    <img ref={image} src={`/api/guest/events/${slug}/photos?id=${encodeURIComponent(photo.id)}`} alt={`Foto acara, ${date.toLocaleDateString("id-ID", { dateStyle: "medium", timeZone: "Asia/Jakarta" })}`} loading={index < 4 ? "eager" : "lazy"} onLoad={() => setLoaded(true)} onError={() => setLoaded(true)} className={`block h-auto w-full rounded-[1.15rem] object-contain transition-opacity duration-300 ${loaded ? "opacity-100" : "min-h-56 opacity-0"}`} />
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-[1.15rem] bg-gradient-to-t from-[var(--color-text)]/45 via-transparent to-white/5 opacity-60 transition-opacity group-hover:opacity-100" />
    <span className="absolute inset-x-0 top-0 flex items-start justify-between gap-3 bg-[var(--color-background)]/90 px-3 py-2 text-xs font-medium text-[var(--color-text)] backdrop-blur-sm"><span className="truncate">Kenangan dari {photo.guests?.name ?? "seorang tamu"}</span><time className="shrink-0">{date.toLocaleDateString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" })}</time></span>
    <span aria-hidden="true" className="absolute right-2 top-2 grid size-7 place-items-center rounded-full border border-white/50 bg-[var(--color-background)]/65 text-xs text-[var(--color-primary)] opacity-0 backdrop-blur-sm transition-opacity group-hover:opacity-100">↗</span>
  </button>;
}
