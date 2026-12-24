import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { supabaseRows } from "@/lib/supabase/server";
import { Timeline } from "./timeline";
import { GuestUploadDock } from "./upload";

export const instant = false;

type Event = { id: string; name: string; event_date: string; max_photos: number; upload_days_after: number; gallery_days_after: number };
type Photo = { id: string; created_at: string };

export default async function GuestUploadPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) notFound();
  const token = (await cookies()).get(`guest_session_${slug}`)?.value;
  if (!token) return <ExpiredSession />;
  const hash = createHash("sha256").update(token).digest("hex");
  const session = await supabaseRows<{ event_id: string; guest_id: string }>(`guest_sessions?select=event_id,guest_id&token_hash=eq.${hash}&expires_at=gt.${encodeURIComponent(new Date().toISOString())}&limit=1`);
  if (!session[0]) return <ExpiredSession />;
  const event = await supabaseRows<Event>(`events?select=id,name,event_date,max_photos,upload_days_after,gallery_days_after&slug=eq.${encodeURIComponent(slug)}&id=eq.${session[0].event_id}&limit=1`);
  if (!event[0]) notFound();
  const uploadEndsAt = new Date(`${event[0].event_date}T00:00:00Z`); uploadEndsAt.setUTCDate(uploadEndsAt.getUTCDate() + event[0].upload_days_after);
  const galleryEndsAt = new Date(`${event[0].event_date}T00:00:00Z`); galleryEndsAt.setUTCDate(galleryEndsAt.getUTCDate() + event[0].gallery_days_after);
  const now = new Date();
  const uploadOpen = now.getTime() < uploadEndsAt.getTime() + 86_400_000;
  const galleryOpen = now.getTime() < galleryEndsAt.getTime() + 86_400_000;
  const photos = galleryOpen ? await supabaseRows<Photo>(`photos?select=id,created_at&event_id=eq.${event[0].id}&status=eq.ready&order=created_at.desc,id.desc&limit=20`) : [];
  return <main className="min-h-screen bg-[#f7f8f5] pb-28"><header className="relative overflow-hidden border-b border-[#dce6df] bg-white px-5 pb-8 pt-7"><div aria-hidden="true" className="pointer-events-none absolute -right-14 -top-20 size-64 rounded-full border border-[#e1e9e2]"/><div aria-hidden="true" className="pointer-events-none absolute right-12 top-10 size-24 rounded-full border border-[#edf3ee]"/><div className="relative mx-auto max-w-xl"><p className="text-[11px] font-semibold uppercase tracking-[.22em] text-[#42634d]">Point of Happiness · Kenangan bersama</p><h1 className="mt-4 break-words font-serif text-3xl leading-tight text-zinc-950">{event[0].name}</h1><p className="mt-2 text-sm text-zinc-600">Momen kecil yang jadi cerita besar.</p><div className="mt-5 flex items-center gap-2"><span className="grid size-8 place-items-center rounded-full bg-[#edf3ee] text-sm text-[#315b43]">✦</span><span className="text-xs text-zinc-600">{event[0].max_photos} foto tersedia untuk dibagikan per acara</span></div></div></header><section className="mx-auto max-w-xl px-3 py-6 sm:px-5"><div className="mb-4 flex items-end justify-between px-2"><div><p className="text-[10px] font-semibold uppercase tracking-[.2em] text-[#42634d]">Dari para tamu</p><h2 className="mt-1 font-serif text-2xl text-zinc-950">Cerita hari ini</h2></div><span className="text-xs text-zinc-500">{photos.length ? `${photos.length}${photos.length === 20 ? "+" : ""} momen` : "Mulai dari sini"}</span></div><Timeline key={photos.map((photo) => photo.id).join(",")} slug={slug} initialPhotos={photos} initialHasMore={photos.length === 20} galleryOpen={galleryOpen} /></section><GuestUploadDock slug={slug} open={uploadOpen} /></main>;
}

function ExpiredSession() {
  return <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-6 py-16"><h1 className="font-serif text-3xl">Sesi tamu berakhir</h1><p className="mt-3 text-sm leading-6 text-zinc-600">Silakan pindai kembali QR acara untuk memulai sesi baru.</p></main>;
}
