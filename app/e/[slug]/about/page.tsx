import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { supabaseCount, supabaseRows } from "@/lib/supabase/server";
import { GuestUploadDock } from "../upload/upload";

export const instant = false;

export default async function GuestAboutPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) notFound();
  const token = (await cookies()).get(`guest_session_${slug}`)?.value;
  if (!token) return <ExpiredSession />;
  const hash = createHash("sha256").update(token).digest("hex");
  const session = await supabaseRows<{ event_id: string; guest_id: string }>(`guest_sessions?select=event_id,guest_id&token_hash=eq.${hash}&expires_at=gt.${encodeURIComponent(new Date().toISOString())}&limit=1`);
  if (!session[0]) return <ExpiredSession />;
  const event = await supabaseRows<{ name: string; event_date: string; default_guest_quota: number; upload_days_after: number }>(`events?select=name,event_date,default_guest_quota,upload_days_after&slug=eq.${encodeURIComponent(slug)}&id=eq.${session[0].event_id}&limit=1`);
  if (!event[0]) notFound();
  const uploadEndsAt = new Date(`${event[0].event_date}T00:00:00Z`);
  uploadEndsAt.setUTCDate(uploadEndsAt.getUTCDate() + event[0].upload_days_after + 1);
  const uploadOpen = new Date().getTime() < uploadEndsAt.getTime();
  const used = await supabaseCount(`photos?select=id&event_id=eq.${session[0].event_id}&guest_id=eq.${session[0].guest_id}&status=neq.deleted`);
  const guest = await supabaseRows<{ quota_override: number | null }>(`guests?select=quota_override&event_id=eq.${session[0].event_id}&id=eq.${session[0].guest_id}&limit=1`);

  return <main className="guest-page relative min-h-screen px-5 pb-32 pt-8">
    <div aria-hidden="true" className="guest-dome"/><div aria-hidden="true" className="guest-light -right-12 top-40 size-48"/><div aria-hidden="true" className="guest-light -left-16 top-[28rem] size-56"/>
    <article className="relative mx-auto max-w-xl">
      <a href={`/e/${slug}/upload`} className="guest-pill inline-flex min-h-11 items-center bg-[var(--guest-glass)] px-4 text-sm font-medium text-[var(--color-text)]">← Kembali ke album</a>
      <header className="mt-10 text-center"><p className="text-base font-medium text-[var(--color-text)]">Point of Happiness</p><h1 className="mt-4 leading-[1.1] text-[var(--color-text)]">Cerita indah, dirayakan bersama.</h1><p className="mt-4 text-base leading-relaxed text-[var(--color-text)]">Kami mengabadikan momen yang paling berarti—dengan hangat, tulus, dan penuh perhatian.</p></header>
      <section className="guest-glass mt-8 rounded-[var(--guest-radius)] p-6"><p className="text-base font-medium text-[var(--color-text)]">Tentang kami</p><h2 className="mt-2 text-2xl text-[var(--color-text)]">Setiap momen punya cerita.</h2><p className="mt-3 text-base leading-relaxed text-[var(--color-text)]">Point of Happiness membantu pasangan menyimpan dan berbagi kenangan hari istimewa dalam satu album bersama.</p></section>
      <section className="mt-5 grid gap-3 sm:grid-cols-3">{[["01", "Fotografi hangat", "Momen candid dan penuh rasa."], ["02", "Album bersama", "Kenangan mudah dinikmati bersama."], ["03", "Cerita personal", "Setiap perayaan punya gayanya sendiri."]].map(([number, title, description]) => <div key={number} className="guest-glass rounded-[var(--guest-radius)] p-4"><p className="text-sm font-medium text-[var(--color-primary)]">{number}</p><h2 className="mt-2 text-xl text-[var(--color-text)]">{title}</h2><p className="mt-2 text-base leading-relaxed text-[var(--color-text)]">{description}</p></div>)}</section>
      <section className="guest-glass mt-5 rounded-[var(--guest-radius)] p-6 text-center"><p className="text-base text-[var(--color-text)]">Sedang merayakan bersama kami?</p><h2 className="mt-2 text-2xl text-[var(--color-text)]">{event[0].name}</h2><a href={`/e/${slug}/upload`} className="guest-pill mt-5 inline-flex min-h-12 items-center justify-center bg-[var(--color-primary)] px-6 text-base font-medium text-[var(--color-background)]">Lihat album acara</a></section>
    </article>
    <GuestUploadDock slug={slug} guestId={session[0].guest_id} open={true} uploadEnabled={uploadOpen} activePage="info" remaining={Math.max(0, (guest[0]?.quota_override ?? event[0].default_guest_quota) - used)} />
  </main>;
}

function ExpiredSession() {
  return <main className="guest-page flex min-h-screen items-center justify-center px-6 text-center"><p className="text-base text-[var(--color-text)]">Sesi tamu berakhir. Silakan buka kembali tautan QR acara.</p></main>;
}
