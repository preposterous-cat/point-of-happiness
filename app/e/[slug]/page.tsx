import { createHash, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import Image from "next/image";
import { supabaseRest } from "@/lib/supabase/server";
import { GuestEntry } from "./guest-entry";

export const instant = false;

type Event = {
  id: string;
  name: string;
  event_date: string;
  qr_token_hash: string;
};

export default async function EventPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ k?: string | string[] }>;
}) {
  const [{ slug }, { k: token }] = await Promise.all([params, searchParams]);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) notFound();
  if (typeof token !== "string" || token.length === 0 || token.length > 256) notFound();

  const event = await supabaseRest<Event>(
    `events?select=id,name,event_date,qr_token_hash&slug=eq.${encodeURIComponent(slug)}&limit=1`,
  );
  if (!event) notFound();

  const actual = Buffer.from(createHash("sha256").update(token).digest("hex"));
  const expected = Buffer.from(event.qr_token_hash);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) notFound();

  const guestToken = (await cookies()).get(`guest_session_${slug}`)?.value;
  const guestSession = guestToken ? await supabaseRest<{ event_id: string }>(`guest_sessions?select=event_id&token_hash=eq.${createHash("sha256").update(guestToken).digest("hex")}&expires_at=gt.${encodeURIComponent(new Date().toISOString())}&limit=1`) : null;

  return (
    <main className="guest-page guest-entry-page relative flex min-h-[100svh] items-center justify-center overflow-hidden px-5 py-10">
      <div aria-hidden="true" className="guest-dome"/><div aria-hidden="true" className="guest-light -right-16 top-24 size-56"/><div aria-hidden="true" className="guest-light -left-16 bottom-10 size-52"/>
      <section className="guest-glass relative w-full max-w-md rounded-[var(--guest-radius)] p-6 sm:p-9">
        <div className="mb-8 flex items-center justify-between"><span className="flex items-center gap-3 text-base font-medium text-[var(--color-text)]"><Image src="/logo-point-of-happiness.svg" alt="" width={40} height={40} className="size-10" />Point of Happiness</span><span aria-hidden="true" className="grid size-11 place-items-center rounded-full border border-white/80 bg-[var(--color-background)]/70 text-lg text-[var(--color-text)]">♡</span></div>
        <p className="text-center text-sm font-medium text-[var(--color-text)]">Anda diundang ke</p>
        <h1 className="mt-3 break-words text-center leading-[1.1] tracking-tight text-[var(--color-text)]">{event.name}</h1>
        <div className="guest-glass guest-pill mx-auto mt-6 flex min-h-11 w-fit items-center gap-2 px-4 text-sm text-[var(--color-text)]"><span aria-hidden="true">◷</span><time dateTime={event.event_date}>{new Date(`${event.event_date}T12:00:00`).toLocaleDateString("id-ID", { dateStyle: "long" })}</time></div>
        <div className="my-7 h-px bg-[var(--color-secondary)]/50" />
        <GuestEntry slug={slug} token={token} hasSession={guestSession?.event_id === event.id} />
        <p className="mt-6 text-center text-base leading-relaxed text-[var(--color-text)]">Bagikan momen indahmu. Foto hanya terlihat di album acara ini.</p>
      </section>
    </main>
  );
}
