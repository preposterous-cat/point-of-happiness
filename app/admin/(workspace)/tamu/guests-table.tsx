"use client";

import { useMemo, useState } from "react";

export type GuestTableRow = {
  id: string;
  name: string;
  eventId: string;
  eventName: string;
  photos: number;
  quota: number;
  joinedAt: string;
};

type EventOption = { id: string; name: string };

const pageSize = 20;

function formatJoined(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });
}

function normalize(value: string) {
  return value.trim().toLocaleLowerCase("id-ID");
}

export function GuestsTable({ rows, events }: { rows: GuestTableRow[]; events: EventOption[] }) {
  const [eventId, setEventId] = useState(events[0]?.id ?? "all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const searching = query.trim().length > 0;

  const result = useMemo(() => {
    if (searching) {
      const groups = new Map<string, GuestTableRow>();
      for (const row of rows) {
        if (!normalize(row.name).includes(normalize(query))) continue;
        const key = normalize(row.name);
        const existing = groups.get(key);
        if (existing) {
          existing.eventName = `${existing.eventName}, ${row.eventName}`;
          existing.photos += row.photos;
          existing.quota += row.quota;
          if (new Date(row.joinedAt).getTime() > new Date(existing.joinedAt).getTime()) existing.joinedAt = row.joinedAt;
        } else {
          groups.set(key, { ...row });
        }
      }
      return [...groups.values()];
    }
    return rows.filter((row) => row.eventId === eventId);
  }, [eventId, query, rows, searching]);

  const pageCount = Math.max(1, Math.ceil(result.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visible = result.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  function changeEvent(next: string) {
    setEventId(next);
    setPage(1);
  }

  function changeQuery(value: string) {
    setQuery(value);
    setPage(1);
  }

  return (
    <>
      <div className="flex flex-col gap-3 rounded-2xl border border-[#2F4466]/15 bg-white/70 p-3 sm:flex-row sm:items-end">
        <label className="min-w-0 flex-1 text-[13px] font-semibold text-[#2F4466]/75">
          Cari nama tamu lintas acara
          <input value={query} onChange={(event) => changeQuery(event.target.value)} placeholder="Ketik nama tamu..." className="mt-1 min-h-11 w-full rounded-full border border-[#2F4466]/20 bg-[#FFFDF5] px-4 text-[14px] font-normal text-[#2F4466] outline-none placeholder:text-[#2F4466]/40 focus-visible:outline-2 focus-visible:outline-[#2F4466]" />
        </label>
        <label className="min-w-0 flex-1 text-[13px] font-semibold text-[#2F4466]/75">
          Acara
          <select value={searching ? "all" : eventId} disabled={searching} onChange={(event) => changeEvent(event.target.value)} className="mt-1 min-h-11 w-full rounded-full border border-[#2F4466]/20 bg-[#FFFDF5] px-4 text-[14px] font-normal text-[#2F4466] outline-none focus-visible:outline-2 focus-visible:outline-[#2F4466] disabled:opacity-50">
            {searching && <option value="all">Semua acara</option>}
            {events.map((event) => <option key={event.id} value={event.id}>{event.name}</option>)}
          </select>
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-[#2F4466]/70">
        <p>{searching ? "Hasil pencarian lintas acara" : events.find((event) => event.id === eventId)?.name ?? "Daftar tamu"}</p>
        <p>{result.length} tamu{searching ? " unik" : ""}</p>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#2F4466]/25 bg-white/60 px-6 py-14 text-center">
          <p className="font-serif text-2xl">Tamu tidak ditemukan</p>
          <p className="mx-auto mt-2 max-w-md text-[15px] leading-7 text-[#2F4466]/75">Coba nama lain atau pilih acara yang berbeda.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-3xl border border-[#2F4466]/15 bg-white/70">
          <div className="hidden grid-cols-[minmax(0,1.3fr)_minmax(0,1.2fr)_90px_90px_160px] gap-3 border-b border-[#2F4466]/10 bg-[#FFF7D6]/60 px-4 py-3 text-[12px] font-semibold uppercase tracking-wide text-[#2F4466]/65 md:grid">
            <span>Nama</span><span>Acara</span><span>Foto</span><span>Kuota</span><span>Bergabung</span>
          </div>
          <ul className="divide-y divide-[#2F4466]/10">
            {visible.map((row) => (
              <li key={row.id} className="grid gap-2 px-4 py-3.5 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1.2fr)_90px_90px_160px] md:items-center md:gap-3">
                <div className="flex items-center gap-2.5"><span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-[#A8C6E7]/50 font-serif text-base">{row.name.slice(0, 1).toUpperCase()}</span><span className="min-w-0 break-words text-[15px] font-semibold">{row.name}</span></div>
                <p className="break-words text-[14px] text-[#2F4466]/80">{row.eventName}</p>
                <p className="text-[14px] text-[#2F4466]/80"><span className="text-[12px] font-semibold uppercase tracking-wide text-[#2F4466]/55 md:hidden">Foto: </span>{row.photos.toLocaleString("id-ID")}</p>
                <p className="text-[14px] text-[#2F4466]/80"><span className="text-[12px] font-semibold uppercase tracking-wide text-[#2F4466]/55 md:hidden">Kuota: </span>{row.quota.toLocaleString("id-ID")}</p>
                <p className="text-[13px] text-[#2F4466]/70"><span className="text-[12px] font-semibold uppercase tracking-wide text-[#2F4466]/55 md:hidden">Bergabung: </span>{formatJoined(row.joinedAt)}</p>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between border-t border-[#2F4466]/10 px-4 py-3">
            <button type="button" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)} className="min-h-11 rounded-full border border-[#2F4466]/20 px-4 text-[13px] font-semibold text-[#2F4466] disabled:opacity-40">Sebelumnya</button>
            <span className="text-[13px] text-[#2F4466]/70">Halaman {currentPage} dari {pageCount}</span>
            <button type="button" disabled={currentPage >= pageCount} onClick={() => setPage(currentPage + 1)} className="min-h-11 rounded-full border border-[#2F4466]/20 px-4 text-[13px] font-semibold text-[#2F4466] disabled:opacity-40">Berikutnya</button>
          </div>
        </div>
      )}
    </>
  );
}
