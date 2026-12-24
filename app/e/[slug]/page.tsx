import { createHash, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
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
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-4 px-6 py-16">
      <p className="text-sm font-medium uppercase tracking-[0.2em] text-zinc-500">Point of Happiness</p>
      <h1 className="break-words text-4xl font-semibold tracking-tight">{event.name}</h1>
      <p className="text-zinc-600">{new Date(`${event.event_date}T12:00:00`).toLocaleDateString("id-ID", { dateStyle: "long" })}</p>
      <p className="mt-4 text-zinc-700">Masukkan nama untuk bergabung ke album dan mengunggah foto.</p>
      <GuestEntry slug={slug} token={token} hasSession={guestSession?.event_id === event.id} />
    </main>
  );
}
