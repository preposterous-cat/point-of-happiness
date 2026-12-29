"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";

type Photo = { id: string; guest_id: string; created_at: string; guests?: { name: string } | null };

export function PhotoCard({ slug, photo, index, onOpen, onKeyDown }: { slug: string; photo: Photo; index: number; onOpen: () => void; onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void }) {
  const [loaded, setLoaded] = useState(false);
  const image = useRef<HTMLImageElement>(null);
  const date = new Date(photo.created_at);
  useEffect(() => { if (image.current?.complete && image.current.naturalWidth > 0) setLoaded(true); }, []);
  return <button type="button" onClick={onOpen} onKeyDown={onKeyDown} aria-label={`Lihat foto ${index + 1} ukuran penuh`} className={`group relative block h-fit w-full min-w-0 overflow-visible rounded-sm border border-[#e7dfd0] bg-[#fffdf8] p-2 pb-10 text-left text-[var(--color-text)] shadow-[0_6px_18px_rgba(45,39,32,0.18)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_12px_28px_rgba(45,39,32,0.24)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-focus)] ${index % 3 === 1 ? "rotate-[1.2deg]" : index % 3 === 2 ? "-rotate-[0.8deg]" : "rotate-[-0.5deg]"}`}>
    <span className="relative block overflow-hidden bg-[var(--color-soft)]">
      {!loaded && <span aria-hidden="true" className="absolute inset-0 min-h-40 animate-pulse bg-gradient-to-br from-[var(--color-soft)] via-[var(--color-surface)] to-[var(--color-background)]" />}
      <img ref={image} src={`/api/guest/events/${slug}/photos?id=${encodeURIComponent(photo.id)}`} alt={`Foto acara, ${date.toLocaleDateString("id-ID", { dateStyle: "medium", timeZone: "Asia/Jakarta" })}`} loading={index < 4 ? "eager" : "lazy"} onLoad={() => setLoaded(true)} onError={() => setLoaded(true)} className={`block h-auto w-full object-contain transition-opacity duration-300 ${loaded ? "opacity-100" : "min-h-40 opacity-0"}`} />
    </span>
    <span className="mt-3 block px-1 text-[11px] font-medium leading-tight text-[#3f3831]"><span className="block truncate">Kenangan dari {photo.guests?.name ?? "seorang tamu"}</span><time className="mt-1 block text-[10px] text-[#74695e]">{date.toLocaleDateString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" })}</time></span>
  </button>;
}
