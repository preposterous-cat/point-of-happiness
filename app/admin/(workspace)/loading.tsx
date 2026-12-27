export default function AdminLoading() {
  return (
    <div role="status" aria-live="polite" className="admin-theme min-h-screen bg-[var(--color-background)] px-4 py-6 sm:px-8">
      <span className="sr-only">Memuat ruang kerja...</span>
      <div className="mx-auto max-w-5xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="h-3.5 w-24 animate-pulse rounded-full bg-[#2F4466]/10" />
            <div className="h-9 w-56 animate-pulse rounded-xl bg-[#2F4466]/10" />
          </div>
          <div className="flex gap-2">
            <div className="h-11 w-24 animate-pulse rounded-full bg-[#2F4466]/10" />
            <div className="h-11 w-44 animate-pulse rounded-full bg-[#2F4466]/10" />
          </div>
        </div>
        <div className="grid grid-cols-7 gap-2">
          {Array.from({ length: 7 }, (_, index) => (
            <div key={index} className="h-16 animate-pulse rounded-2xl bg-[#2F4466]/10" />
          ))}
        </div>
        <div className="h-[520px] animate-pulse rounded-3xl border border-[#2F4466]/10 bg-[#2F4466]/5" />
      </div>
    </div>
  );
}
