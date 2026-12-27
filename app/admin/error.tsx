"use client";

import Link from "next/link";

export default function WorkspaceError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert" className="mx-auto max-w-xl rounded-3xl border border-[#2F4466]/20 bg-white/70 px-6 py-12 text-center">
      <span aria-hidden="true" className="mx-auto grid size-12 place-items-center rounded-full bg-[#FFE08A] font-serif text-xl text-[#2F4466]">!</span>
      <h1 className="mt-4 text-3xl">Ruang kerja gagal dimuat</h1>
      <p className="mt-3 text-base leading-7 text-[#2F4466]/80">
        Data acara tidak dapat diambil saat ini. Periksa koneksi Anda lalu coba lagi.
        {error.digest && <span className="mt-2 block text-[13px] text-[#2F4466]/60">Kode: {error.digest}</span>}
      </p>
      <div className="mt-6 flex flex-col-reverse justify-center gap-3 sm:flex-row">
        <Link href="/admin/login" className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#2F4466]/25 px-5 text-[15px] font-semibold text-[#2F4466] transition hover:bg-[#FFF7D6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F4466]">
          Kembali ke login
        </Link>
        <button type="button" onClick={reset} className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#2F4466] px-5 text-[15px] font-semibold text-[#FFFDF5] transition hover:bg-[#253752] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F4466]">
          Coba lagi
        </button>
      </div>
    </div>
  );
}
