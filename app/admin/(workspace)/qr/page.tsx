import Link from "next/link";
import { redirect } from "next/navigation";
import { getAdminWorkspace } from "@/lib/admin/workspace";
import { resolveEvents } from "../workspace-data";
import { QrPageClient } from "./qr-page-client";

export const instant = false;

export default async function QrPage({ searchParams }: { searchParams: Promise<{ event?: string | string[] }> }) {
  const { admin, events, today } = await getAdminWorkspace();
  if (!admin) redirect("/admin/login");
  const params = await searchParams;
  const selectedId = typeof params.event === "string" ? params.event : undefined;
  const resolved = resolveEvents(events, today);

  return (
    <div className="space-y-5">
      <header>
        <p className="text-[13px] font-semibold uppercase tracking-[0.14em] text-[#2F4466]/65">QR acara</p>
        <h1 className="mt-1 text-[clamp(1.9rem,4vw,2.6rem)] leading-tight">Kode QR untuk tamu</h1>
        <p className="mt-2 max-w-2xl text-[15px] leading-7 text-[#2F4466]/75">Bagikan QR agar tamu dapat membuka album dan mengunggah foto. Hanya pemilik acara yang dapat mengganti QR.</p>
      </header>

      {resolved.isDemo ? (
        <>
          <div role="note" className="rounded-2xl border border-[#2F4466]/20 bg-[#FFF2B2]/70 px-4 py-3 text-[14px] leading-6 text-[#2F4466]">
            <span className="font-semibold">Data contoh.</span> QR di bawah adalah placeholder dan tidak dapat dipindai. QR asli dibuat otomatis saat Anda membuat acara nyata.
          </div>
          <QrPageClient events={resolved.events} isDemo selectedId={selectedId} />
          <Link href="/admin" className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#2F4466] px-5 text-[14px] font-semibold text-[#FFFDF5] transition hover:bg-[#253752] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F4466]">
            Buat acara nyata
          </Link>
        </>
      ) : (
        <QrPageClient events={resolved.events} selectedId={selectedId} />
      )}
    </div>
  );
}
