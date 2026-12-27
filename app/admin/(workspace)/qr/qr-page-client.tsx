"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AdminControls } from "@/app/admin/controls";
import { formatDateShort, type WorkspaceEvent } from "../workspace-data";

const batchSize = 6;

export function QrPageClient({ events, isDemo = false, selectedId }: { events: WorkspaceEvent[]; isDemo?: boolean; selectedId?: string }) {
  const [query, setQuery] = useState("");
  const [visibleCount, setVisibleCount] = useState(batchSize);
  const sentinel = useRef<HTMLDivElement>(null);
  const filtered = useMemo(() => {
    const value = query.trim().toLocaleLowerCase("id-ID");
    return value ? events.filter((event) => event.name.toLocaleLowerCase("id-ID").includes(value)) : events;
  }, [events, query]);
  const selectedIndex = selectedId ? filtered.findIndex((event) => event.id === selectedId) : -1;
  const visible = filtered.slice(0, Math.max(visibleCount, selectedIndex + 1));

  useEffect(() => {
    if (!selectedId) return;
    const selectedIndex = filtered.findIndex((event) => event.id === selectedId);
    if (selectedIndex < 0) return;
    const timer = window.setTimeout(() => document.querySelector(`[data-qr-event="${CSS.escape(selectedId)}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" }), 80);
    return () => window.clearTimeout(timer);
  }, [filtered, selectedId]);
  useEffect(() => {
    const element = sentinel.current;
    if (!element || visibleCount >= filtered.length) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setVisibleCount((count) => Math.min(count + batchSize, filtered.length));
    }, { rootMargin: "500px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, [filtered.length, visibleCount]);

  return (
    <>
      <label className="block rounded-2xl border border-[#2F4466]/15 bg-white/70 p-3 text-[13px] font-semibold text-[#2F4466]/75">
        Cari nama acara
        <input value={query} onChange={(event) => { setQuery(event.target.value); setVisibleCount(batchSize); }} placeholder="Ketik nama acara..." className="mt-1 min-h-11 w-full rounded-full border border-[#2F4466]/20 bg-[#FFFDF5] px-4 text-[14px] font-normal text-[#2F4466] outline-none placeholder:text-[#2F4466]/40 focus-visible:outline-2 focus-visible:outline-[#2F4466]" />
      </label>
      <p className="text-[13px] text-[#2F4466]/70">{filtered.length} acara ditemukan</p>
      {visible.length ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {visible.map((event) => (
            <article key={event.id} data-qr-event={event.id} className={`rounded-3xl border bg-white/70 p-5 ${selectedId === event.id ? "border-[#2F4466] ring-2 ring-[#2F4466]/20" : "border-[#2F4466]/15"}`}>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="break-words font-serif text-xl">{event.name}</h2>
                <span className="rounded-full border border-[#2F4466]/20 bg-[#FFF7D6] px-2.5 py-0.5 text-[12px] font-semibold">{event.role === "owner" ? "Pemilik" : "Admin"}</span>
              </div>
              <p className="mt-1 text-[14px] text-[#2F4466]/75">{formatDateShort(event.date)} · {event.timeLabel}</p>
              <p className="mt-1 text-[13px] text-[#2F4466]/65">Tautan tamu: /e/{event.slug}</p>
              {isDemo ? <p className="mt-3 text-[13px] text-[#2F4466]/65">Tautan tamu dan QR aktif tersedia setelah acara nyata dibuat.</p> : <div className="mt-4"><AdminControls eventId={event.id} slug={event.slug} eventName={event.name} canRotate={event.role === "owner"} /></div>}
            </article>
          ))}
        </div>
      ) : (
        <div className="rounded-3xl border border-dashed border-[#2F4466]/25 bg-white/60 px-6 py-14 text-center"><p className="font-serif text-2xl">Acara tidak ditemukan</p><p className="mt-2 text-[15px] text-[#2F4466]/75">Coba kata kunci nama acara yang lain.</p></div>
      )}
      <div ref={sentinel} className="h-8" aria-live="polite">{visibleCount < filtered.length ? <p className="text-center text-[13px] text-[#2F4466]/60">Memuat acara berikutnya...</p> : null}</div>
    </>
  );
}
