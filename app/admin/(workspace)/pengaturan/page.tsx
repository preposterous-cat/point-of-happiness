import { redirect } from "next/navigation";
import { getAdminWorkspace } from "@/lib/admin/workspace";
import { formatDateShort, resolveEvents } from "../workspace-data";

export const instant = false;

export default async function SettingsPage() {
  const { admin, events, today } = await getAdminWorkspace();
  if (!admin) redirect("/admin/login");
  const resolved = resolveEvents(events, today);

  return (
    <div className="space-y-5">
      <header>
        <p className="text-[13px] font-semibold uppercase tracking-[0.14em] text-[#2F4466]/65">Pengaturan</p>
        <h1 className="mt-1 text-[clamp(1.9rem,4vw,2.6rem)] leading-tight">Pengaturan ruang kerja</h1>
        <p className="mt-2 max-w-2xl text-[15px] leading-7 text-[#2F4466]/75">Ringkasan akun dan batas penyimpanan acara. Pengubahan pengaturan lanjutan belum tersedia dari halaman ini.</p>
      </header>

      <section aria-label="Akun" className="rounded-3xl border border-[#2F4466]/15 bg-white/70 p-5">
        <h2 className="font-serif text-2xl">Akun</h2>
        <div className="mt-4 flex items-center gap-3">
          <span aria-hidden="true" className="grid size-12 place-items-center rounded-full bg-[#A8C6E7]/60 font-serif text-xl">{(admin.email?.[0] ?? "A").toUpperCase()}</span>
          <div className="min-w-0">
            <p className="break-all text-[15px] font-semibold">{admin.email ?? "Admin"}</p>
            <p className="text-[13px] text-[#2F4466]/65">Masuk sebagai pengelola acara</p>
          </div>
        </div>
      </section>

      {resolved.isDemo ? (
        <div role="note" className="rounded-2xl border border-[#2F4466]/20 bg-[#FFF2B2]/70 px-4 py-3 text-[14px] leading-6 text-[#2F4466]">
          <span className="font-semibold">Data contoh.</span> Angka batas di bawah adalah placeholder dari acara contoh, bukan pengaturan akun Anda.
        </div>
      ) : (
        <div role="note" className="rounded-2xl border border-[#2F4466]/15 bg-[#FFF7D6] px-4 py-3 text-[14px] leading-6 text-[#2F4466]">
          Nilai di bawah dibaca langsung dari data acara Anda. Formulir ubah pengaturan belum diaktifkan.
        </div>
      )}

      <section aria-label="Batas per acara" className="space-y-4">
        {resolved.events.map((event) => (
          <article key={event.id} className="rounded-3xl border border-[#2F4466]/15 bg-white/70 p-5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="break-words font-serif text-xl">{event.name}</h2>
              {resolved.isDemo && <span className="rounded-full bg-[#A8C6E7]/50 px-2 py-0.5 text-[12px] font-semibold">Contoh</span>}
              <span className="rounded-full border border-[#2F4466]/20 bg-[#FFF7D6] px-2.5 py-0.5 text-[12px] font-semibold">{event.role === "owner" ? "Pemilik" : "Admin"}</span>
            </div>
            <p className="mt-1 text-[14px] text-[#2F4466]/75">{formatDateShort(event.date)} · {event.location}</p>
            <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[
                { label: "Batas foto", value: `${event.maxPhotos.toLocaleString("id-ID")} foto` },
                { label: "Batas tamu", value: `${event.maxGuests.toLocaleString("id-ID")} tamu` },
                { label: "Kuota foto per tamu", value: `${event.defaultGuestQuota} foto` },
                { label: "Upload aktif", value: `${event.uploadDays} hari setelah acara` },
                { label: "Galeri aktif", value: `${event.galleryDays} hari setelah acara` },
                { label: "Retensi setelah galeri", value: `${event.retentionDays} hari` },
                { label: "Sinkron Google Drive", value: event.driveSync ? "Aktif" : "Tidak aktif" },
                { label: "Foto tersimpan", value: `${event.photoCount.toLocaleString("id-ID")} foto` },
                { label: "Tamu bergabung", value: `${event.guestCount.toLocaleString("id-ID")} tamu` },
              ].map((item) => (
                <div key={item.label} className="rounded-2xl border border-[#2F4466]/10 bg-[#FFF7D6]/50 px-3.5 py-3">
                  <dt className="text-[12px] font-semibold uppercase tracking-wide text-[#2F4466]/60">{item.label}</dt>
                  <dd className="mt-1 text-[15px] font-semibold">{item.value}</dd>
                </div>
              ))}
            </dl>
          </article>
        ))}
      </section>
    </div>
  );
}
