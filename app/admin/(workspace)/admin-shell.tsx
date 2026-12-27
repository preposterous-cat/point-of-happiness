"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  demoNotifications,
  formatDateShort,
  formatMonthYear,
  monthGrid,
  type EventCategory,
  type WorkspaceEvent,
} from "./workspace-data";

type AdminShellProps = {
  adminEmail: string;
  events: WorkspaceEvent[];
  today: string;
  isDemo: boolean;
  children: ReactNode;
};

const navItems = [
  { href: "/admin", label: "Kalender", icon: "calendar" },
  { href: "/admin/album", label: "Album", icon: "album" },
  { href: "/admin/tamu", label: "Tamu", icon: "guests" },
  { href: "/admin/qr", label: "QR acara", icon: "qr" },
  { href: "/admin/pengaturan", label: "Pengaturan", icon: "settings" },
] as const;

const categories: Array<"Semua" | EventCategory> = ["Semua", "Akad", "Resepsi", "Lainnya"];
const categoryDot: Record<EventCategory, string> = { Akad: "bg-[#FFE08A]", Resepsi: "bg-[#A8C6E7]", Lainnya: "bg-[#FFF7D6]" };
const weekdayShort = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

function MenuIcon({ name }: { name: (typeof navItems)[number]["icon"] | "bell" | "menu" | "close" | "logout" }) {
  const paths: Record<string, ReactNode> = {
    calendar: <><rect x="3.5" y="5" width="17" height="15" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
    album: <><rect x="3.5" y="4.5" width="17" height="15" rx="3" /><circle cx="9" cy="10" r="1.6" /><path d="m5 17 4.5-4.5 3 3 2-2L19 17" /></>,
    guests: <><circle cx="9" cy="9" r="3" /><path d="M3.5 19c.6-3 2.7-4.5 5.5-4.5s4.9 1.5 5.5 4.5" /><path d="M16 7.2a2.6 2.6 0 0 1 0 5M17.8 15c1.6.6 2.5 1.9 2.7 4" /></>,
    qr: <><rect x="4" y="4" width="6" height="6" rx="1.4" /><rect x="14" y="4" width="6" height="6" rx="1.4" /><rect x="4" y="14" width="6" height="6" rx="1.4" /><path d="M14 14h2.5v2.5H14zM17.5 17.5H20V20h-2.5zM14 20h2M20 14v2" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="M12 3.5v2.2M12 18.3v2.2M5 12H3M21 12h-2M6.8 6.8 5.2 5.2M18.8 18.8l-1.6-1.6M17.2 6.8l1.6-1.6M5.2 18.8l1.6-1.6" /></>,
    bell: <><path d="M6.5 10a5.5 5.5 0 0 1 11 0c0 4 1.5 5.5 1.5 5.5H5S6.5 14 6.5 10Z" /><path d="M10 19a2.2 2.2 0 0 0 4 0" /></>,
    menu: <path d="M4 7h16M4 12h16M4 17h16" />,
    close: <path d="m6 6 12 12M18 6 6 18" />,
    logout: <><path d="M10 5H6.5A2.5 2.5 0 0 0 4 7.5v9A2.5 2.5 0 0 0 6.5 19H10" /><path d="M15 8.5 18.5 12 15 15.5M9 12h9.5" /></>,
  };
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-5 shrink-0">
      {paths[name]}
    </svg>
  );
}

export function AdminShell({ adminEmail, events, today, isDemo, children }: AdminShellProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [filter, setFilter] = useState<"Semua" | EventCategory>("Semua");
  const [logoutBusy, setLogoutBusy] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const active = pathname.replace(/\/$/, "");

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const calendarDays = monthGrid(today);
  const eventDates = new Set(events.map((event) => event.date));
  const upcoming = events.filter((event) => event.date >= today).sort((a, b) => (a.date === b.date ? a.startHour - b.startHour : a.date.localeCompare(b.date)))[0];
  const filteredEvents = filter === "Semua" ? events : events.filter((event) => event.category === filter);
  const totalPhotos = events.reduce((sum, event) => sum + event.photoCount, 0);
  const totalCapacity = events.reduce((sum, event) => sum + event.maxPhotos, 0) || 1;
  const storagePercent = Math.min(100, Math.round((totalPhotos / totalCapacity) * 1000) / 10);
  const photoByCategory = (["Akad", "Resepsi", "Lainnya"] as EventCategory[]).map((category) => ({
    category,
    count: events.filter((event) => event.category === category).reduce((sum, event) => sum + event.photoCount, 0),
  }));
  const maxCategoryPhotos = Math.max(1, ...photoByCategory.map((item) => item.count));
  const notifications = isDemo
    ? demoNotifications
    : [
        { id: "real-1", title: `${events.length} acara terhubung`, detail: upcoming ? `Acara terdekat: ${upcoming.name}.` : "Belum ada acara mendatang.", time: "Sekarang" },
        { id: "real-2", title: "Notifikasi lanjutan belum aktif", detail: "Pengingat retensi dan aktivitas tamu akan muncul setelah fitur notifikasi tersedia.", time: "Info" },
      ];

  async function logout() {
    if (logoutBusy) return;
    setLogoutBusy(true);
    setLogoutError("");
    try {
      const response = await fetch("/api/admin/logout", { method: "POST" });
      if (!response.ok) throw new Error("logout failed");
      // Full navigation drops cached workspace payloads from the previous session.
      window.location.replace("/admin/login");
    } catch {
      setLogoutError("Tidak dapat keluar. Coba lagi.");
    } finally {
      setLogoutBusy(false);
    }
  }

  return (
    <div className="admin-theme min-h-screen bg-[var(--color-background)] lg:grid lg:grid-cols-[340px_minmax(0,1fr)]">
      <aside
        id="admin-sidebar"
        aria-label="Sidebar ruang kerja"
        className={`fixed inset-y-0 left-0 z-40 flex w-[min(340px,88vw)] flex-col gap-5 overflow-y-auto bg-[#2F4466] p-4 text-[#FFFDF5] shadow-2xl transition-[transform,visibility] duration-200 lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:w-auto lg:translate-x-0 lg:visible lg:shadow-none ${open ? "visible translate-x-0" : "invisible -translate-x-full"}`}
      >
        <div className="flex items-center justify-between gap-2">
          <Link href="/admin" onClick={() => setOpen(false)} className="flex min-w-0 items-center gap-3 rounded-xl p-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFE08A]">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[#FFE08A]">
              <Image src="/logo-point-of-happiness.svg" alt="" width={30} height={30} />
            </span>
            <span className="min-w-0">
              <span className="block truncate font-serif text-lg leading-5">Point of Happiness</span>
              <span className="mt-1 block truncate text-[13px] text-[#FFFDF5]/70">{adminEmail}</span>
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Tutup sidebar"
            className="grid size-11 shrink-0 place-items-center rounded-full text-[#FFFDF5] transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[#FFE08A] lg:hidden"
          >
            <MenuIcon name="close" />
          </button>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-[#A8C6E7] font-serif text-lg text-[#2F4466]">
              {(adminEmail.trim()[0] ?? "A").toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[15px] font-semibold leading-5">{adminEmail.split("@")[0] || "Admin"}</p>
              <p className="truncate text-[13px] text-[#FFFDF5]/70">{isDemo ? "Mode contoh" : "Pengelola acara"}</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Notifikasi"
            aria-expanded={notifOpen}
            onClick={() => setNotifOpen((value) => !value)}
            className="relative grid size-11 shrink-0 place-items-center rounded-full border border-white/20 bg-white/5 transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[#FFE08A]"
          >
            <MenuIcon name="bell" />
            <span aria-hidden="true" className="absolute right-2.5 top-2.5 size-2 rounded-full bg-[#FFE08A]" />
          </button>
        </div>

        {notifOpen && (
          <section aria-label="Daftar notifikasi" className="rounded-2xl border border-white/15 bg-white/10 p-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-serif text-lg">Notifikasi</h2>
              {isDemo && <span className="rounded-full bg-[#FFE08A] px-2 py-0.5 text-[12px] font-semibold text-[#2F4466]">Contoh</span>}
            </div>
            <ul className="mt-2 space-y-2">
              {notifications.map((item) => (
                <li key={item.id} className="rounded-xl bg-[#FFFDF5]/10 p-2.5">
                  <p className="text-[14px] font-semibold leading-5">{item.title}</p>
                  <p className="mt-1 text-[13px] leading-5 text-[#FFFDF5]/75">{item.detail}</p>
                  <p className="mt-1 text-[12px] text-[#FFFDF5]/55">{item.time}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        <nav aria-label="Navigasi ruang kerja">
          <ul className="grid gap-1">
            {navItems.map((item) => {
              const isActive = active === item.href;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setOpen(false)}
                    aria-current={isActive ? "page" : undefined}
                    className={`flex min-h-12 items-center gap-3 rounded-xl px-3 text-[15px] font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFE08A] ${
                      isActive ? "bg-[#FFE08A] text-[#2F4466]" : "text-[#FFFDF5]/85 hover:bg-white/10 hover:text-[#FFFDF5]"
                    }`}
                  >
                    <MenuIcon name={item.icon} />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <section aria-label="Kalender mini" className="rounded-2xl border border-white/15 bg-white/[0.07] p-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-serif text-lg capitalize">{formatMonthYear(today)}</h2>
            <span className="text-[12px] text-[#FFFDF5]/65">Tanggal acara ditandai</span>
          </div>
          <div className="mt-2 grid grid-cols-7 text-center text-[12px] text-[#FFFDF5]/60">
            {weekdayShort.map((day) => (
              <span key={day} className="py-1">{day}</span>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {calendarDays.map((iso) => {
              const inMonth = iso.slice(0, 7) === today.slice(0, 7);
              const hasEvent = eventDates.has(iso);
              const isToday = iso === today;
              return (
                <Link
                  key={iso}
                  href={`/admin?date=${iso}`}
                  onClick={() => setOpen(false)}
                  aria-label={`${formatDateShort(iso)}${hasEvent ? ", ada acara" : ""}`}
                  className={`relative grid h-11 place-items-center rounded-full text-[13px] transition focus-visible:outline-2 focus-visible:outline-[#FFE08A] ${
                    isToday ? "bg-[#A8C6E7] font-semibold text-[#2F4466]" : inMonth ? "text-[#FFFDF5] hover:bg-white/10" : "text-[#FFFDF5]/35 hover:bg-white/5"
                  }`}
                >
                  {Number(iso.slice(8, 10))}
                  {hasEvent && <span aria-hidden="true" className={`absolute bottom-1.5 size-1.5 rounded-full ${isToday ? "bg-[#2F4466]" : "bg-[#FFE08A]"}`} />}
                </Link>
              );
            })}
          </div>
        </section>

        <section aria-label="Acara berikutnya" className="rounded-2xl bg-[#FFFDF5] p-4 text-[#2F4466]">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-serif text-lg">Acara berikutnya</h2>
            {isDemo && <span className="rounded-full bg-[#A8C6E7]/50 px-2 py-0.5 text-[12px] font-semibold">Contoh</span>}
          </div>
          {upcoming ? (
            <>
              <p className="mt-2 break-words font-serif text-xl leading-6">{upcoming.name}</p>
              <p className="mt-1 text-[14px] text-[#2F4466]/80">{formatDateShort(upcoming.date)} · {upcoming.timeLabel}</p>
              <p className="mt-1 text-[13px] text-[#2F4466]/70">{upcoming.location}</p>
              <div className="mt-3 flex gap-2">
                <Link href={`/admin/album?event=${upcoming.id}`} onClick={() => setOpen(false)} className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full border border-[#2F4466]/25 bg-[#FFF7D6] px-3 text-[14px] font-semibold transition hover:bg-[#FFF2B2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F4466]">
                  Detail
                </Link>
                <Link href={`/admin/qr?event=${upcoming.id}`} onClick={() => setOpen(false)} className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full bg-[#2F4466] px-3 text-[14px] font-semibold text-[#FFFDF5] transition hover:bg-[#253752] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F4466]">
                  QR
                </Link>
              </div>
            </>
          ) : (
            <div className="mt-2">
              <p className="text-[14px] leading-6 text-[#2F4466]/80">Belum ada acara mendatang.</p>
              <Link href="/admin" onClick={() => setOpen(false)} className="mt-3 inline-flex min-h-11 items-center justify-center rounded-full bg-[#2F4466] px-4 text-[14px] font-semibold text-[#FFFDF5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F4466]">
                Buat acara
              </Link>
            </div>
          )}
        </section>

        <section aria-label="Filter daftar acara" className="rounded-2xl border border-white/15 bg-white/[0.07] p-3">
          <h2 className="font-serif text-lg">Filter acara</h2>
          <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Filter kategori acara">
            {categories.map((category) => (
              <button
                key={category}
                type="button"
                aria-pressed={filter === category}
                onClick={() => setFilter(category)}
                className={`min-h-10 rounded-full px-3 text-[13px] font-semibold transition focus-visible:outline-2 focus-visible:outline-[#FFE08A] ${
                  filter === category ? "bg-[#FFE08A] text-[#2F4466]" : "border border-white/20 text-[#FFFDF5]/85 hover:bg-white/10"
                }`}
              >
                {category}
              </button>
            ))}
          </div>
          {filteredEvents.length ? (
            <ul className="mt-3 max-h-44 space-y-1.5 overflow-y-auto pr-1">
              {filteredEvents.map((event) => (
                <li key={event.id}>
                  <Link href={`/admin/album?event=${event.id}`} onClick={() => setOpen(false)} className="flex min-h-11 items-center gap-2.5 rounded-xl px-2 py-1.5 transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[#FFE08A]">
                    <span aria-hidden="true" className={`size-2.5 shrink-0 rounded-full ${categoryDot[event.category]}`} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-semibold">{event.name}</span>
                      <span className="block text-[12px] text-[#FFFDF5]/65">{formatDateShort(event.date)} · {event.categoryLabel}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-[13px] text-[#FFFDF5]/70">Tidak ada acara untuk kategori ini.</p>
          )}
        </section>

        <section aria-label="Progres penyimpanan" className="rounded-2xl border border-white/15 bg-white/[0.07] p-3">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-serif text-lg">Penyimpanan</h2>
            <span className="text-[13px] font-semibold">{storagePercent}%</span>
          </div>
          <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-white/15" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={storagePercent} aria-label="Progres penyimpanan foto">
            <div className="h-full rounded-full bg-[#FFE08A]" style={{ width: `${Math.max(2, storagePercent)}%` }} />
          </div>
          <p className="mt-1.5 text-[13px] text-[#FFFDF5]/70">
            {totalPhotos.toLocaleString("id-ID")} dari {totalCapacity.toLocaleString("id-ID")} foto
          </p>
          <h3 className="mt-4 text-[13px] font-semibold uppercase tracking-wide text-[#FFFDF5]/65">Foto masuk per kategori</h3>
          <ul className="mt-2 space-y-2">
            {photoByCategory.map((item) => (
              <li key={item.category}>
                <div className="flex items-baseline justify-between gap-2 text-[13px]">
                  <span>{item.category}</span>
                  <span className="font-semibold">{item.count.toLocaleString("id-ID")}</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/15">
                  <div className="h-full rounded-full bg-[#A8C6E7]" style={{ width: `${Math.max(2, Math.round((item.count / maxCategoryPhotos) * 100))}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </section>

        <div className="mt-auto">
          <button
            type="button"
            disabled={logoutBusy}
            onClick={() => void logout()}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-white/20 px-3 text-[14px] font-semibold text-[#FFFDF5] transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[#FFE08A] disabled:opacity-60"
          >
            <MenuIcon name="logout" />
            {logoutBusy ? "Keluar..." : "Keluar"}
          </button>
          {logoutError && <p role="alert" className="mt-2 text-center text-[13px] text-[#FFE08A]">{logoutError}</p>}
        </div>
      </aside>

      {open && (
        <button
          type="button"
          aria-label="Tutup sidebar"
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-30 bg-[#2F4466]/45 backdrop-blur-[2px] lg:hidden"
        />
      )}

      <div className="flex min-h-screen min-w-0 flex-col">
        <header className="flex items-center gap-3 border-b border-[var(--theme-border)]/40 bg-[var(--color-background)] px-4 py-3 lg:hidden">
          <button
            type="button"
            aria-label="Buka sidebar"
            aria-controls="admin-sidebar"
            aria-expanded={open}
            onClick={() => setOpen(true)}
            className="grid size-11 shrink-0 place-items-center rounded-full border border-[var(--theme-border)]/50 bg-[var(--color-soft)] text-[#2F4466] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-focus)]"
          >
            <MenuIcon name="menu" />
          </button>
          <Link href="/admin" className="flex min-w-0 items-center gap-2">
            <Image src="/logo-point-of-happiness.svg" alt="" width={30} height={30} />
            <span className="truncate font-serif text-lg">Point of Happiness</span>
          </Link>
        </header>
        <main className="min-w-0 flex-1 px-4 py-5 sm:px-6 sm:py-7 xl:px-8">{children}</main>
      </div>
    </div>
  );
}
