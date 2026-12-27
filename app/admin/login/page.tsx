"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import Image from "next/image";

function EyeIcon({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-5">
      {open ? (
        <>
          <path d="M3 3l18 18" />
          <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
          <path d="M9.9 5.1A10.4 10.4 0 0 1 12 4.9c5 0 8.4 3.6 9.6 7.1a12 12 0 0 1-3 4.3" />
          <path d="M6.3 6.4A12.7 12.7 0 0 0 2.4 12c1.2 3.5 4.6 7.1 9.6 7.1 1.5 0 2.9-.3 4.1-.8" />
        </>
      ) : (
        <>
          <path d="M2.4 12C3.6 8.5 7 4.9 12 4.9S20.4 8.5 21.6 12c-1.2 3.5-4.6 7.1-9.6 7.1S3.6 15.5 2.4 12Z" />
          <circle cx="12" cy="12" r="2.6" />
        </>
      )}
    </svg>
  );
}

export default function AdminLoginPage() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: form.get("email"), password: form.get("password") }),
      });
      const result = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setError(result?.error ?? "Login gagal.");
        return;
      }
      // Full navigation clears the client router cache, which can hold a stale redirect to /admin/login from an expired session.
      window.location.replace("/admin");
    } catch {
      setError("Koneksi bermasalah. Silakan coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[var(--color-background)] px-5 py-6 text-[var(--color-text)] sm:px-8 sm:py-8">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-28 -top-32 size-[26rem] rounded-full bg-[var(--color-secondary)]/55 blur-3xl" />
        <div className="absolute -bottom-40 -right-24 size-[28rem] rounded-full bg-[var(--color-accent)]/55 blur-3xl" />
        <div className="absolute left-[5%] top-[22%] size-44 rounded-full border border-[var(--theme-border)]/25" />
        <div className="absolute left-[9%] top-[33%] size-16 rounded-full border border-[var(--theme-border)]/20" />
        <div className="absolute right-[7%] top-[11%] size-24 rotate-12 rounded-[26px] border border-[var(--color-background)]/70 bg-[var(--color-background)]/30" />
        <div className="absolute left-[38%] top-[6%] size-3 rounded-full bg-[var(--color-accent)]" />
        <div className="absolute right-[35%] top-[9%] size-2.5 rounded-full bg-[var(--color-secondary)]" />
        <div
          className="absolute bottom-8 left-8 hidden size-36 opacity-30 sm:block"
          style={{
            backgroundImage: "radial-gradient(circle, var(--theme-border) 1.4px, transparent 1.4px)",
            backgroundSize: "18px 18px",
          }}
        />
      </div>

      <div className="relative mx-auto flex min-h-[calc(100vh-3rem)] w-full max-w-6xl flex-col sm:min-h-[calc(100vh-4rem)]">
        <header className="flex items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex min-h-11 shrink-0 items-center gap-2.5 whitespace-nowrap rounded-full font-serif text-base leading-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-focus)] sm:gap-3 sm:text-xl"
            aria-label="Point of Happiness, beranda"
          >
            <Image src="/logo-point-of-happiness.svg" alt="" width={40} height={40} className="size-9 shrink-0 sm:size-10" />
            <span>Point of Happiness</span>
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full border border-[var(--theme-border)]/35 bg-[var(--color-background)]/75 px-4 text-sm font-medium backdrop-blur transition hover:bg-[var(--color-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-focus)]"
          >
            <span className="sm:hidden">Beranda</span>
            <span className="hidden sm:inline">Kembali ke beranda</span>
          </Link>
        </header>

        <div className="mt-6 grid flex-1 items-center gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-10">
          <section
            aria-label="Untuk hari yang dikenang"
            className="relative order-2 overflow-hidden rounded-[24px] border border-[var(--color-background)]/70 bg-[var(--color-secondary)] shadow-[0_20px_60px_var(--theme-shadow)] lg:order-1"
          >
            <div className="relative aspect-[4/5] w-full">
              <Image
                src="/ilustrasi-login-v4.png"
                alt="Ilustrasi sepasang pengantin di bawah lengkungan bunga yang difoto tamu dengan ponsel"
                fill
                priority
                sizes="(min-width: 1024px) 55vw, 100vw"
                className="object-cover"
              />
              <div aria-hidden="true" className="absolute inset-x-0 top-0 hidden h-48 bg-gradient-to-b from-[var(--color-background)]/35 to-transparent lg:block" />
            </div>
            <div className="relative m-3 rounded-[20px] border border-[var(--color-background)]/70 bg-[var(--color-background)]/95 p-5 shadow-[0_12px_34px_var(--theme-shadow)] backdrop-blur-md sm:m-4 sm:p-6 lg:absolute lg:inset-x-6 lg:top-6 lg:m-0 lg:bg-[var(--color-background)]/92">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--color-text)]/80">Untuk hari yang dikenang</p>
              <p className="mt-2 font-serif text-[clamp(1.55rem,2.8vw,2.35rem)] leading-[1.06] tracking-[-0.02em]">
                Setiap momen punya <span className="italic">tempatnya.</span>
              </p>
              <p className="mt-3 max-w-md text-sm leading-6 text-[var(--color-text)]/85">
                Dari tawa di meja belakang sampai pelukan yang tak terduga, setiap sudut hari bahagiamu layak dikenang.
              </p>
            </div>
          </section>

          <section className="order-1 rounded-[24px] border border-[var(--theme-border)]/25 bg-[var(--color-background)]/90 p-6 shadow-[0_20px_60px_var(--theme-shadow)] backdrop-blur-sm sm:p-9 lg:order-2">
            <p className="text-sm font-semibold text-[var(--theme-focus)]">Studio admin</p>
            <h1 className="mt-3 font-serif text-[clamp(2rem,4vw,2.75rem)] leading-[1.05] tracking-[-0.02em]">Selamat datang kembali</h1>
            <p className="mt-3 text-base leading-7 text-[var(--color-text)]/80">Masuk untuk menyiapkan album dan melihat momen yang sudah terkumpul.</p>

            <form method="post" action="/api/admin/session" onSubmit={submit} className="mt-8 space-y-5">
              <div>
                <label htmlFor="email" className="block text-sm font-semibold">
                  Alamat email
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  required
                  className="mt-2 min-h-12 w-full rounded-[16px] border border-[var(--theme-border)]/45 bg-[var(--color-background)] px-4 text-base font-normal outline-none transition placeholder:text-[var(--color-text)]/80 focus:border-[var(--theme-focus)] focus:ring-2 focus:ring-[var(--theme-focus)]/25"
                  placeholder="nama@email.com"
                />
              </div>

              <div>
                <label htmlFor="password" className="block text-sm font-semibold">
                  Kata sandi
                </label>
                <div className="relative mt-2">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    placeholder="Masukkan kata sandi"
                    className="min-h-12 w-full rounded-[16px] border border-[var(--theme-border)]/45 bg-[var(--color-background)] px-4 pr-14 text-base font-normal outline-none transition placeholder:text-[var(--color-text)]/80 focus:border-[var(--theme-focus)] focus:ring-2 focus:ring-[var(--theme-focus)]/25"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label="Tampilkan kata sandi"
                    aria-pressed={showPassword}
                    className="absolute right-1.5 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full text-[var(--color-text)]/80 transition hover:bg-[var(--color-soft)] hover:text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-focus)]"
                  >
                    <EyeIcon open={showPassword} />
                  </button>
                </div>
              </div>

              {error && (
                <p role="alert" className="rounded-[16px] border border-red-200 bg-red-50 px-4 py-3 text-base text-red-800">
                  {error}
                </p>
              )}

              <button
                disabled={busy}
                className="min-h-12 w-full rounded-full bg-[var(--theme-primary)] px-4 text-base font-semibold text-[var(--color-background)] transition hover:bg-[var(--theme-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-focus)] active:scale-[0.97] disabled:opacity-60"
              >
                {busy ? "Memeriksa akun..." : "Masuk ke studio"}
              </button>
            </form>

            <p className="mt-6 text-center text-sm leading-6 text-[var(--color-text)]/80">Belum memiliki akses? Hubungi pemilik acara.</p>
          </section>
        </div>
      </div>
    </main>
  );
}
