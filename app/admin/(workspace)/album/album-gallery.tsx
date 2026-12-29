"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { photoUrl } from "@/app/landing/data";
import { demoAlbumPhotos, formatDateShort, type WorkspaceEvent } from "../workspace-data";

type Row = { id: string; guestId: string | null; guest: string; url: string; caption: string; sharpnessScore: number | null; brightnessScore: number | null };

function guestKey(row: { guestId: string | null; guest: string }) {
  return row.guestId ?? `name:${row.guest}`;
}

function formatPhotoTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });
}

const demoRows: Row[] = demoAlbumPhotos.map((photo) => ({
  id: photo.id,
  guestId: null,
  guest: photo.guest,
  url: photoUrl({ id: photo.photoId, alt: photo.alt }, 900),
  caption: `Pukul ${photo.time} · contoh`,
  sharpnessScore: null,
  brightnessScore: null,
}));

type ApiPhoto = { id: string; guestId?: string | null; guest: string; url: string; createdAt: string; sharpnessScore?: number | null; brightnessScore?: number | null };
type ApiPhotoPage = { photos?: ApiPhoto[]; hasMore?: boolean; next?: { before: string; beforeId: string } | null; total?: number | null; guests?: Array<{ id: string; name: string; count: number }> | null; error?: string };
type ApiGroups = { groups?: Array<{ guestKey: string; guest: string; ids: string[] }>; error?: string };

function toRow(photo: ApiPhoto): Row {
  return { id: photo.id, guestId: photo.guestId ?? null, guest: photo.guest, url: photo.url, caption: formatPhotoTime(photo.createdAt), sharpnessScore: photo.sharpnessScore ?? null, brightnessScore: photo.brightnessScore ?? null };
}

function readFileName(header: string | null, fallback: string) {
  const match = header ? /filename="([^"]+)"/.exec(header) : null;
  return match?.[1] ?? fallback;
}

function PhotoSkeleton() {
  return (
    <li aria-hidden="true">
      <div className="overflow-hidden rounded-2xl border border-[#2F4466]/10 bg-white/60">
        <div className="aspect-[4/5] animate-pulse bg-gradient-to-br from-[#FFF7D6] via-white to-[#A8C6E7]/30" />
        <div className="space-y-2 p-2.5">
          <div className="h-3 w-2/3 animate-pulse rounded-full bg-[#2F4466]/10" />
          <div className="h-2.5 w-1/2 animate-pulse rounded-full bg-[#2F4466]/10" />
        </div>
      </div>
    </li>
  );
}

function PhotoImage({ src, alt }: { src: string; alt: string }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <>
      {!loaded && <span aria-hidden="true" className="absolute inset-0 animate-pulse bg-gradient-to-br from-[#FFF7D6] via-white to-[#A8C6E7]/30" />}
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={() => setLoaded(true)}
        className={`size-full object-cover transition duration-500 group-hover:scale-[1.03] ${loaded ? "opacity-100" : "opacity-0"}`}
      />
    </>
  );
}

export function AlbumGallery({ events, isDemo, selectedEventId }: { events: WorkspaceEvent[]; isDemo: boolean; selectedEventId?: string }) {
  const [activeEventId, setActiveEventId] = useState(selectedEventId && events.some((event) => event.id === selectedEventId) ? selectedEventId : events[0]?.id);
  const [rows, setRows] = useState<Row[]>(() => (isDemo ? demoRows : []));
  const [loading, setLoading] = useState(!isDemo);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreFailed, setLoadMoreFailed] = useState(false);
  const [nextCursor, setNextCursor] = useState<{ before: string; beforeId: string } | null>(null);
  const [total, setTotal] = useState<number | null>(null);
  const [guestSummaries, setGuestSummaries] = useState<Array<{ id: string; name: string; count: number }> | null>(null);
  const [error, setError] = useState("");
  const [reloadToken, setReloadToken] = useState(0);
  const [filterGuest, setFilterGuest] = useState("all");
  const [visibleCount, setVisibleCount] = useState(60);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [allSelected, setAllSelected] = useState(false);
  const [preview, setPreview] = useState<Row | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [busy, setBusy] = useState(false);
  const [selectingAll, setSelectingAll] = useState(false);
  const [message, setMessage] = useState("");
  const [recommendations, setRecommendations] = useState<Array<{ id: string; kind: "blurry" | "lighting"; sharpness: number; brightness: number }>>([]);
  const [duplicateGroupCount, setDuplicateGroupCount] = useState(0);
  const [duplicateGroups, setDuplicateGroups] = useState<string[][]>([]);
  const [curationBusy, setCurationBusy] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const activeEventRef = useRef(activeEventId);
  const filterRef = useRef(filterGuest);
  const selectAllToken = useRef(0);
  const galleryGeneration = useRef(0);
  const curationGeneration = useRef(0);
  const router = useRouter();
  const activeEvent = events.find((event) => event.id === activeEventId) ?? events[0];

  const loadCuration = useCallback(async (eventId: string) => {
    if (isDemo) return;
    const generation = ++curationGeneration.current;
    try {
      const response = await fetch(`/api/admin/events/${eventId}/curation`, { cache: "no-store" });
      const result = (await response.json().catch(() => null)) as { recommendations?: Array<{ id: string; kind: "blurry" | "lighting"; sharpness: number; brightness: number }>; duplicateGroups?: string[][] } | null;
      if (response.ok && Array.isArray(result?.recommendations) && activeEventRef.current === eventId && curationGeneration.current === generation) {
        setRecommendations(result.recommendations);
        const groups = Array.isArray(result.duplicateGroups) ? result.duplicateGroups : [];
        setDuplicateGroups(groups);
        setDuplicateGroupCount(groups.length);
      }
    } catch { /* Galeri tetap dapat dipakai bila rekomendasi gagal dimuat. */ }
  }, [isDemo]);

  useEffect(() => {
    activeEventRef.current = activeEventId;
    if (isDemo || !activeEventId) return;
    const generation = ++galleryGeneration.current;
    let cancelled = false;
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch(`/api/admin/events/${activeEventId}/photos`, { signal: controller.signal, cache: "no-store" });
        const result = (await response.json().catch(() => null)) as ApiPhotoPage | null;
        if (cancelled || galleryGeneration.current !== generation) return;
        if (!response.ok || !Array.isArray(result?.photos)) {
          setRows([]);
          setNextCursor(null);
          setTotal(null);
          setGuestSummaries(null);
          setLoadMoreFailed(false);
          setError(result?.error ?? "Galeri gagal dimuat.");
          return;
        }
        setRows(result.photos.map(toRow));
        setNextCursor(result.next ?? null);
        setTotal(result.total ?? null);
        setGuestSummaries(result.guests ?? null);
        setLoadMoreFailed(false);
        setAllSelected(false);
        // Data baru bisa saja tidak lagi memuat pengunggah yang sedang difilter.
        setFilterGuest("all");
        filterRef.current = "all";
        setError("");
        void loadCuration(activeEventId);
      } catch (reason) {
        if (cancelled || galleryGeneration.current !== generation || (reason instanceof DOMException && reason.name === "AbortError")) return;
        setRows([]);
        setNextCursor(null);
        setTotal(null);
        setGuestSummaries(null);
        setLoadMoreFailed(false);
        setError("Koneksi bermasalah. Coba muat ulang galeri.");
      } finally {
        if (!cancelled && galleryGeneration.current === generation) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [activeEventId, isDemo, loadCuration, reloadToken]);

  useEffect(() => {
    if (!preview) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setPreview(null);
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [preview]);

  const guestCounts = new Map<string, { name: string; count: number }>();
  const localCounts = new Map<string, { name: string; count: number }>();
  if (!isDemo && guestSummaries) {
    for (const guest of guestSummaries) guestCounts.set(guest.id, { name: guest.name, count: guest.count });
  }
  for (const row of rows) {
    const key = guestKey(row);
    const entry = localCounts.get(key);
    if (entry) entry.count += 1;
    else localCounts.set(key, { name: row.guest, count: 1 });
  }
  // Ringkasan server mencakup semua halaman; baris lama tanpa guest_id tetap dihitung dari yang termuat.
  for (const [key, entry] of localCounts) if (!guestCounts.has(key)) guestCounts.set(key, entry);
  const guests = [...guestCounts.entries()];
  const activeGuest = filterGuest !== "all" && guestCounts.has(filterGuest) ? filterGuest : "all";
  const filtered = activeGuest === "all" ? rows : rows.filter((row) => guestKey(row) === activeGuest);
  const shown = filtered.slice(0, visibleCount);
  const shownTotal = isDemo ? filtered.length : activeGuest === "all" ? (total ?? rows.length) : (guestCounts.get(activeGuest)?.count ?? filtered.length);
  const filteredEmpty = filtered.length === 0 && !nextCursor;
  const selectedCount = selected.size;

  const loadMore = useCallback(async () => {
    if (isDemo || loading || loadingMore || !nextCursor || !activeEventId) return;
    const eventId = activeEventId;
    const generation = galleryGeneration.current;
    setLoadingMore(true);
    setLoadMoreFailed(false);
    setMessage("");
    try {
      const params = new URLSearchParams({ before: nextCursor.before, beforeId: nextCursor.beforeId });
      const response = await fetch(`/api/admin/events/${eventId}/photos?${params}`, { cache: "no-store" });
      const result = (await response.json().catch(() => null)) as ApiPhotoPage | null;
       if (activeEventRef.current !== eventId || galleryGeneration.current !== generation) return;
      if (!response.ok || !Array.isArray(result?.photos)) {
        setMessage(result?.error ?? "Gagal memuat foto berikutnya.");
        setLoadMoreFailed(true);
        return;
      }
      setRows((current) => {
        const seen = new Set(current.map((row) => row.id));
        return [...current, ...result.photos!.filter((photo) => !seen.has(photo.id)).map(toRow)];
      });
      setNextCursor(result.next ?? null);
    } catch {
      if (activeEventRef.current === eventId && galleryGeneration.current === generation) {
        setMessage("Gagal memuat foto berikutnya. Periksa koneksi lalu coba lagi.");
        setLoadMoreFailed(true);
      }
    } finally {
       if (activeEventRef.current === eventId && galleryGeneration.current === generation) setLoadingMore(false);
    }
  }, [activeEventId, isDemo, loading, loadingMore, nextCursor]);

  useEffect(() => {
    const element = sentinel.current;
    if (!element || loading || loadMoreFailed) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      if (shown.length < filtered.length) setVisibleCount((value) => value + 60);
      else if (nextCursor && !loadingMore) void loadMore();
    }, { rootMargin: "400px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, [shown.length, filtered.length, loading, loadingMore, nextCursor, loadMore, loadMoreFailed]);

  function switchEvent(eventId: string) {
    activeEventRef.current = eventId;
    galleryGeneration.current += 1;
    curationGeneration.current += 1;
    selectAllToken.current += 1;
    setSelectingAll(false);
    if (eventId === activeEventId) {
      if (isDemo) return;
      setLoading(true);
      setLoadingMore(false);
      setLoadMoreFailed(false);
      setError("");
      setSelected(new Set());
      setAllSelected(false);
      setSelecting(false);
      setMessage("");
      setReloadToken((value) => value + 1);
      return;
    }
    setActiveEventId(eventId);
    setRows(isDemo ? demoRows : []);
    setNextCursor(null);
    setTotal(null);
    setGuestSummaries(isDemo ? null : null);
    setLoading(!isDemo);
    setLoadingMore(false);
    setLoadMoreFailed(false);
    setError("");
    setFilterGuest("all");
    filterRef.current = "all";
    setVisibleCount(60);
    setSelected(new Set());
    setAllSelected(false);
    setSelecting(false);
    setPreview(null);
    setMessage("");
    setRecommendations([]);
    setDuplicateGroupCount(0);
    setDuplicateGroups([]);
    if (!isDemo) window.history.replaceState(null, "", eventId === events[0]?.id ? "/admin/album" : `/admin/album?event=${eventId}`);
    void loadCuration(eventId);
  }

  async function decideCuration(photoId: string, decision: "selected" | "dismissed") {
    if (!activeEventId || curationBusy) return;
    curationGeneration.current += 1;
    setCurationBusy(true);
    try {
      const response = await fetch(`/api/admin/events/${activeEventId}/curation`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ photoId, decision }) });
      if (!response.ok) throw new Error();
      setRecommendations((current) => current.filter((item) => item.id !== photoId));
      setMessage(decision === "selected" ? "Foto masuk pilihan kurasi." : "Rekomendasi dikeluarkan.");
    } catch { setMessage("Pilihan kurasi gagal disimpan."); } finally { setCurationBusy(false); }
  }

  function retry() {
    setLoading(true);
    setError("");
    setLoadMoreFailed(false);
    setVisibleCount(60);
    setReloadToken((value) => value + 1);
  }

  function toggleSelect(id: string) {
    setAllSelected(false);
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function openItem(row: Row) {
    if (selecting) toggleSelect(row.id);
    else setPreview(row);
  }

  function changeGuest(next: string) {
    filterRef.current = next;
    setFilterGuest(next);
    setVisibleCount(60);
    setSelected(new Set());
    setAllSelected(false);
    setMessage("");
  }

  async function downloadSelected() {
    const ids = [...selected];
    if (!ids.length || busy) return;
    setBusy(true);
    setMessage("");
    try {
      if (isDemo) {
        for (const row of rows.filter((item) => selected.has(item.id))) window.open(row.url, "_blank", "noopener");
        setMessage(`${ids.length} foto contoh dibuka di tab baru. Unduhan ZIP hanya tersedia untuk foto asli.`);
        return;
      }
      // Pecah jadi beberapa ZIP agar tiap request pendek dan aman di function server/browser.
      const zipSize = 100;
      const parts: string[][] = [];
      for (let index = 0; index < ids.length; index += zipSize) parts.push(ids.slice(index, index + zipSize));
      for (let index = 0; index < parts.length; index += 1) {
        const part = parts[index];
        if (parts.length > 1) setMessage(`Menyiapkan ZIP bagian ${index + 1} dari ${parts.length}...`);
        const response = await fetch("/api/admin/photos/download", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: part }) });
        if (!response.ok) {
          const result = (await response.json().catch(() => null)) as { error?: string } | null;
          const prefix = index > 0 ? `Bagian 1–${index} sudah terunduh. ` : "";
          setMessage(`${prefix}${result?.error ?? "Unduhan gagal. Silakan coba lagi."}`);
          return;
        }
        const blob = await response.blob();
        const objectUrl = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = objectUrl;
        const serverName = readFileName(response.headers.get("content-disposition"), part.length === 1 ? "foto.jpg" : "foto-acara.zip");
        const extension = serverName.includes(".") ? serverName.slice(serverName.lastIndexOf(".")) : "";
        link.download = parts.length > 1 ? `foto-acara-bagian-${index + 1}-dari-${parts.length}${extension}` : serverName;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 10_000);
        // Beri jeda agar browser tidak memblokir unduhan beruntun.
        if (index < parts.length - 1) await new Promise((resolve) => window.setTimeout(resolve, 600));
      }
      setMessage(parts.length > 1 ? `${ids.length} foto diunduh sebagai ${parts.length} file ZIP berurutan.` : ids.length === 1 ? "Foto diunduh." : `${ids.length} foto diunduh sebagai satu file ZIP.`);
    } catch {
      setMessage("Unduhan gagal. Periksa koneksi lalu coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  async function selectAllFiltered() {
    if (allSelected) {
      setSelected(new Set());
      setAllSelected(false);
      return;
    }
    if (isDemo) {
      setSelected(new Set(filtered.map((row) => row.id)));
      setAllSelected(true);
      return;
    }
    if (!activeEventId || selectingAll) return;
    const eventId = activeEventId;
    const filter = activeGuest;
    const token = ++selectAllToken.current;
    setSelectingAll(true);
    setMessage("");
    try {
      const response = await fetch(`/api/admin/events/${eventId}/photos?all=1`, { cache: "no-store" });
      const result = (await response.json().catch(() => null)) as ApiGroups | null;
      if (activeEventRef.current !== eventId || filterRef.current !== filter || selectAllToken.current !== token) return;
      if (!response.ok || !Array.isArray(result?.groups)) {
        setMessage(result?.error ?? "Gagal memilih semua foto.");
        return;
      }
      setSelected(new Set(result.groups.filter((group) => filter === "all" || group.guestKey === filter).flatMap((group) => group.ids)));
      setAllSelected(true);
    } catch {
      if (activeEventRef.current === eventId && filterRef.current === filter) setMessage("Gagal memilih semua foto. Periksa koneksi lalu coba lagi.");
    } finally {
      if (selectAllToken.current === token) setSelectingAll(false);
    }
  }

  async function refreshSummary(eventId: string) {
    try {
      const response = await fetch(`/api/admin/events/${eventId}/photos?summary=1`, { cache: "no-store" });
      const result = (await response.json().catch(() => null)) as { guests?: Array<{ id: string; name: string; count: number }>; total?: number | null } | null;
      if (!response.ok || !Array.isArray(result?.guests) || activeEventRef.current !== eventId) return;
      setGuestSummaries(result.guests);
      setTotal(result.total ?? null);
      if (filterRef.current !== "all" && !result.guests.some((guest) => guest.id === filterRef.current)) {
        filterRef.current = "all";
        setFilterGuest("all");
      }
    } catch {
      // Biarkan ringkasan lama bila refresh gagal; galeri tetap dapat dipakai.
    }
  }

  async function deleteSelected() {
    const ids = [...selected];
    if (!ids.length || busy) return;
    setBusy(true);
    setDeleteError("");
    setMessage("");
    const removed = new Set<string>();
    let deletedCount = 0;
    const eventId = activeEventId;
    const applyRemoved = () => {
      setRows((current) => current.filter((row) => !removed.has(row.id)));
      setSelected(new Set(ids.filter((id) => !removed.has(id))));
      setAllSelected(false);
    };
    try {
      if (isDemo) {
        setRows((current) => current.filter((row) => !selected.has(row.id)));
        setMessage(`${ids.length} foto contoh dihapus dari tampilan sesi ini.`);
        setSelected(new Set());
        setAllSelected(false);
        setConfirmOpen(false);
        return;
      }
      // Hapus per 100 seperti unduhan agar pilihan besar tetap di bawah batas API.
      const batchSize = 100;
      for (let index = 0; index < ids.length; index += batchSize) {
        const part = ids.slice(index, index + batchSize);
        if (ids.length > batchSize) setMessage(`Menghapus bagian ${index / batchSize + 1} dari ${Math.ceil(ids.length / batchSize)}...`);
        const response = await fetch("/api/admin/photos/delete", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: part }) });
        const result = (await response.json().catch(() => null)) as { deleted?: string[]; error?: string } | null;
        if (Array.isArray(result?.deleted)) for (const id of result.deleted) removed.add(id);
        if (!response.ok || !Array.isArray(result?.deleted)) {
          if (removed.size) applyRemoved();
          void refreshSummary(eventId);
          setMessage("");
          setDeleteError(`${removed.size ? `${removed.size} foto sudah terhapus. ` : ""}${result?.error ?? "Hapus foto gagal. Silakan coba lagi."}`);
          return;
        }
        deletedCount += result.deleted.length;
        // Buang semua ID yang diminta per batch: sebagian mungkin sudah dihapus admin lain, jadi baris basi ikut hilang.
        for (const id of part) removed.add(id);
      }
      applyRemoved();
      setConfirmOpen(false);
      setMessage(`${deletedCount} foto dihapus.`);
      void refreshSummary(eventId);
      // Sidebar menghitung foto per acara di server, jadi segarkan agar angkanya ikut turun.
      router.refresh();
    } catch {
      if (removed.size) applyRemoved();
      void refreshSummary(eventId);
      setMessage("");
      setDeleteError(`${removed.size ? `${removed.size} foto sudah terhapus. ` : ""}Hapus foto gagal. Periksa koneksi lalu coba lagi.`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5 pb-28">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[13px] font-semibold uppercase tracking-[0.14em] text-[#2F4466]/65">Album</p>
          <h1 className="mt-1 text-[clamp(1.9rem,4vw,2.6rem)] leading-tight">Galeri acara</h1>
        </div>
        <button
          type="button"
          onClick={() => {
            setSelecting((value) => !value);
            setAllSelected(false);
            if (selecting) setSelected(new Set());
          }}
          className={`min-h-11 rounded-full px-5 text-[14px] font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F4466] ${
            selecting ? "bg-[#2F4466] text-[#FFFDF5]" : "border border-[#2F4466]/25 bg-white/70 text-[#2F4466] hover:bg-[#FFF7D6]"
          }`}
        >
          {selecting ? "Selesai memilih" : "Pilih foto"}
        </button>
      </header>

      <div role="note" className="rounded-2xl border border-[#2F4466]/20 bg-[#FFF2B2]/70 px-4 py-3 text-[14px] leading-6 text-[#2F4466]">
        {isDemo ? (
          <>
            <span className="font-semibold">Contoh album.</span> Foto di halaman ini placeholder. Unduh dan hapus hanya mengubah tampilan sesi ini.
          </>
        ) : (
          <>
            <span className="font-semibold">Foto tamu.</span> Klik foto untuk melihat ukuran penuh. Unduh satu foto jadi file asli; beberapa foto jadi satu ZIP (lebih dari 100 foto otomatis dipecah ke beberapa file ZIP berurutan).
          </>
        )}
      </div>

      {events.length > 0 && (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Pilih acara">
          {events.map((event) => (
            <button
              key={event.id}
              type="button"
              aria-pressed={event.id === activeEvent?.id}
              onClick={() => switchEvent(event.id)}
              className={`min-h-11 rounded-full border px-3.5 text-[13px] font-semibold transition focus-visible:outline-2 focus-visible:outline-[#2F4466] ${
                event.id === activeEvent?.id
                  ? "border-[#2F4466] bg-[#2F4466] text-[#FFFDF5]"
                  : "border-[#2F4466]/20 bg-white/60 text-[#2F4466] hover:bg-[#FFF7D6]"
              }`}
            >
              {event.name}
              {(isDemo || event.isDemo) && <span className="ml-1.5 text-[11px] font-normal opacity-75">contoh</span>}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-[13px] font-semibold text-[#2F4466]/70">
          <span>Pengunggah</span>
          <select
            value={activeGuest}
            disabled={selectingAll}
            onChange={(event) => changeGuest(event.target.value)}
            className="min-h-11 min-w-44 rounded-full border border-[#2F4466]/20 bg-white/70 px-4 text-[13px] font-semibold text-[#2F4466] outline-none transition hover:bg-[#FFF7D6] focus-visible:outline-2 focus-visible:outline-[#2F4466] disabled:opacity-50"
          >
            <option value="all">Semua pengunggah</option>
            {guests.map(([key, guest]) => (
              <option key={key} value={key}>
                {guest.name} ({guest.count})
              </option>
            ))}
          </select>
        </label>
        {activeEvent && (
          <p className="text-[13px] text-[#2F4466]/70">
            {activeEvent.name} · {formatDateShort(activeEvent.date)} · {shownTotal} foto{isDemo ? " contoh" : ""}
          </p>
        )}
      </div>

      {message && (
        <p role="status" className="rounded-2xl border border-[#2F4466]/15 bg-[#FFF7D6] px-4 py-2.5 text-[14px]">
          {message}
        </p>
      )}

      {!isDemo && (recommendations.length > 0 || duplicateGroups.length > 0) && (
        <section aria-labelledby="curation-title" className="rounded-2xl border border-[#2F4466]/20 bg-[#E8F1FA]/70 px-4 py-3 text-[14px] text-[#2F4466]">
          <div className="flex flex-wrap items-center justify-between gap-2"><h2 id="curation-title" className="font-semibold">Rekomendasi kurasi ({recommendations.length})</h2><span className="text-xs opacity-70">Tidak menghapus atau menyembunyikan foto</span></div>
          {recommendations.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{recommendations.slice(0, 12).map((item) => <span key={item.id} className="inline-flex items-center gap-2 rounded-full bg-white/80 px-3 py-1.5 text-xs"><span>{item.kind === "blurry" ? "Kandidat buram" : "Pencahayaan perlu ditinjau"}</span><button type="button" disabled={curationBusy} onClick={() => void decideCuration(item.id, "selected")} className="font-semibold underline">Masukkan</button><button type="button" disabled={curationBusy} onClick={() => void decideCuration(item.id, "dismissed")} className="underline">Keluarkan</button></span>)}</div>}
          {recommendations.length > 12 && <p className="mt-2 text-xs opacity-70">Menampilkan 12 rekomendasi pertama.</p>}
          {duplicateGroupCount > 0 && <div className="mt-3"><p className="font-semibold">{duplicateGroupCount} grup hampir kembar</p><div className="mt-1 flex flex-wrap gap-2 text-xs">{duplicateGroups.slice(0, 12).map((group, index) => <span key={group.join(",")} className="rounded-full bg-white/80 px-3 py-1.5">Grup {index + 1}: {group.length} foto</span>)}</div></div>}
        </section>
      )}

      {error ? (
        <div role="alert" className="rounded-3xl border border-red-200 bg-red-50 px-6 py-10 text-center">
          <p className="font-serif text-2xl text-red-800">Galeri gagal dimuat</p>
          <p className="mx-auto mt-2 max-w-md text-[15px] leading-7 text-red-700">{error}</p>
          <button type="button" onClick={retry} className="mt-5 inline-flex min-h-11 items-center justify-center rounded-full bg-[#2F4466] px-5 text-[14px] font-semibold text-[#FFFDF5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F4466]">
            Coba lagi
          </button>
        </div>
      ) : loading ? (
        <ul aria-busy="true" aria-label="Memuat foto" className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, index) => (
            <PhotoSkeleton key={index} />
          ))}
        </ul>
      ) : filteredEmpty ? (
        <div className="rounded-3xl border border-dashed border-[#2F4466]/25 bg-white/60 px-6 py-14 text-center">
          <p className="font-serif text-2xl">Belum ada foto</p>
          <p className="mx-auto mt-2 max-w-md text-[15px] leading-7 text-[#2F4466]/75">
            {activeGuest !== "all"
              ? "Pengunggah ini belum punya foto di album acara."
              : isDemo
                ? "Semua foto contoh sudah dihapus dari tampilan."
                : "Tamu belum mengunggah foto untuk acara ini. Bagikan QR agar tamu dapat mulai mengunggah."}
          </p>
        </div>
      ) : (
        <>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {shown.map((row) => {
              const isSelected = selected.has(row.id);
              return (
                <li key={row.id}>
                  <button
                    type="button"
                    aria-pressed={selecting ? isSelected : undefined}
                    aria-label={selecting ? `${isSelected ? "Batalkan pilihan" : "Pilih"} foto dari ${row.guest}` : `Lihat foto dari ${row.guest} ukuran penuh`}
                    onClick={() => openItem(row)}
                    className={`group relative block w-full overflow-hidden rounded-2xl border text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F4466] ${
                      isSelected ? "border-[#2F4466] ring-2 ring-[#2F4466] ring-offset-2 ring-offset-[#FFFDF5]" : "border-[#2F4466]/15"
                    } bg-white/70`}
                  >
                    <span className="relative block aspect-[4/5] overflow-hidden bg-[#FFF7D6]">
                      <PhotoImage src={row.url} alt={`Foto dari ${row.guest}`} />
                      <span aria-hidden="true" className={`absolute left-2 top-2 grid size-7 place-items-center rounded-full border text-[13px] font-bold ${isSelected ? "border-[#2F4466] bg-[#2F4466] text-[#FFFDF5]" : selecting ? "border-[#2F4466]/40 bg-white/85 text-transparent" : "border-white/70 bg-white/40 text-transparent opacity-0 group-hover:opacity-100"}`}>
                        ✓
                      </span>
                      {!selecting && (
                        <span aria-hidden="true" className="absolute bottom-2 right-2 grid size-8 place-items-center rounded-full border border-white/60 bg-[#2F4466]/70 text-[13px] text-[#FFFDF5] opacity-0 backdrop-blur-sm transition group-hover:opacity-100 group-focus-visible:opacity-100">
                          ⤢
                        </span>
                      )}
                    </span>
                    <span className="block p-2.5">
                      <span className="block truncate text-[14px] font-semibold">{row.guest}</span>
                      <span className="mt-0.5 block text-[12px] text-[#2F4466]/65">{row.caption}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {(shown.length < filtered.length || nextCursor) && (
            <div ref={sentinel} className="py-6 text-center text-[14px] text-[#2F4466]/70" aria-live="polite">
              {loadingMore ? (
                "Memuat foto berikutnya..."
              ) : loadMoreFailed ? (
                <button
                  type="button"
                  onClick={() => void loadMore()}
                  className="min-h-11 rounded-full border border-[#2F4466]/25 bg-white/70 px-5 text-[13px] font-semibold text-[#2F4466] transition hover:bg-[#FFF7D6] focus-visible:outline-2 focus-visible:outline-[#2F4466]"
                >
                  Coba lagi memuat foto
                </button>
              ) : (
                "Gulir untuk memuat foto lainnya"
              )}
            </div>
          )}
        </>
      )}

      {selecting && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#2F4466]/15 bg-[#FFFDF5]/95 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-8px_24px_rgba(47,68,102,0.12)] backdrop-blur lg:left-[340px]">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2">
            <span className="px-1 text-[14px] font-semibold">{selectedCount} dipilih</span>
            <button
              type="button"
              disabled={selectingAll}
              onClick={() => void selectAllFiltered()}
              className="min-h-10 rounded-full border border-[#2F4466]/25 px-3.5 text-[13px] font-semibold transition hover:bg-[#FFF7D6] focus-visible:outline-2 focus-visible:outline-[#2F4466] disabled:opacity-40"
            >
              {selectingAll ? "Memilih..." : allSelected ? "Batalkan semua" : "Pilih semua"}
            </button>
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <button type="button" disabled={!selectedCount || busy} onClick={() => void downloadSelected()} className="min-h-10 rounded-full border border-[#2F4466]/25 px-3.5 text-[13px] font-semibold transition hover:bg-[#FFF7D6] focus-visible:outline-2 focus-visible:outline-[#2F4466] disabled:opacity-40">
                {busy ? "Menyiapkan…" : selectedCount > 1 ? "Unduh ZIP" : "Unduh"}
              </button>
              <button type="button" disabled={!selectedCount || busy} onClick={() => { setDeleteError(""); setConfirmOpen(true); }} className="min-h-10 rounded-full bg-red-700 px-3.5 text-[13px] font-semibold text-white transition hover:bg-red-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 disabled:opacity-40">
                Hapus
              </button>
              <button type="button" onClick={() => { setSelecting(false); setSelected(new Set()); setAllSelected(false); }} className="min-h-10 rounded-full bg-[#2F4466] px-3.5 text-[13px] font-semibold text-[#FFFDF5] transition hover:bg-[#253752] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F4466]">
                Selesai
              </button>
            </div>
          </div>
        </div>
      )}

      {preview && (
        <div
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) setPreview(null);
          }}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-[#2F4466]/90 px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] backdrop-blur-sm"
        >
          <section role="dialog" aria-modal="true" aria-label={`Foto dari ${preview.guest}`} className="relative flex max-h-full w-full max-w-5xl flex-col items-center">
            <button type="button" autoFocus onClick={() => setPreview(null)} aria-label="Tutup foto" className="absolute right-0 top-0 z-10 grid size-11 place-items-center rounded-full border border-white/30 bg-[#2F4466]/70 text-2xl text-[#FFFDF5] transition hover:bg-[#2F4466] focus-visible:outline-2 focus-visible:outline-white">
              ×
            </button>
            <img src={preview.url} alt={`Foto dari ${preview.guest}`} className="block h-auto max-h-[calc(100dvh-7rem)] w-auto max-w-full rounded-xl object-contain shadow-2xl" />
            <p className="mt-3 text-[15px] font-semibold text-[#FFFDF5]">{preview.guest}</p>
            <p className="mt-1 text-[13px] text-[#FFFDF5]/80">{preview.caption}</p>
          </section>
        </div>
      )}

      {confirmOpen && (
        <div
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget && !busy) setConfirmOpen(false);
          }}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#2F4466]/45 px-4 backdrop-blur-[2px]"
        >
          <section role="alertdialog" aria-modal="true" aria-labelledby="delete-photos-title" className="w-full max-w-md rounded-3xl border border-[#2F4466]/20 bg-[#FFFDF5] p-6 text-[#2F4466] shadow-2xl">
            <span aria-hidden="true" className="grid size-11 place-items-center rounded-full bg-[#FFE08A] text-lg">!</span>
            <h2 id="delete-photos-title" className="mt-4 font-serif text-2xl">Hapus {selectedCount} foto?</h2>
            <p className="mt-2 text-[15px] leading-7 text-[#2F4466]/80">
              {isDemo ? "Pada mode contoh, foto hanya hilang dari tampilan sesi ini." : "Foto akan hilang dari album tamu dan tidak dapat dikembalikan."}
            </p>
            {deleteError && (
              <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[14px] leading-6 text-red-800">
                {deleteError}
              </p>
            )}
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" disabled={busy} onClick={() => { setConfirmOpen(false); setDeleteError(""); }} className="min-h-11 rounded-full border border-[#2F4466]/25 px-5 text-[14px] font-semibold transition hover:bg-[#FFF7D6] focus-visible:outline-2 focus-visible:outline-[#2F4466] disabled:opacity-50">
                Batal
              </button>
              <button type="button" disabled={busy} onClick={() => void deleteSelected()} className="min-h-11 rounded-full bg-red-700 px-5 text-[14px] font-semibold text-white transition hover:bg-red-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 disabled:opacity-60">
                {busy ? "Menghapus…" : "Ya, hapus"}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
