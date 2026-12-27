"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import QRCode from "qrcode";
import {
  addDays,
  addMonths,
  formatDateLong,
  formatDateShort,
  formatMonthYear,
  hourLabel,
  isValidIsoDate,
  monthGrid,
  monthStart,
  weekDays,
  type EventCategory,
  type WorkspaceEvent,
} from "./workspace-data";

const START_HOUR = 8;
const END_HOUR = 20;
const SLOT_HEIGHT = 76;
const HOURS = Array.from({ length: END_HOUR - START_HOUR }, (_, index) => START_HOUR + index);
const WEEKDAY_SHORT = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const VIEWS = [
  { id: "bulan", label: "Bulan" },
  { id: "minggu", label: "Minggu" },
  { id: "hari", label: "Hari" },
] as const;

type View = (typeof VIEWS)[number]["id"];
type CreateSlot = { date: string; hour: number };

const cardTone: Record<EventCategory, string> = {
  Akad: "border-[#2F4466]/25 bg-[#FFF7D6]",
  Resepsi: "border-[#2F4466]/25 bg-[#A8C6E7]/45",
  Lainnya: "border-[#2F4466]/20 bg-[#FFE08A]/60",
};

function clampRange(event: WorkspaceEvent) {
  const start = Math.max(START_HOUR, Math.min(END_HOUR - 1, event.startHour));
  const end = Math.max(start + 1, Math.min(END_HOUR, event.endHour));
  return { start, end };
}

function layoutDayEvents(events: WorkspaceEvent[]) {
  const laneEnds: number[] = [];
  const placed = [...events]
    .sort((a, b) => a.startHour - b.startHour)
    .map((event) => {
      const { start, end } = clampRange(event);
      let lane = laneEnds.findIndex((endHour) => endHour <= start);
      if (lane === -1) {
        lane = laneEnds.length;
        laneEnds.push(end);
      } else {
        laneEnds[lane] = end;
      }
      return { event, start, end, lane };
    });
  return { placed, lanes: Math.max(1, laneEnds.length) };
}

function EventCard({ event, onOpen }: { event: WorkspaceEvent; onOpen?: () => void }) {
  const body = (
    <>
      <span className="flex items-start gap-2">
        {event.thumbnail && (
          <img src={event.thumbnail} alt="" loading="lazy" className="mt-0.5 size-9 shrink-0 rounded-lg object-cover" />
        )}
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-1.5">
            <span className="truncate font-serif text-[17px] font-medium leading-5">{event.name}</span>
            {event.isDemo && <span className="rounded-full border border-[#2F4466]/20 bg-[#FFFDF5]/80 px-1.5 text-[11px] font-semibold uppercase tracking-wide">Contoh</span>}
          </span>
          <span className="mt-0.5 block truncate text-[13px] text-[#2F4466]/75">{event.timeLabel}</span>
        </span>
      </span>
      <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] text-[#2F4466]/80">
        <span>{event.guestCount.toLocaleString("id-ID")} tamu</span>
        <span aria-hidden="true">·</span>
        <span>{event.photoCount.toLocaleString("id-ID")} foto</span>
      </span>
    </>
  );
  if (onOpen) {
    return (
      <button type="button" onClick={onOpen} className={`block w-full rounded-2xl border p-3 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F4466] ${cardTone[event.category]}`}>
        {body}
      </button>
    );
  }
  return (
    <Link
      href={`/admin/album?event=${event.id}`}
      aria-label={`${event.name}, ${event.timeLabel}, ${event.guestCount} tamu, ${event.photoCount} foto`}
      className={`block h-full overflow-hidden rounded-xl border p-2 text-[#2F4466] shadow-sm transition hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F4466] ${cardTone[event.category]}`}
    >
      <span className="flex items-start gap-1.5">
        {event.thumbnail && <img src={event.thumbnail} alt="" loading="lazy" className="mt-0.5 size-6 shrink-0 rounded-md object-cover" />}
        <span className="min-w-0">
          <span className="block break-words font-serif text-[15px] font-medium leading-4">{event.name}</span>
          <span className="mt-0.5 block break-words text-[12px] leading-4 text-[#2F4466]/75">{event.timeLabel}</span>
        </span>
      </span>
      <span className="mt-1 block truncate text-[12px] leading-4 text-[#2F4466]/80">
        {event.guestCount.toLocaleString("id-ID")} tamu · {event.photoCount.toLocaleString("id-ID")} foto
      </span>
    </Link>
  );
}

export function CalendarBoard({ events, isDemo, today }: { events: WorkspaceEvent[]; isDemo: boolean; today: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [view, setView] = useState<View>("minggu");
  const dateParam = searchParams.get("date");
  const activeDate = dateParam && isValidIsoDate(dateParam) ? dateParam : today;
  // Native replaceState is picked up by useSearchParams, so the board and the ?date= URL always agree.
  function setActiveDate(iso: string) {
    window.history.replaceState(null, "", `/admin?date=${iso}`);
  }
  const [showDemo, setShowDemo] = useState(true);
  const [createSlot, setCreateSlot] = useState<CreateSlot | null>(null);
  const [toast, setToast] = useState("");

  const visibleEvents = isDemo && !showDemo ? [] : events;
  const monthDays = monthGrid(activeDate);
  const week = weekDays(activeDate);
  const eventsByDate = new Map<string, WorkspaceEvent[]>();
  for (const event of [...visibleEvents].sort((a, b) => a.startHour - b.startHour)) {
    eventsByDate.set(event.date, [...(eventsByDate.get(event.date) ?? []), event]);
  }

  function shiftMonth(direction: -1 | 1) {
    if (view === "bulan") setActiveDate(monthStart(addMonths(activeDate, direction)));
    else if (view === "minggu") setActiveDate(addDays(activeDate, 7 * direction));
    else setActiveDate(addDays(activeDate, direction));
  }

  const rangeDates = view === "bulan"
    ? monthDays.filter((iso) => iso.slice(0, 7) === activeDate.slice(0, 7))
    : view === "minggu"
      ? week
      : [activeDate];
  const rangeEvents = rangeDates.flatMap((date) => (eventsByDate.get(date) ?? []).map((event) => ({ event, date })));
  const isEmpty = visibleEvents.length === 0;
  const activeDayEvents = eventsByDate.get(activeDate) ?? [];
  const activeDayLayout = layoutDayEvents(activeDayEvents);
  const activeYear = activeDate.slice(0, 4);
  const eventYears = events.map((event) => Number(event.date.slice(0, 4))).filter((year) => Number.isFinite(year));
  const minYear = Math.min(Number(today.slice(0, 4)), ...eventYears, Number(activeYear)) - 1;
  const maxYear = Math.max(Number(today.slice(0, 4)), ...eventYears, Number(activeYear)) + 2;
  const yearOptions = Array.from({ length: maxYear - minYear + 1 }, (_, index) => String(minYear + index));
  const isHourCovered = (hour: number) => activeDayEvents.some((event) => {
    const range = clampRange(event);
    return range.start <= hour && hour < range.end;
  });

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[13px] font-semibold uppercase tracking-[0.14em] text-[#2F4466]/65">Ruang kerja</p>
          <h1 className="mt-1 truncate text-[clamp(1.9rem,4vw,2.6rem)] capitalize leading-tight">{formatMonthYear(activeDate)}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Pilih bulan"
            value={activeDate.slice(5, 7)}
            onChange={(event) => setActiveDate(`${activeYear}-${event.target.value}-01`)}
            className="min-h-11 rounded-full border border-[#2F4466]/20 bg-white/70 px-3.5 text-[14px] font-semibold text-[#2F4466] focus-visible:outline-2 focus-visible:outline-[#2F4466]"
          >
            {MONTHS.map((month, index) => (
              <option key={month} value={String(index + 1).padStart(2, "0")}>{month}</option>
            ))}
          </select>
          <select
            aria-label="Pilih tahun"
            value={activeYear}
            onChange={(event) => setActiveDate(`${event.target.value}-${activeDate.slice(5, 7)}-01`)}
            className="min-h-11 rounded-full border border-[#2F4466]/20 bg-white/70 px-3.5 text-[14px] font-semibold text-[#2F4466] focus-visible:outline-2 focus-visible:outline-[#2F4466]"
          >
            {yearOptions.map((year) => (
              <option key={year} value={year}>{year}</option>
            ))}
          </select>
          <div className="flex items-center gap-1 rounded-full border border-[#2F4466]/20 bg-white/70 p-1">
            <button type="button" aria-label="Periode sebelumnya" onClick={() => shiftMonth(-1)} className="grid size-10 place-items-center rounded-full text-lg text-[#2F4466] transition hover:bg-[#FFF7D6] focus-visible:outline-2 focus-visible:outline-[#2F4466]">
              ‹
            </button>
            <button type="button" onClick={() => setActiveDate(today)} className="min-h-10 rounded-full px-3 text-[14px] font-semibold text-[#2F4466] transition hover:bg-[#FFF7D6] focus-visible:outline-2 focus-visible:outline-[#2F4466]">
              Hari ini
            </button>
            <button type="button" aria-label="Periode berikutnya" onClick={() => shiftMonth(1)} className="grid size-10 place-items-center rounded-full text-lg text-[#2F4466] transition hover:bg-[#FFF7D6] focus-visible:outline-2 focus-visible:outline-[#2F4466]">
              ›
            </button>
          </div>
          <div role="tablist" aria-label="Tampilan kalender" className="flex rounded-full border border-[#2F4466]/20 bg-white/70 p-1">
            {VIEWS.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={view === item.id}
                onClick={() => setView(item.id)}
                className={`min-h-10 rounded-full px-3.5 text-[14px] font-semibold transition focus-visible:outline-2 focus-visible:outline-[#2F4466] ${
                  view === item.id ? "bg-[#2F4466] text-[#FFFDF5]" : "text-[#2F4466] hover:bg-[#FFF7D6]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setCreateSlot({ date: activeDate, hour: 9 })}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-[#2F4466] px-4 text-[14px] font-semibold text-[#FFFDF5] transition hover:bg-[#253752] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F4466]"
          >
            <span aria-hidden="true">+</span> Buat acara
          </button>
        </div>
      </header>

      {isDemo && showDemo && (
        <div role="note" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#2F4466]/20 bg-[#FFF2B2]/70 px-4 py-3">
          <p className="text-[14px] leading-6 text-[#2F4466]">
            <span className="font-semibold">Data contoh.</span> Semua acara, jumlah tamu, dan foto di bawah adalah placeholder sampai Anda membuat acara nyata.
          </p>
          <button
            type="button"
            onClick={() => setShowDemo(false)}
            className="min-h-10 rounded-full border border-[#2F4466]/25 bg-white/60 px-3.5 text-[13px] font-semibold text-[#2F4466] transition hover:bg-white focus-visible:outline-2 focus-visible:outline-[#2F4466]"
          >
            Sembunyikan contoh
          </button>
        </div>
      )}

      {toast && (
        <p role="status" className="rounded-2xl border border-[#2F4466]/15 bg-[#FFF7D6] px-4 py-3 text-[14px] text-[#2F4466]">
          {toast}
        </p>
      )}

      <div className="grid grid-cols-7 gap-1.5 sm:gap-2" role="group" aria-label="Pilih tanggal aktif">
        {weekDays(activeDate).map((iso, index) => {
          const isActive = iso === activeDate;
          const isToday = iso === today;
          const count = eventsByDate.get(iso)?.length ?? 0;
          return (
            <button
              key={iso}
              type="button"
              aria-pressed={isActive}
              onClick={() => setActiveDate(iso)}
              className={`relative flex min-h-16 min-w-0 flex-col items-center justify-center rounded-2xl border px-1 py-2 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F4466] ${
                isActive
                  ? "border-[#2F4466] bg-[#2F4466] text-[#FFFDF5] shadow-sm"
                  : isToday
                    ? "border-[#2F4466]/35 bg-[#FFF7D6] text-[#2F4466]"
                    : "border-[#2F4466]/15 bg-white/60 text-[#2F4466] hover:bg-[#FFF7D6]"
              }`}
            >
              <span className={`text-[12px] font-semibold uppercase tracking-wide ${isActive ? "text-[#FFFDF5]/75" : "text-[#2F4466]/65"}`}>{WEEKDAY_SHORT[index]}</span>
              <span className="font-serif text-xl leading-6">{Number(iso.slice(8, 10))}</span>
              {count > 0 && <span aria-hidden="true" className={`absolute bottom-1.5 size-1.5 rounded-full ${isActive ? "bg-[#FFE08A]" : "bg-[#2F4466]"}`} />}
              {count > 0 && <span className="sr-only">{count} acara</span>}
            </button>
          );
        })}
      </div>

      {isEmpty ? (
        <div className="rounded-3xl border border-dashed border-[#2F4466]/25 bg-white/60 px-6 py-14 text-center">
          <span aria-hidden="true" className="mx-auto grid size-12 place-items-center rounded-full bg-[#FFF2B2] font-serif text-xl text-[#2F4466]">✿</span>
          <p className="mt-4 font-serif text-2xl">{isDemo && !showDemo ? "Data contoh disembunyikan" : "Belum ada acara"}</p>
          <p className="mx-auto mt-2 max-w-md text-[15px] leading-7 text-[#2F4466]/75">
            {isDemo && !showDemo
              ? "Tampilkan kembali data contoh atau buat acara nyata untuk mulai mengisi kalender."
              : "Buat acara pertama untuk mulai menyiapkan album dan QR untuk tamu."}
          </p>
          <div className="mt-6 flex flex-col-reverse justify-center gap-3 sm:flex-row">
            {isDemo && !showDemo && (
              <button
                type="button"
                onClick={() => setShowDemo(true)}
                className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#2F4466]/25 px-5 text-[15px] font-semibold text-[#2F4466] transition hover:bg-[#FFF7D6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F4466]"
              >
                Tampilkan data contoh
              </button>
            )}
            <button
              type="button"
              onClick={() => setCreateSlot({ date: activeDate, hour: 9 })}
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#2F4466] px-5 text-[15px] font-semibold text-[#FFFDF5] transition hover:bg-[#253752] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F4466]"
            >
              Buat acara
            </button>
          </div>
        </div>
      ) : (
        <>
          {view === "bulan" && (
            <div className="hidden overflow-hidden rounded-3xl border border-[#2F4466]/15 bg-white/60 md:block">
              <div className="grid grid-cols-7 border-b border-[#2F4466]/10 bg-[#FFF7D6]/60 text-center text-[12px] font-semibold uppercase tracking-wide text-[#2F4466]/70">
                {WEEKDAY_SHORT.map((day) => (
                  <span key={day} className="py-2.5">{day}</span>
                ))}
              </div>
              <div className="grid grid-cols-7">
                {monthDays.map((iso) => {
                  const inMonth = iso.slice(0, 7) === activeDate.slice(0, 7);
                  const isActive = iso === activeDate;
                  const dayEvents = eventsByDate.get(iso) ?? [];
                  return (
                    <div
                      key={iso}
                      className={`min-h-28 border-b border-r border-[#2F4466]/10 p-1.5 last:border-r-0 ${
                        isActive ? "bg-[#FFF2B2]/60" : inMonth ? "bg-white/40" : "bg-[#2F4466]/[0.03]"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setActiveDate(iso)}
                        aria-label={`Pilih ${formatDateLong(iso)}`}
                        aria-pressed={isActive}
                        className={`grid size-8 place-items-center rounded-full text-[13px] font-semibold transition focus-visible:outline-2 focus-visible:outline-[#2F4466] ${
                          iso === today
                            ? "bg-[#A8C6E7] text-[#2F4466]"
                            : isActive
                              ? "bg-[#2F4466] text-[#FFFDF5]"
                              : inMonth
                                ? "text-[#2F4466] hover:bg-[#FFF7D6]"
                                : "text-[#2F4466]/35 hover:bg-[#FFF7D6]"
                        }`}
                      >
                        {Number(iso.slice(8, 10))}
                      </button>
                      <div className="mt-1 space-y-1">
                        {dayEvents.slice(0, 2).map((event) => (
                          <Link
                            key={event.id}
                            href={`/admin/album?event=${event.id}`}
                            className={`flex items-center gap-1.5 rounded-lg border px-1.5 py-1 text-[12px] leading-4 text-[#2F4466] transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-[#2F4466] ${cardTone[event.category]}`}
                          >
                            {event.thumbnail && <img src={event.thumbnail} alt="" loading="lazy" className="size-5 shrink-0 rounded object-cover" />}
                            <span className="min-w-0 truncate">
                              <span className="font-semibold">{event.timeLabel.split(" ")[0]}</span> {event.name}
                            </span>
                          </Link>
                        ))}
                        {dayEvents.length > 2 && <p className="px-1 text-[12px] text-[#2F4466]/65">+{dayEvents.length - 2} lainnya</p>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {view === "minggu" && (
            <div className="hidden overflow-hidden rounded-3xl border border-[#2F4466]/15 bg-white/60 md:block">
              <div className="flex border-b border-[#2F4466]/10 bg-[#FFF7D6]/60">
                <span className="w-14 shrink-0" />
                {week.map((iso, index) => (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => setActiveDate(iso)}
                    className={`min-h-12 flex-1 px-1 py-2 text-center transition hover:bg-[#FFF2B2]/70 focus-visible:outline-2 focus-visible:outline-[#2F4466] ${
                      iso === activeDate ? "bg-[#FFF2B2] text-[#2F4466]" : "text-[#2F4466]/80"
                    }`}
                  >
                    <span className="block text-[12px] font-semibold uppercase tracking-wide">{WEEKDAY_SHORT[index]}</span>
                    <span className={`mt-0.5 inline-grid size-7 place-items-center rounded-full font-serif text-lg ${iso === today ? "bg-[#A8C6E7] text-[#2F4466]" : ""}`}>
                      {Number(iso.slice(8, 10))}
                    </span>
                  </button>
                ))}
              </div>
              <div className="flex">
                <div className="w-14 shrink-0" aria-hidden="true">
                  {HOURS.map((hour) => (
                    <div key={hour} style={{ height: SLOT_HEIGHT }} className="border-b border-[#2F4466]/5 pt-1 pr-2 text-right text-[12px] font-medium text-[#2F4466]/55">
                      {hourLabel(hour)}
                    </div>
                  ))}
                </div>
                {week.map((date) => {
                  const dayEvents = eventsByDate.get(date) ?? [];
                  const { placed, lanes } = layoutDayEvents(dayEvents);
                  return (
                    <div key={date} className="relative min-w-0 flex-1 border-l border-[#2F4466]/10">
                      {HOURS.map((hour) => (
                        <button
                          key={hour}
                          type="button"
                          onClick={() => setCreateSlot({ date, hour })}
                          aria-label={`Buat acara ${formatDateShort(date)} pukul ${hourLabel(hour)}`}
                          className="block w-full border-b border-[#2F4466]/5 transition hover:bg-[#FFF7D6]/70 focus-visible:z-20 focus-visible:bg-[#FFF2B2] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#2F4466]"
                          style={{ height: SLOT_HEIGHT }}
                        />
                      ))}
                      {placed.map(({ event, start, end, lane }) => (
                        <div
                          key={event.id}
                          className="absolute z-10 p-1"
                          style={{
                            top: (start - START_HOUR) * SLOT_HEIGHT,
                            height: (end - start) * SLOT_HEIGHT,
                            left: `${(lane / lanes) * 100}%`,
                            width: `${100 / lanes}%`,
                          }}
                        >
                          <EventCard event={event} />
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {view === "hari" && (
            <div className="hidden overflow-hidden rounded-3xl border border-[#2F4466]/15 bg-white/60 md:block">
              <div className="border-b border-[#2F4466]/10 bg-[#FFF7D6]/60 px-4 py-3">
                <p className="font-serif text-xl capitalize">{formatDateLong(activeDate)}</p>
              </div>
              <div className="flex">
                <div className="w-16 shrink-0" aria-hidden="true">
                  {HOURS.map((hour) => (
                    <div key={hour} style={{ height: SLOT_HEIGHT }} className="border-b border-[#2F4466]/5 pt-1 pr-2 text-right text-[12px] font-medium text-[#2F4466]/55">
                      {hourLabel(hour)}
                    </div>
                  ))}
                </div>
                <div className="relative min-w-0 flex-1 border-l border-[#2F4466]/10">
                  {HOURS.map((hour) =>
                    isHourCovered(hour) ? (
                      <div key={hour} aria-hidden="true" style={{ height: SLOT_HEIGHT }} className="border-b border-[#2F4466]/5" />
                    ) : (
                      <button
                        key={hour}
                        type="button"
                        onClick={() => setCreateSlot({ date: activeDate, hour })}
                        aria-label={`Buat acara ${formatDateShort(activeDate)} pukul ${hourLabel(hour)}`}
                        className="block w-full border-b border-[#2F4466]/5 px-2 text-left text-[13px] text-[#2F4466]/40 transition hover:bg-[#FFF7D6]/70 hover:text-[#2F4466]/70 focus-visible:z-20 focus-visible:bg-[#FFF2B2] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#2F4466]"
                        style={{ height: SLOT_HEIGHT }}
                      >
                        + Tambah acara pukul {hourLabel(hour)}
                      </button>
                    ),
                  )}
                  {activeDayLayout.placed.map(({ event, start, end, lane }) => (
                    <div
                      key={event.id}
                      className="absolute z-10 p-1"
                      style={{
                        top: (start - START_HOUR) * SLOT_HEIGHT,
                        height: (end - start) * SLOT_HEIGHT,
                        left: `${(lane / activeDayLayout.lanes) * 100}%`,
                        width: `${100 / activeDayLayout.lanes}%`,
                      }}
                    >
                      <EventCard event={event} />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="space-y-4 md:hidden" aria-label="Agenda per hari">
            {rangeEvents.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-[#2F4466]/25 bg-white/60 px-5 py-10 text-center">
                <p className="font-serif text-xl">Belum ada acara</p>
                <p className="mt-1 text-[14px] leading-6 text-[#2F4466]/70">Tidak ada acara pada rentang tanggal ini.</p>
                <button
                  type="button"
                  onClick={() => setCreateSlot({ date: activeDate, hour: 9 })}
                  className="mt-4 inline-flex min-h-11 items-center justify-center rounded-full bg-[#2F4466] px-5 text-[14px] font-semibold text-[#FFFDF5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F4466]"
                >
                  Buat acara
                </button>
              </div>
            ) : (
              rangeDates
                .filter((date) => (eventsByDate.get(date)?.length ?? 0) > 0)
                .map((date) => (
                  <section key={date} aria-label={`Agenda ${formatDateLong(date)}`} className="rounded-3xl border border-[#2F4466]/15 bg-white/60 p-3">
                    <div className="flex items-baseline justify-between gap-2 px-1">
                      <h2 className="font-serif text-lg capitalize">{formatDateLong(date, { weekday: "long", day: "numeric", month: "long" })}</h2>
                      {date === today && <span className="rounded-full bg-[#A8C6E7]/60 px-2 py-0.5 text-[12px] font-semibold">Hari ini</span>}
                    </div>
                    <div className="mt-2 space-y-2">
                      {(eventsByDate.get(date) ?? []).map((event) => (
                        <EventCard key={event.id} event={event} onOpen={() => router.push(`/admin/album?event=${event.id}`)} />
                      ))}
                    </div>
                  </section>
                ))
            )}
          </div>

          {view === "minggu" && (
            <p className="hidden text-center text-[13px] text-[#2F4466]/60 md:block">
              Klik slot jam yang kosong untuk membuat acara pada tanggal dan jam tersebut.
            </p>
          )}
        </>
      )}

      {createSlot && (
        <CreateEventPopover
          key={`${createSlot.date}-${createSlot.hour}`}
          slot={createSlot}
          onClose={() => setCreateSlot(null)}
          onCreated={(name) => {
            setToast(`Acara "${name}" berhasil dibuat.`);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}

function CreateEventPopover({ slot, onClose, onCreated }: { slot: CreateSlot; onClose: () => void; onCreated: (name: string) => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [qrUrl, setQrUrl] = useState("");
  const [qrImage, setQrImage] = useState("");
  const [qrError, setQrError] = useState("");
  const [copyMessage, setCopyMessage] = useState("");
  const [category, setCategory] = useState("Akad");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    if (data.get("category") === "Lainnya" && !String(data.get("category_other") ?? "").trim()) {
      setError("Tuliskan nama kategori lainnya.");
      return;
    }
    const startTime = String(data.get("start_time") ?? "");
    const endTime = String(data.get("end_time") ?? "");
    if (!startTime || !endTime) {
      setError("Isi jam mulai dan jam selesai.");
      return;
    }
    {
      const minutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));
      const startMinutes = minutes(startTime);
      const endMinutes = minutes(endTime);
      if (endMinutes <= startMinutes) {
        setError("Jam selesai harus setelah jam mulai.");
        return;
      }
      if (startMinutes < START_HOUR * 60 || endMinutes > END_HOUR * 60) {
        setError(`Jam acara harus di antara ${hourLabel(START_HOUR)} dan ${hourLabel(END_HOUR)}.`);
        return;
      }
      if (endMinutes - startMinutes < 60) {
        setError("Durasi acara minimal 1 jam.");
        return;
      }
    }
    setBusy(true);
    setError("");
    setMessage("");
    setCopyMessage("");
    setQrUrl("");
    setQrError("");
    try {
      const response = await fetch("/api/admin/events/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: data.get("name"),
          event_date: data.get("event_date"),
          start_time: startTime || null,
          end_time: endTime || null,
          location: data.get("location"),
          category: data.get("category"),
          category_other: data.get("category_other"),
        }),
      });
      const result = (await response.json().catch(() => null)) as { error?: string; token?: unknown; slug?: unknown; origin?: string } | null;
      if (!response.ok) {
        setError(result?.error ?? "Gagal membuat acara.");
        return;
      }
      const name = String(data.get("name") ?? "").trim();
      setMessage("Acara berhasil dibuat.");
      onCreated(name);
      if (typeof result?.token === "string" && result.token && typeof result.slug === "string" && result.slug) {
        const url = `${result.origin ?? window.location.origin}/e/${result.slug}?k=${result.token}`;
        setQrUrl(url);
        try {
          setQrImage(await QRCode.toDataURL(url, { errorCorrectionLevel: "M", margin: 2, width: 256 }));
        } catch {
          setQrError("Gambar QR tidak dapat dibuat. Salin tautan di bawah.");
        }
      }
    } catch {
      setError("Koneksi bermasalah; silakan coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  async function copyQr() {
    try {
      if (!navigator.clipboard) throw new Error();
      await navigator.clipboard.writeText(qrUrl);
      setCopyMessage("Tautan QR disalin.");
    } catch {
      setCopyMessage("Tidak dapat menyalin. Salin tautan secara manual.");
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="create-event-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
      className="fixed inset-0 m-auto max-h-[92vh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-3xl border border-[#2F4466]/20 bg-[#FFFDF5] p-0 text-[#2F4466] shadow-2xl backdrop:bg-[#2F4466]/45"
    >
      <div className="p-5 sm:p-7">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[13px] font-semibold uppercase tracking-wide text-[#2F4466]/65">Buat acara</p>
            <h2 id="create-event-title" className="mt-1 font-serif text-2xl">Acara baru</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup" className="grid size-11 shrink-0 place-items-center rounded-full border border-[#2F4466]/20 text-lg text-[#2F4466] transition hover:bg-[#FFF7D6] focus-visible:outline-2 focus-visible:outline-[#2F4466]">
            ×
          </button>
        </div>

        {message ? (
          <div className="mt-5">
            <p role="status" className="rounded-2xl border border-[#2F4466]/15 bg-[#FFF7D6] px-4 py-3 text-[14px]">{message}</p>
            {qrUrl && (
              <div className="mt-4 rounded-2xl border border-[#2F4466]/15 bg-white/70 p-4 text-center">
                <p className="font-semibold">QR aktif acara baru</p>
                {qrImage && <img src={qrImage} alt="Kode QR aktif untuk acara baru" width={192} height={192} className="mx-auto mt-3 size-44 rounded-xl bg-white p-2" />}
                {qrError && <p role="alert" className="mt-2 text-[13px] text-red-700">{qrError}</p>}
                <a href={qrUrl} className="mt-2 block break-all text-[13px] underline">{qrUrl}</a>
                <button type="button" onClick={copyQr} className="mt-3 min-h-10 rounded-full border border-[#2F4466]/25 px-4 text-[13px] font-semibold transition hover:bg-[#FFF7D6] focus-visible:outline-2 focus-visible:outline-[#2F4466]">
                  Salin tautan
                </button>
                {copyMessage && <p aria-live="polite" className="mt-2 text-[13px] text-[#2F4466]/75">{copyMessage}</p>}
              </div>
            )}
            <button type="button" onClick={onClose} className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-full bg-[#2F4466] px-5 text-[15px] font-semibold text-[#FFFDF5] transition hover:bg-[#253752] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F4466]">
              Selesai
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-5 space-y-4">
            <label className="block text-[14px] font-semibold">
              Nama acara
              <input required maxLength={120} name="name" placeholder="Misalnya: Pernikahan Raka & Sinta" className="mt-1.5 min-h-12 w-full rounded-xl border border-[#2F4466]/25 bg-white px-3.5 text-base font-normal text-[#2F4466] outline-none placeholder:text-[#2F4466]/40 focus:border-[#2F4466] focus:ring-2 focus:ring-[#2F4466]/20" />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-[14px] font-semibold">
                Tanggal
                <input required type="date" name="event_date" defaultValue={slot.date} className="mt-1.5 min-h-12 w-full rounded-xl border border-[#2F4466]/25 bg-white px-3.5 text-base font-normal text-[#2F4466] outline-none focus:border-[#2F4466] focus:ring-2 focus:ring-[#2F4466]/20" />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block text-[14px] font-semibold">
                  Jam mulai
                  <input required type="time" name="start_time" step={60} min={hourLabel(START_HOUR)} max={hourLabel(END_HOUR - 1)} defaultValue={hourLabel(Math.max(START_HOUR, Math.min(END_HOUR - 1, Math.floor(slot.hour))))} className="mt-1.5 min-h-12 w-full rounded-xl border border-[#2F4466]/25 bg-white px-3.5 text-base font-normal text-[#2F4466] outline-none focus:border-[#2F4466] focus:ring-2 focus:ring-[#2F4466]/20" />
                </label>
                <label className="block text-[14px] font-semibold">
                  Jam selesai
                  <input required type="time" name="end_time" step={60} min={hourLabel(START_HOUR + 1)} max={hourLabel(END_HOUR)} defaultValue={hourLabel(Math.min(END_HOUR, Math.max(START_HOUR + 1, Math.floor(slot.hour) + 2)))} className="mt-1.5 min-h-12 w-full rounded-xl border border-[#2F4466]/25 bg-white px-3.5 text-base font-normal text-[#2F4466] outline-none focus:border-[#2F4466] focus:ring-2 focus:ring-[#2F4466]/20" />
                </label>
              </div>
            </div>
            <label className="block text-[14px] font-semibold">
              Lokasi
              <input name="location" placeholder="Balai Kartini, Jakarta" className="mt-1.5 min-h-12 w-full rounded-xl border border-[#2F4466]/25 bg-white px-3.5 text-base font-normal text-[#2F4466] outline-none placeholder:text-[#2F4466]/40 focus:border-[#2F4466] focus:ring-2 focus:ring-[#2F4466]/20" />
            </label>
            <div className="space-y-2">
              <label className="block text-[14px] font-semibold">
                Kategori
                <select
                  name="category"
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                  className="mt-1.5 min-h-12 w-full rounded-xl border border-[#2F4466]/25 bg-white px-3.5 text-base font-normal text-[#2F4466] outline-none focus:border-[#2F4466] focus:ring-2 focus:ring-[#2F4466]/20"
                >
                  <option value="Akad">Akad</option>
                  <option value="Resepsi">Resepsi</option>
                  <option value="Lainnya">Lainnya</option>
                </select>
              </label>
              {category === "Lainnya" && (
                <label className="block text-[14px] font-semibold">
                  Kategori lainnya
                  <input required name="category_other" maxLength={40} placeholder="Misalnya: Syukuran" className="mt-1.5 min-h-12 w-full rounded-xl border border-[#2F4466]/25 bg-white px-3.5 text-base font-normal text-[#2F4466] outline-none placeholder:text-[#2F4466]/40 focus:border-[#2F4466] focus:ring-2 focus:ring-[#2F4466]/20" />
                </label>
              )}
            </div>
            <p className="rounded-2xl bg-[#FFF7D6] px-3.5 py-2.5 text-[13px] leading-5 text-[#2F4466]/80">
              Jam, lokasi, dan kategori baru tampil di kalender setelah migrasi database terbaru dijalankan.
            </p>
            {error && <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[14px] text-red-700">{error}</p>}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" disabled={busy} onClick={onClose} className="min-h-11 rounded-full border border-[#2F4466]/25 px-5 text-[14px] font-semibold transition hover:bg-[#FFF7D6] focus-visible:outline-2 focus-visible:outline-[#2F4466] disabled:opacity-60">
                Batal
              </button>
              <button type="submit" disabled={busy} className="min-h-11 rounded-full bg-[#2F4466] px-5 text-[14px] font-semibold text-[#FFFDF5] transition hover:bg-[#253752] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F4466] disabled:opacity-60">
                {busy ? "Menyimpan..." : "Buat acara"}
              </button>
            </div>
          </form>
        )}
      </div>
    </dialog>
  );
}
