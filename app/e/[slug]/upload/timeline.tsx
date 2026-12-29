"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { PhotoCard } from "./photo-card";

type Photo = { id: string; guest_id: string; created_at: string; guests?: { name: string } | null };

export function Timeline({ slug, guestId, initialPhotos, initialHasMore, galleryOpen }: { slug: string; guestId: string; initialPhotos: Photo[]; initialHasMore: boolean; galleryOpen: boolean }) {
  const [photos, setPhotos] = useState(initialPhotos);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<Photo | null>(null);
  const [filterMine, setFilterMine] = useState(false);
  const [selectedImage, setSelectedImage] = useState<{ id: string; url: string } | null>(null);
  const [newPhotos, setNewPhotos] = useState<Photo[]>([]);
  const sentinel = useRef<HTMLDivElement>(null);
  const seenIds = useRef(new Set(initialPhotos.map((photo) => photo.id)));
  const newestPhoto = useRef(initialPhotos[0]);
  useEffect(() => { newestPhoto.current = photos[0]; }, [photos]);
  const refreshNew = useCallback(async () => {
    const response = await fetch(`/api/guest/events/${slug}/photos?latest=1`, { cache: "no-store" });
    if (!response.ok) return;
    const result = await response.json() as { photos: Photo[] };
    const newest = newestPhoto.current;
    const additions = result.photos.filter((photo) => !seenIds.current.has(photo.id) && (!newest || photo.created_at > newest.created_at || (photo.created_at === newest.created_at && photo.id > newest.id)));
    if (additions.length) {
      additions.forEach((photo) => seenIds.current.add(photo.id));
      setNewPhotos((current) => [...current, ...additions.filter((photo) => !current.some((item) => item.id === photo.id))].sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id)));
    }
  }, [slug]);
  useEffect(() => { const timer = window.setInterval(() => void refreshNew(), 15_000); return () => window.clearInterval(timer); }, [refreshNew]);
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
      result.photos.forEach((photo) => seenIds.current.add(photo.id));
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
    function closeOnEscape(event: globalThis.KeyboardEvent) { if (event.key === "Escape") { setSelected(null); setSelectedImage(null); } }
    window.addEventListener("keydown", closeOnEscape);
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener("keydown", closeOnEscape); };
  }, [selected]);
  useEffect(() => {
    if (!selected) return;
    let active = true;
    let objectUrl = "";
    fetch(`/api/guest/events/${slug}/photos?id=${encodeURIComponent(selected.id)}&popup=1`, { cache: "no-store" })
      .then((response) => { if (!response.ok) throw new Error("Foto tidak tersedia."); return response.blob(); })
      .then((blob) => { if (!active) return; objectUrl = URL.createObjectURL(blob); setSelectedImage({ id: selected.id, url: objectUrl }); })
      .catch(() => { if (active) setSelectedImage({ id: selected.id, url: "error" }); });
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [selected, slug]);
  function closePhoto() { setSelected(null); setSelectedImage(null); }
  function openPhoto(event: KeyboardEvent<HTMLButtonElement>, photo: Photo) {
    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setSelected(photo); }
  }
  const visiblePhotos = filterMine ? photos.filter((photo) => photo.guest_id === guestId) : photos;
  const showNewPhotos = () => { setPhotos((current) => [...newPhotos, ...current.filter((item) => !newPhotos.some((photo) => photo.id === item.id))].sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id))); setNewPhotos([]); window.requestAnimationFrame(() => window.requestAnimationFrame(() => document.getElementById("guest-photo-grid")?.scrollIntoView({ behavior: "smooth", block: "start" }))); };
  if (!galleryOpen) return <p className="rounded-2xl bg-[var(--guest-glass)] p-5 text-base text-[var(--color-text)]">Masa akses galeri acara ini sudah berakhir.</p>;
  return <><div className="scroll-mt-4"/>{newPhotos.length > 0 && typeof document !== "undefined" && createPortal(<button type="button" onClick={showNewPhotos} className="guest-pill fixed inset-x-4 top-[max(1rem,env(safe-area-inset-top))] z-[120] mx-auto block w-fit rounded-full bg-[var(--color-primary)] px-5 py-3 text-sm font-semibold text-[var(--color-background)] shadow-[0_8px_24px_var(--theme-shadow)]">{newPhotos.length} foto terbaru</button>, document.body)}<div role="group" aria-label="Filter foto" className="mb-4 flex rounded-full bg-[var(--color-background)]/60 p-1"><button type="button" aria-pressed={!filterMine} onClick={() => setFilterMine(false)} className={`guest-pill min-h-11 flex-1 px-4 text-sm font-medium ${!filterMine ? "bg-[var(--color-primary)] text-[var(--color-background)]" : "text-[var(--color-text)]"}`}>Semua</button><button type="button" aria-pressed={filterMine} onClick={() => setFilterMine(true)} className={`guest-pill min-h-11 flex-1 px-4 text-sm font-medium ${filterMine ? "bg-[var(--color-primary)] text-[var(--color-background)]" : "text-[var(--color-text)]"}`}>Kenangan dari kamu</button></div>{visiblePhotos.length === 0 ? <div className="rounded-[var(--guest-radius)] bg-[var(--color-background)]/60 px-5 py-12 text-center"><p aria-hidden="true" className="mx-auto grid size-12 place-items-center rounded-full bg-[var(--color-soft)] text-xl text-[var(--color-text)]">✦</p><p className="mt-4 font-serif text-2xl text-[var(--color-text)]">{filterMine && hasMore ? "Mencari kenanganmu..." : filterMine ? "Belum ada fotomu" : "Momen pertama menunggu"}</p><p className="mt-2 text-base text-[var(--color-text)]">{filterMine && hasMore ? "Memuat foto yang kamu bagikan." : filterMine ? "Foto yang kamu bagikan akan muncul di sini." : "Ambil atau pilih foto untuk membuka album kenangan bersama."}</p></div> : <div id="guest-photo-grid" className="grid grid-cols-2 items-start gap-x-3 gap-y-7 sm:gap-x-5 sm:gap-y-9">{visiblePhotos.map((photo, index) => <div key={photo.id} className="relative min-w-0">{index % 4 === 1 && <svg aria-hidden="true" viewBox="0 0 24 24" className="pointer-events-none absolute -left-4 top-10 z-0 size-5 rotate-[-18deg] fill-[#f2c94c]"><path d="M12 21.35 10.55 20.03C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09A6.02 6.02 0 0 1 16.5 3C19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35Z"/></svg>}{index % 5 === 3 && <svg aria-hidden="true" viewBox="0 0 24 24" className="pointer-events-none absolute -right-4 bottom-16 z-0 size-4 rotate-[14deg] fill-[#5b9dcc]"><path d="M12 21.35 10.55 20.03C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09A6.02 6.02 0 0 1 16.5 3C19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35Z"/></svg>}<div className="relative z-10"><PhotoCard slug={slug} photo={photo} index={index} onOpen={() => setSelected(photo)} onKeyDown={(event) => openPhoto(event, photo)} /></div></div>)}</div>}<div ref={sentinel} className="h-12" aria-live="polite">{loading ? <p className="pt-3 text-center text-base text-[var(--color-text)]">Memuat kenangan...</p> : !hasMore ? <p className="pt-3 text-center text-base text-[var(--color-text)]">{filterMine ? "Tidak ada foto lainnya." : "Anda sudah melihat semua foto."}</p> : null}</div>{selected && createPortal(<div role="presentation" onClick={(event) => { if (event.target === event.currentTarget) { setSelected(null); setSelectedImage(null); } }} className="fixed inset-0 z-[100] flex h-[100dvh] min-h-[100vh] w-screen items-center justify-center overflow-y-auto bg-gradient-to-br from-[#193d72] via-[#2f6da3] to-[#8bb8cf] px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] backdrop-blur-sm"><section role="dialog" aria-modal="true" aria-label="Foto ukuran penuh" className="relative flex max-h-[calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom)-2rem)] w-fit max-w-[min(92vw,52rem)] flex-col items-center rounded-sm border border-[#e7dfd0] bg-[#fffdf8] p-3 pb-10 text-[#3f3831] shadow-2xl"><button type="button" autoFocus onClick={closePhoto} aria-label="Tutup foto" className="absolute right-[-0.75rem] top-[-0.75rem] z-10 grid size-11 place-items-center rounded-full border border-white/60 bg-[#fffdf8] text-2xl text-[var(--color-text)] shadow-lg hover:bg-white focus-visible:outline-2 focus-visible:outline-white">×</button>{selectedImage?.id === selected.id && selectedImage.url !== "error" ? <img src={selectedImage.url} alt={`Foto acara, ${new Date(selected.created_at).toLocaleDateString("id-ID", { dateStyle: "full", timeZone: "Asia/Jakarta" })}`} className="block h-auto max-h-[calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom)-8rem)] w-auto max-w-full object-contain"/> : <div aria-live="polite" className="flex h-64 w-64 items-center justify-center rounded-sm bg-[#eee8dd] text-sm text-[#74695e]"><span className="size-8 animate-pulse rounded-full bg-[#d5c9b7]" aria-hidden="true" />{selectedImage?.id === selected.id && selectedImage.url === "error" && <span className="ml-3">Foto tidak dapat dimuat.</span>}</div>}<p className="mt-3 px-3 text-center text-base font-medium text-[#3f3831]">Kenangan dari {selected.guests?.name ?? "seorang tamu"}</p><p className="mt-1 px-3 text-center text-sm text-[#74695e]">{new Date(selected.created_at).toLocaleDateString("id-ID", { dateStyle: "full", timeZone: "Asia/Jakarta" })}</p></section></div>, document.body)}</>;
}

