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
  const sentinel = useRef<HTMLDivElement>(null);
  const timelineTop = useRef<HTMLDivElement>(null);
  const [newCount, setNewCount] = useState(0);
  const seenIds = useRef(new Set(initialPhotos.map((photo) => photo.id)));
  const pending = useRef<Photo[]>([]);
  const refreshNew = useCallback(async () => {
    const response = await fetch(`/api/guest/events/${slug}/photos?latest=1`, { cache: "no-store" });
    if (!response.ok) return;
    const result = await response.json() as { photos: Photo[] };
    const additions = result.photos.filter((photo) => !seenIds.current.has(photo.id) && !photos.some((item) => item.id === photo.id) && !pending.current.some((item) => item.id === photo.id));
    if (additions.length) { pending.current = [...additions, ...pending.current]; setNewCount(pending.current.length); }
  }, [photos, slug]);
  useEffect(() => { const timer = window.setInterval(() => void refreshNew(), 15000); return () => window.clearInterval(timer); }, [refreshNew]);
  function showNew() {
    const additions = pending.current; pending.current = [];
    setPhotos((current) => {
      const unseen = additions.filter((photo) => !current.some((item) => item.id === photo.id));
      unseen.forEach((photo) => seenIds.current.add(photo.id));
      return [...unseen, ...current];
    }); setNewCount(0);
    timelineTop.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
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
  const newButton = newCount > 0 && !selected && typeof document !== "undefined" ? createPortal(<button type="button" onClick={showNew} className="guest-pill fixed left-1/2 top-[max(1rem,env(safe-area-inset-top))] z-[110] -translate-x-1/2 border border-white/80 bg-[var(--color-secondary)] px-5 py-3 text-sm font-semibold text-[var(--color-text)] shadow-[0_8px_24px_var(--theme-shadow)]">↓ {newCount} foto terbaru</button>, document.body) : null;
  const visiblePhotos = filterMine ? photos.filter((photo) => photo.guest_id === guestId) : photos;
  if (!galleryOpen) return <p className="rounded-2xl bg-[var(--guest-glass)] p-5 text-base text-[var(--color-text)]">Masa akses galeri acara ini sudah berakhir.</p>;
  return <>{newButton}<div ref={timelineTop} className="scroll-mt-4"/><div role="group" aria-label="Filter foto" className="mb-4 flex rounded-full bg-[var(--color-background)]/60 p-1"><button type="button" aria-pressed={!filterMine} onClick={() => setFilterMine(false)} className={`guest-pill min-h-11 flex-1 px-4 text-sm font-medium ${!filterMine ? "bg-[var(--color-primary)] text-[var(--color-background)]" : "text-[var(--color-text)]"}`}>Semua</button><button type="button" aria-pressed={filterMine} onClick={() => setFilterMine(true)} className={`guest-pill min-h-11 flex-1 px-4 text-sm font-medium ${filterMine ? "bg-[var(--color-primary)] text-[var(--color-background)]" : "text-[var(--color-text)]"}`}>Kenangan dari kamu</button></div>{visiblePhotos.length === 0 ? <div className="rounded-[var(--guest-radius)] bg-[var(--color-background)]/60 px-5 py-12 text-center"><p aria-hidden="true" className="mx-auto grid size-12 place-items-center rounded-full bg-[var(--color-soft)] text-xl text-[var(--color-text)]">✦</p><p className="mt-4 font-serif text-2xl text-[var(--color-text)]">{filterMine && hasMore ? "Mencari kenanganmu..." : filterMine ? "Belum ada fotomu" : "Momen pertama menunggu"}</p><p className="mt-2 text-base text-[var(--color-text)]">{filterMine && hasMore ? "Memuat foto yang kamu bagikan." : filterMine ? "Foto yang kamu bagikan akan muncul di sini." : "Ambil atau pilih foto untuk membuka album kenangan bersama."}</p></div> : <div className="grid grid-cols-1 items-start gap-4">{visiblePhotos.map((photo, index) => <PhotoCard key={photo.id} slug={slug} photo={photo} index={index} onOpen={() => setSelected(photo)} onKeyDown={(event) => openPhoto(event, photo)} />)}</div>}<div ref={sentinel} className="h-12" aria-live="polite">{loading ? <p className="pt-3 text-center text-base text-[var(--color-text)]">Memuat kenangan...</p> : !hasMore ? <p className="pt-3 text-center text-base text-[var(--color-text)]">{filterMine ? "Tidak ada foto lainnya." : "Anda sudah melihat semua foto."}</p> : null}</div>{selected && createPortal(<div role="presentation" onClick={(event) => { if (event.target === event.currentTarget) { setSelected(null); setSelectedImage(null); } }} className="fixed inset-0 z-[100] flex min-h-[100vh] min-h-[100dvh] w-screen items-center justify-center bg-[var(--color-text)]/85 px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] backdrop-blur-sm"><section role="dialog" aria-modal="true" aria-label="Foto ukuran penuh" className="relative flex max-h-[calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom)-2rem)] w-full max-w-5xl flex-col items-center"><button type="button" autoFocus onClick={closePhoto} aria-label="Tutup foto" className="absolute right-0 top-0 z-10 grid size-11 place-items-center rounded-full border border-white/30 bg-[var(--color-text)]/50 text-2xl text-[var(--color-background)] hover:bg-[var(--color-text)]/70 focus-visible:outline-2 focus-visible:outline-white">×</button>{selectedImage?.id === selected.id && selectedImage.url !== "error" ? <img src={selectedImage.url} alt={`Foto acara, ${new Date(selected.created_at).toLocaleDateString("id-ID", { dateStyle: "full", timeZone: "Asia/Jakarta" })}`} className="block h-auto max-h-[calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom)-6rem)] w-auto max-w-full rounded-xl object-contain shadow-2xl"/> : <p className="py-20 text-base text-[var(--color-background)]">{selectedImage?.id === selected.id && selectedImage.url === "error" ? "Foto tidak dapat dimuat." : "Memuat foto..."}</p>}<p className="mt-3 text-base font-medium text-[var(--color-background)]">Kenangan dari {selected.guests?.name ?? "seorang tamu"}</p><p className="mt-1 text-sm text-[var(--color-background)]/85">{new Date(selected.created_at).toLocaleDateString("id-ID", { dateStyle: "full", timeZone: "Asia/Jakarta" })}</p></section></div>, document.body)}</>;
}
