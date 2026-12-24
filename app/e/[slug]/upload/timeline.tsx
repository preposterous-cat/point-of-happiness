"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";

type Photo = { id: string; created_at: string };

export function Timeline({ slug, initialPhotos, initialHasMore, galleryOpen }: { slug: string; initialPhotos: Photo[]; initialHasMore: boolean; galleryOpen: boolean }) {
  const [photos, setPhotos] = useState(initialPhotos);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<Photo | null>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const loadMore = useCallback(async () => {
    if (!hasMore || loading) return;
    setLoading(true);
    try {
      const cursor = photos.at(-1);
      const query = new URLSearchParams({ ...(cursor ? { before: cursor.created_at, beforeId: cursor.id } : {}) });
      query.set("feed", "1");
      const response = await fetch(`/api/guest/events/${slug}/photos?${query}`, { cache: "no-store" });
      if (!response.ok) return;
      const result = await response.json() as { photos: Photo[]; hasMore: boolean };
      setPhotos((current) => [...current, ...result.photos.filter((photo) => !current.some((item) => item.id === photo.id))]);
      setHasMore(result.hasMore);
    } finally { setLoading(false); }
  }, [hasMore, loading, photos, slug]);
  useEffect(() => {
    const element = sentinel.current;
    if (!element || !hasMore) return;
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) void loadMore(); }, { rootMargin: "500px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, [hasMore, loadMore]);
  useEffect(() => {
    if (!selected) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function closeOnEscape(event: globalThis.KeyboardEvent) { if (event.key === "Escape") setSelected(null); }
    window.addEventListener("keydown", closeOnEscape);
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener("keydown", closeOnEscape); };
  }, [selected]);
  function openPhoto(event: KeyboardEvent<HTMLButtonElement>, photo: Photo) {
    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setSelected(photo); }
  }
  if (!galleryOpen) return <p className="mt-5 rounded-2xl border border-[#dce6df] bg-white p-5 text-sm text-zinc-600">Masa akses galeri acara ini sudah berakhir.</p>;
  if (!photos.length) return <div className="mt-5 rounded-2xl border border-dashed border-[#b7c9bb] bg-white px-6 py-12 text-center"><p aria-hidden="true" className="mx-auto grid size-12 place-items-center rounded-full bg-[#edf3ee] text-xl text-[#315b43]">✦</p><p className="mt-4 font-serif text-xl text-zinc-900">Momen pertama menunggu</p><p className="mt-2 text-sm text-zinc-600">Ambil atau pilih foto untuk membuka album kenangan bersama.</p></div>;
  return <><div className="mt-5 grid grid-cols-1 items-start gap-3">{photos.map((photo, index) => <button key={photo.id} type="button" onClick={() => setSelected(photo)} onKeyDown={(event) => openPhoto(event, photo)} aria-label={`Lihat foto ${index + 1} ukuran penuh`} className="group relative block h-fit w-full min-w-0 overflow-hidden rounded-[1.15rem] border border-white/80 bg-[#e8eee9] text-left shadow-[0_5px_18px_rgba(49,91,67,.09)] transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(49,91,67,.16)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#42634d]"><img src={`/api/guest/events/${slug}/photos?id=${encodeURIComponent(photo.id)}`} alt={`Foto acara, ${new Date(photo.created_at).toLocaleDateString("id-ID", { dateStyle: "medium" })}`} loading={index < 4 ? "eager" : "lazy"} className="block h-auto w-full rounded-[1.15rem] transition duration-500 ease-out group-hover:scale-[1.025]"/><span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-[1.15rem] bg-gradient-to-t from-[#17281d]/45 via-transparent to-white/5 opacity-60 transition-opacity group-hover:opacity-100"/><span className="absolute inset-x-0 bottom-0 px-3 pb-3 pt-8 text-[11px] font-medium text-white drop-shadow-sm">{new Date(photo.created_at).toLocaleDateString("id-ID", { day: "numeric", month: "short" })}</span><span aria-hidden="true" className="absolute right-2 top-2 grid size-7 place-items-center rounded-full border border-white/50 bg-white/65 text-xs text-[#315b43] opacity-0 backdrop-blur-sm transition-opacity group-hover:opacity-100">↗</span></button>)}</div><div ref={sentinel} className="h-12" aria-live="polite">{loading ? <p className="pt-3 text-center text-xs text-zinc-500">Memuat kenangan…</p> : !hasMore ? <p className="pt-3 text-center text-xs text-zinc-500">Anda sudah melihat semua foto.</p> : null}</div>{selected && <div role="presentation" onClick={(event) => { if (event.target === event.currentTarget) setSelected(null); }} className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/85 p-3 backdrop-blur-sm sm:p-8"><section role="dialog" aria-modal="true" aria-label="Foto ukuran penuh" className="relative flex max-h-[92dvh] w-full max-w-5xl flex-col items-center"><button type="button" autoFocus onClick={() => setSelected(null)} aria-label="Tutup foto" className="absolute -right-1 -top-12 z-10 grid size-11 place-items-center rounded-full border border-white/30 bg-white/10 text-2xl text-white hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white">×</button><img src={`/api/guest/events/${slug}/photos?id=${encodeURIComponent(selected.id)}`} alt={`Foto acara, ${new Date(selected.created_at).toLocaleDateString("id-ID", { dateStyle: "full" })}`} className="max-h-[82dvh] w-auto max-w-full rounded-xl object-contain shadow-2xl"/><p className="mt-3 text-xs text-white/80">{new Date(selected.created_at).toLocaleDateString("id-ID", { dateStyle: "full" })}</p></section></div>}</>;
}
