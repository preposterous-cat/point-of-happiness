import Link from "next/link";
import { redirect } from "next/navigation";
import { getAdminGuests, getAdminWorkspace } from "@/lib/admin/workspace";
import { demoGuests, formatDateShort, resolveEvents } from "../workspace-data";
import { GuestsTable, type GuestTableRow } from "./guests-table";

export const instant = false;

export default async function GuestsPage() {
  const { admin, events, today } = await getAdminWorkspace();
  if (!admin) redirect("/admin/login");
  const resolved = resolveEvents(events, today);
  const realGuests = resolved.isDemo ? null : await getAdminGuests(resolved.events);

  const rows: GuestTableRow[] = resolved.isDemo
    ? demoGuests.map((guest, index) => ({
        id: guest.id,
        name: guest.name,
        eventId: resolved.events[index % resolved.events.length]?.id ?? "demo",
        eventName: resolved.events[index % resolved.events.length]?.name ?? "Acara contoh",
        photos: guest.photos,
        quota: guest.quota,
        joinedAt: guest.joinedAt,
      }))
    : (realGuests?.guests ?? []).map((guest) => ({
        id: guest.id,
        name: guest.name,
        eventId: guest.eventId,
        eventName: guest.eventName,
        photos: guest.photoCount,
        quota: guest.quota,
        joinedAt: guest.createdAt,
      }));

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[13px] font-semibold uppercase tracking-[0.14em] text-[#2F4466]/65">Tamu</p>
          <h1 className="mt-1 text-[clamp(1.9rem,4vw,2.6rem)] leading-tight">Daftar tamu</h1>
        </div>
      </header>

      {resolved.isDemo && (
        <div role="note" className="rounded-2xl border border-[#2F4466]/20 bg-[#FFF2B2]/70 px-4 py-3 text-[14px] leading-6 text-[#2F4466]">
          <span className="font-semibold">Data contoh.</span> Belum ada acara nyata. Daftar tamu, kuota, dan jumlah foto di bawah adalah placeholder.
        </div>
      )}

      {realGuests?.error ? (
        <div role="alert" className="rounded-3xl border border-red-200 bg-red-50 px-6 py-10 text-center">
          <p className="font-serif text-2xl text-red-800">Daftar tamu gagal dimuat</p>
          <p className="mx-auto mt-2 max-w-md text-[15px] leading-7 text-red-700">Layanan data tamu sedang bermasalah. Coba muat ulang halaman ini.</p>
          <Link href="/admin/tamu" className="mt-5 inline-flex min-h-11 items-center justify-center rounded-full bg-[#2F4466] px-5 text-[14px] font-semibold text-[#FFFDF5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F4466]">
            Coba lagi
          </Link>
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#2F4466]/25 bg-white/60 px-6 py-14 text-center">
          <p className="font-serif text-2xl">Belum ada tamu</p>
          <p className="mx-auto mt-2 max-w-md text-[15px] leading-7 text-[#2F4466]/75">Tamu akan muncul di sini setelah memindai QR acara dan mengunggah foto pertama.</p>
          <Link href="/admin/qr" className="mt-5 inline-flex min-h-11 items-center justify-center rounded-full bg-[#2F4466] px-5 text-[14px] font-semibold text-[#FFFDF5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F4466]">
            Buka QR acara
          </Link>
        </div>
      ) : <GuestsTable rows={rows} events={resolved.events.map((event) => ({ id: event.id, name: event.name }))} />}

      {resolved.events.length > 0 && (
        <p className="text-[13px] text-[#2F4466]/60">
          Acara terbaru: {resolved.events[0].name} · {formatDateShort(resolved.events[0].date)}
        </p>
      )}
    </div>
  );
}
