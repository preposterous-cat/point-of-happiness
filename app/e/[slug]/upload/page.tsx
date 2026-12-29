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
  return <main className="guest-page guest-album-page relative min-h-screen overflow-hidden bg-white px-4 pb-40 pt-5 sm:px-6">
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[34rem] bg-cover bg-center sm:h-[38rem]" style={{ backgroundImage: "url('https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1400&q=82')" }} />
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[34rem] bg-gradient-to-b from-[#111111]/85 via-[#292929]/48 to-white sm:h-[38rem]" />
    <div aria-hidden="true" className="guest-light -right-12 top-40 size-48"/><div aria-hidden="true" className="guest-light -left-16 top-[28rem] size-56"/>
    <header className="relative z-[1] mx-auto max-w-xl px-5 py-5 text-white">
      <div><div className="flex items-center justify-between"><span className="flex items-center gap-3 text-base font-medium text-white"><Image src="/logo-point-of-happiness.svg" alt="" width={40} height={40} className="size-10" />Point of Happiness</span><span aria-hidden="true" className="guest-pill grid size-11 place-items-center border border-white/50 bg-white/15 text-lg text-white backdrop-blur-xl">♡</span></div>
      <h1 className="mt-8 text-center leading-[1.1] tracking-tight text-white">{event[0].name}</h1>
      <p className="mt-3 text-center text-base text-white/85">Momen kecil yang jadi cerita besar.</p>
      <div className="mt-7 flex items-center justify-center gap-2 rounded-full border border-white/30 bg-[#111111]/15 px-4 py-2.5 text-sm text-white backdrop-blur-sm"><span aria-hidden="true">✦</span>{new Date(`${event[0].event_date}T12:00:00`).toLocaleDateString("id-ID", { dateStyle: "long" })}<span className="text-white/50">·</span>{totalPhotos.toLocaleString("id-ID")} momen</div></div>
    </header>
    <section className="relative z-[1] mx-auto mt-9 max-w-xl">
      <div className="mb-4 flex items-end justify-between"><div><p className="text-sm font-medium text-[var(--color-text)]">Album bersama</p><h2 className="mt-1 text-3xl leading-none text-[var(--color-text)]">Cerita hari ini</h2></div><span className="rounded-full bg-[var(--color-background)]/65 px-3 py-1.5 text-xs text-[var(--color-text)]">{totalPhotos ? `${totalPhotos.toLocaleString("id-ID")} momen` : "Mulai dari sini"}</span></div>
      <div id="guest-timeline" className="rounded-[var(--guest-radius)] bg-white p-3"><Timeline key={photos.map((photo) => photo.id).join(",")} slug={slug} guestId={session[0].guest_id} initialPhotos={photos} initialHasMore={totalPhotos > 20} galleryOpen={galleryOpen} /></div>
    </section>
    <GuestUploadDock slug={slug} guestId={session[0].guest_id} open={true} uploadEnabled={uploadOpen} remaining={remaining} />
  </main>;
}
function ExpiredSession() {
  return <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-6 py-16"><h1 className="font-serif text-3xl">Sesi tamu berakhir</h1><p className="mt-3 text-sm leading-6 text-zinc-600">Silakan pindai kembali QR acara untuk memulai sesi baru.</p></main>;
}

