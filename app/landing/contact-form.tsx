"use client";

import { useState, type FormEvent } from "react";

export function ContactForm() {
  const [sent, setSent] = useState(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSent(true);
  }

  return (
    <form onSubmit={submit} className="space-y-4" aria-describedby="form-note">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium">
          Nama
          <input
            name="name"
            required
            autoComplete="name"
            placeholder="Nama lengkap"
            className="mt-2 min-h-12 w-full rounded-2xl border border-[var(--theme-border)] bg-[var(--color-background)] px-4 text-base font-normal outline-none placeholder:text-[var(--color-text)]/80 focus-visible:border-[var(--theme-focus)] focus-visible:ring-2 focus-visible:ring-[var(--theme-focus)]/30"
          />
        </label>
        <label className="block text-sm font-medium">
          Email
          <input
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="nama@email.com"
            className="mt-2 min-h-12 w-full rounded-2xl border border-[var(--theme-border)] bg-[var(--color-background)] px-4 text-base font-normal outline-none placeholder:text-[var(--color-text)]/80 focus-visible:border-[var(--theme-focus)] focus-visible:ring-2 focus-visible:ring-[var(--theme-focus)]/30"
          />
        </label>
      </div>
      <label className="block text-sm font-medium">
        Cerita atau pertanyaan
        <textarea
          name="message"
          required
          rows={4}
          placeholder="Ceritakan rencana acaramu..."
          className="mt-2 min-h-28 w-full rounded-2xl border border-[var(--theme-border)] bg-[var(--color-background)] px-4 py-3 text-base font-normal outline-none placeholder:text-[var(--color-text)]/80 focus-visible:border-[var(--theme-focus)] focus-visible:ring-2 focus-visible:ring-[var(--theme-focus)]/30"
        />
      </label>
      <button
        type="submit"
        className="group inline-flex min-h-12 w-full items-center justify-center rounded-full bg-[var(--color-primary)] px-6 text-base font-semibold text-[var(--color-background)] transition-transform duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-focus)] active:scale-[0.97] sm:w-auto"
      >
        <span className="grid overflow-hidden">
          <span className="col-start-1 row-start-1 block transition-transform duration-300 ease-out group-hover:-translate-x-[120%] group-focus-visible:-translate-x-[120%]">
            Kirim pesan
          </span>
          <span
            aria-hidden="true"
            className="col-start-1 row-start-1 block translate-x-[120%] transition-transform duration-300 ease-out group-hover:translate-x-0 group-focus-visible:translate-x-0"
          >
            Kirim pesan
          </span>
        </span>
      </button>
      <p id="form-note" role="status" className="text-sm leading-6 text-[var(--color-text)]/80">
        {sent
          ? "Terima kasih. Form ini masih contoh dan belum mengirim pesan ke mana pun."
          : "Placeholder: form ini belum terhubung ke email atau layanan pengiriman."}
      </p>
    </form>
  );
}
