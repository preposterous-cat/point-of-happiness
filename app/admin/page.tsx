import { redirect } from "next/navigation";
import { AdminControls, LogoutButton } from "@/app/admin/controls";
import { CreateEvent } from "@/app/admin/create-event";
import { currentAdmin } from "@/lib/auth/admin";
import { supabaseRows } from "@/lib/supabase/server";

export const instant = false;

type Membership = { role: "owner" | "admin"; events: { id: string; slug: string; name: string; event_date: string } | null };

export default async function AdminPage() {
  const admin = await currentAdmin();
  if (!admin) redirect("/admin/login");
  const memberships = await supabaseRows<Membership>(`event_admins?select=role,events(id,slug,name,event_date)&user_id=eq.${admin.id}&order=created_at.desc`);
  const events = memberships.flatMap(({ role, events }) => events ? [{ ...events, role }] : []);

  return <main className="admin-theme min-h-screen">
    <header className="border-b border-[var(--theme-border)] bg-[var(--color-background)]">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
        <a href="/admin" className="flex items-center gap-3" aria-label="Point of Happiness Studio, beranda admin">
          <span className="grid size-10 place-items-center rounded-full border border-[var(--theme-border-strong)] bg-[var(--theme-primary-soft)] font-serif text-lg text-[var(--theme-primary)]">P</span>
          <span><span className="block font-serif text-lg leading-5 tracking-wide">POINT OF HAPPINESS</span><span className="mt-1 block text-[10px] font-medium uppercase tracking-[.2em] text-[var(--theme-subtle-foreground)]">Wedding studio</span></span>
        </a>
        <div className="flex items-center gap-3 sm:gap-5"><span className="hidden text-sm text-[var(--theme-muted-foreground)] sm:block">{admin.email ?? "Admin"}</span><LogoutButton /></div>
      </div>
    </header>

    <div className="relative mx-auto max-w-6xl overflow-hidden px-5 py-9 sm:px-8 sm:py-14">
      <div aria-hidden="true" className="pointer-events-none absolute -right-24 top-16 size-72 rounded-full border border-[var(--theme-border)] sm:right-0" />
      <div aria-hidden="true" className="pointer-events-none absolute right-12 top-28 size-40 rounded-full border border-[var(--theme-primary-soft)] sm:right-36" />
      <div className="relative mb-10 flex flex-wrap items-end justify-between gap-5 border-b border-[var(--color-soft)] pb-8">
        <div><p className="text-xs font-semibold uppercase tracking-[.22em] text-[var(--theme-primary)]">Ruang kerja</p><h1 className="mt-3 font-serif text-4xl tracking-tight sm:text-5xl">Acara Anda</h1><p className="mt-3 max-w-xl text-base leading-7 text-zinc-600">Kelola album hari istimewa dari satu tempat.</p></div>
        <p className="text-sm text-[var(--theme-subtle-foreground)]">{events.length} acara tersimpan</p>
      </div>

      <div className="relative"><CreateEvent /></div>

      <section aria-label="Daftar acara" className="relative mt-12">
        <div className="mb-4 flex items-center justify-between"><h2 className="font-serif text-2xl">Album acara</h2><span className="text-xs uppercase tracking-[.16em] text-[var(--theme-subtle-foreground)]">Terbaru lebih dulu</span></div>
        {events.length ? <div className="overflow-hidden rounded-2xl border border-[var(--theme-border)] bg-[var(--color-background)]">
          {events.map((event, index) => <article key={event.id} className={`grid gap-4 px-4 py-5 sm:grid-cols-[1fr_auto] sm:items-center sm:px-6 ${index ? "border-t border-[var(--theme-border)]" : ""}`}>
            <div className="flex min-w-0 items-start gap-4"><span aria-hidden="true" className="mt-1 grid size-10 shrink-0 place-items-center rounded-full bg-[var(--theme-primary-soft)] font-serif text-sm text-[var(--theme-foreground)]">{String(index + 1).padStart(2, "0")}</span><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="break-words font-serif text-xl">{event.name}</h3><span className="rounded-full border border-[var(--theme-border-strong)] bg-[var(--theme-primary-soft)] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[.12em] text-[var(--theme-foreground)]">{event.role}</span></div><p className="mt-1 text-sm text-zinc-600">{new Date(`${event.event_date}T12:00:00`).toLocaleDateString("id-ID", { dateStyle: "long" })}<span className="mx-2 text-zinc-400">·</span><span className="font-mono text-xs">/e/{event.slug}</span></p></div></div>
            <div className="sm:pl-5"><AdminControls eventId={event.id} slug={event.slug} canRotate={event.role === "owner"} /></div>
          </article>)}
        </div> : <div className="rounded-2xl border border-dashed border-[var(--theme-border-strong)] bg-[var(--theme-surface-muted)] px-6 py-12 text-center"><p className="font-serif text-xl">Belum ada album acara</p><p className="mt-2 text-sm text-zinc-600">Buat acara pertama untuk mulai menyiapkan album.</p></div>}
      </section>
      <footer className="mt-14 border-t border-[var(--color-soft)] pt-5 text-xs text-zinc-500">Point of Happiness <span className="px-2">·</span> Album foto bersama</footer>
    </div>
  </main>;
}
