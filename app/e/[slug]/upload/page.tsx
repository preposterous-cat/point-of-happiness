import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import Image from "next/image";
import { supabaseCount, supabaseRows } from "@/lib/supabase/server";
import { Timeline } from "./timeline";
import { GuestUploadDock } from "./upload";

export const instant = false;

type Event = { id: string; name: string; event_date: string; max_photos: number; default_guest_quota: number; upload_days_after: number; gallery_days_after: number };
type Photo = { id: string; guest_id: string; created_at: string; guests?: { name: string } | null };

export default async function GuestUploadPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) notFound();
  const token = (await cookies()).get(`guest_session_${slug}`)?.value;
  if (!token) return <ExpiredSession />;
  const hash = createHash("sha256").update(token).digest("hex");
  const session = await supabaseRows<{ event_id: string; guest_id: string }>(`guest_sessions?select=event_id,guest_id&token_hash=eq.${hash}&expires_at=gt.${encodeURIComponent(new Date().toISOString())}&limit=1`);
  if (!session[0]) return <ExpiredSession />;
  const event = await supabaseRows<Event>(`events?select=id,name,event_date,max_photos,default_guest_quota,upload_days_after,gallery_days_after&slug=eq.${encodeURIComponent(slug)}&id=eq.${session[0].event_id}&limit=1`);
  if (!event[0]) notFound();
  const uploadEndsAt = new Date(`${event[0].event_date}T00:00:00Z`); uploadEndsAt.setUTCDate(uploadEndsAt.getUTCDate() + event[0].upload_days_after);
  const galleryEndsAt = new Date(`${event[0].event_date}T00:00:00Z`); galleryEndsAt.setUTCDate(galleryEndsAt.getUTCDate() + event[0].gallery_days_after);
  const now = new Date();
  const uploadOpen = now.getTime() < uploadEndsAt.getTime() + 86_400_000;
  const galleryOpen = now.getTime() < galleryEndsAt.getTime() + 86_400_000;
  const photos = galleryOpen ? await supabaseRows<Photo>(`photos?select=id,guest_id,created_at,guests(name)&event_id=eq.${event[0].id}&status=eq.ready&order=created_at.desc,id.desc&limit=20`) : [];
  const totalPhotos = galleryOpen ? await supabaseCount(`photos?select=id&event_id=eq.${event[0].id}&status=eq.ready`) : 0;
  const guestPhotos = await supabaseCount(`photos?select=id&event_id=eq.${event[0].id}&guest_id=eq.${session[0].guest_id}&status=neq.deleted`);
  const guest = await supabaseRows<{ quota_override: number | null }>(`guests?select=quota_override&event_id=eq.${event[0].id}&id=eq.${session[0].guest_id}&limit=1`);
  const remaining = Math.max(0, (guest[0]?.quota_override ?? event[0].default_guest_quota) - guestPhotos);
  return <main className="guest-page guest-album-page relative min-h-screen px-4 pb-40 pt-5 sm:px-6">
    <div aria-hidden="true" className="guest-light -right-12 top-40 size-48"/><div aria-hidden="true" className="guest-light -left-16 top-[28rem] size-56"/>
    <header className="relative z-[1] mx-auto max-w-xl">
      <div className="flex items-center justify-between"><span className="flex items-center gap-3 text-base font-medium text-[var(--color-text)]"><Image src="/logo-point-of-happiness.svg" alt="" width={40} height={40} className="size-10" />Point of Happiness</span><span aria-hidden="true" className="guest-pill grid size-11 place-items-center border border-white/80 bg-[var(--guest-glass)] text-lg text-[var(--color-text)] backdrop-blur-xl">♡</span></div>
      <h1 className="mt-8 text-center leading-[1.1] tracking-tight text-[var(--color-text)]">{event[0].name}</h1>
      <p className="mt-3 text-center text-base text-[var(--color-text)]">Momen kecil yang jadi cerita besar.</p>
      <div className="guest-glass mt-7 flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm text-[var(--color-text)]"><span aria-hidden="true">✦</span>{new Date(`${event[0].event_date}T12:00:00`).toLocaleDateString("id-ID", { dateStyle: "long" })}<span className="text-[var(--color-text)]/50">·</span>{totalPhotos.toLocaleString("id-ID")} momen</div>
    </header>
    <section className="relative z-[1] mx-auto mt-9 max-w-xl">
      <div className="mb-4 flex items-end justify-between"><div><p className="text-sm font-medium text-[var(--color-text)]">Album bersama</p><h2 className="mt-1 text-3xl leading-none text-[var(--color-text)]">Cerita hari ini</h2></div><span className="rounded-full bg-[var(--color-background)]/65 px-3 py-1.5 text-xs text-[var(--color-text)]">{totalPhotos ? `${totalPhotos.toLocaleString("id-ID")} momen` : "Mulai dari sini"}</span></div>
      <div className="mb-5 flex gap-3 overflow-x-auto pb-2 [scrollbar-width:none]">
        {[ ["✦", "Akad", "var(--fern)"], ["♡", "Resepsi", "var(--rosy)"], ["⌂", "Keluarga", "var(--gold)"], ["◌", "Prewedding", "var(--powder)"] ].map(([icon, label, color], index) => <div key={label} className={`flex shrink-0 items-center gap-2 rounded-full px-2 py-2 ${index === 0 ? "guest-glass" : ""}`}><span aria-hidden="true" className="grid size-11 place-items-center rounded-full text-lg" style={{ backgroundColor: color, color: "var(--theme-primary-hover)" }}>{icon}</span>{index === 0 && <span className="pr-2 text-sm font-medium text-[var(--color-text)]">{label}</span>}</div>)}
      </div>
      <div id="guest-timeline" className="guest-glass rounded-[var(--guest-radius)] p-3"><Timeline key={photos.map((photo) => photo.id).join(",")} slug={slug} guestId={session[0].guest_id} initialPhotos={photos} initialHasMore={totalPhotos > 20} galleryOpen={galleryOpen} /></div>
    </section>
    <GuestUploadDock slug={slug} guestId={session[0].guest_id} open={true} uploadEnabled={uploadOpen} remaining={remaining} />
  </main>;
}
function ExpiredSession() {
  return <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-6 py-16"><h1 className="font-serif text-3xl">Sesi tamu berakhir</h1><p className="mt-3 text-sm leading-6 text-zinc-600">Silakan pindai kembali QR acara untuk memulai sesi baru.</p></main>;
}

