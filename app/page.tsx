import Image from "next/image";
import Link from "next/link";
import { ContactForm } from "./landing/contact-form";
import { albumPhotos, eventTypes, heroPhotos, photoUrl, type Photo } from "./landing/data";
import { LandingMotion } from "./landing/landing-motion";

const container = "mx-auto w-full max-w-6xl px-5 sm:px-8";
const navLinks = [
  { href: "#untuk-acara", label: "Untuk acara" },
  { href: "#cara-kerja", label: "Cara kerja" },
  { href: "#linimasa", label: "Linimasa" },
  { href: "#contoh-album", label: "Contoh album" },
  { href: "#kontak", label: "Kontak" },
];

const howItWorks = [
  { title: "Buat acara", text: "Isi nama acara dan tanggalnya. Pengantin atau admin menyiapkan album dari ruang kerja." },
  { title: "Bagikan QR", text: "Setiap acara punya tautan dan kode QR. Tempel di meja tamu atau bagikan lewat undangan." },
  { title: "Tamu memotret", text: "Tamu memindai QR, menulis nama, lalu mengunggah foto dari ponsel mereka." },
  { title: "Pengantin menerima album", text: "Semua foto terkumpul di satu galeri yang bisa dinikmati dan diunduh pengantin." },
];

const timeline = [
  { label: "Sebelum acara", title: "Siapkan album dan QR", body: "Buat acara, atur detailnya, lalu unduh kode QR untuk dicetak atau dibagikan lewat undangan digital." },
  { label: "Hari H", title: "Tamu mengabadikan momennya", body: "Dari meja tamu sampai lantai dansa, setiap orang bisa mengunggah foto dari sudut pandang mereka sendiri." },
  { label: "Sesudah acara", title: "Album siap dinikmati", body: "Foto-foto dari tamu sudah terkumpul. Pengantin tinggal membuka galeri dan mengunduh kenangan untuk disimpan." },
];

const benefits = [
  { mark: "✦", title: "Momen yang biasanya terlewat", text: "Foto dari tamu melengkapi dokumentasi utama: tawa di meja belakang, pelukan keluarga, dan hal kecil yang terjadi di sela acara." },
  { mark: "♡", title: "Semua terkumpul di satu tempat", text: "Tidak perlu lagi mencari foto yang tersebar di banyak grup chat. Semua masuk ke album acara yang sama." },
  { mark: "↗", title: "Bisa dinikmati setelah acara", text: "Pengantin bisa membuka galeri kapan saja selama masa aktif album, lalu mengunduh foto untuk disimpan." },
];

const stickyTops = [
  "md:top-[7.5rem] lg:top-[5.5rem]",
  "md:top-[8.5rem] lg:top-[6.5rem]",
  "md:top-[9.5rem] lg:top-[7.5rem]",
  "md:top-[10.5rem] lg:top-[8.5rem]",
];

function ArrowIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d="M7 17 17 7M8 7h9v9" />
    </svg>
  );
}

function Cta({
  href,
  children,
  variant = "primary",
  className = "",
}: {
  href: string;
  children: string;
  variant?: "primary" | "accent" | "outline" | "outlineLight";
  className?: string;
}) {
  const styles = {
    primary: "bg-[var(--color-primary)] text-[var(--color-background)] hover:bg-[var(--theme-primary-hover)]",
    accent: "bg-[var(--color-accent)] text-[var(--color-primary)] hover:bg-[var(--color-soft)]",
    outline: "border border-[var(--color-primary)] text-[var(--color-primary)] hover:bg-[var(--color-soft)]",
    outlineLight: "border border-[var(--color-background)]/50 text-[var(--color-background)] hover:bg-[var(--color-background)]/10",
  };
  const focus =
    variant === "accent" || variant === "outlineLight"
      ? "focus-visible:outline-[var(--color-background)]"
      : "focus-visible:outline-[var(--theme-focus)]";
  return (
    <a
      href={href}
      className={`group inline-flex min-h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full px-6 text-base font-semibold transition-transform duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.97] ${focus} ${styles[variant]} ${className}`}
    >
      <span className="grid overflow-hidden">
        <span className="col-start-1 row-start-1 block transition-transform duration-300 ease-out group-hover:-translate-x-[120%] group-focus-visible:-translate-x-[120%]">
          {children}
        </span>
        <span
          aria-hidden="true"
          className="col-start-1 row-start-1 block translate-x-[120%] transition-transform duration-300 ease-out group-hover:translate-x-0 group-focus-visible:translate-x-0"
        >
          {children}
        </span>
      </span>
      <ArrowIcon className="size-4 shrink-0 transition-transform duration-300 group-hover:translate-x-1" />
    </a>
  );
}

function HeroHighlight({ photos, label, side }: { photos: Photo[]; label: string; side: "left" | "right" }) {
  const columns = [photos.slice(0, 4), photos.slice(4, 8)];
  return (
    <div
      data-hero-card={side}
      className="relative h-[320px] overflow-hidden rounded-[24px] border border-[var(--theme-border)]/50 bg-[var(--color-background)] p-2 shadow-[0_14px_40px_var(--theme-shadow)] sm:h-[420px] sm:p-2.5 lg:h-[500px]"
    >
      <div className="grid h-full grid-cols-2 gap-2">
        {columns.map((column, columnIndex) => (
          <div key={columnIndex} className="grid min-h-0 grid-rows-4 gap-2">
            {column.map((photo, index) => (
              <div key={`${columnIndex}-${index}-${photo.id}`} className="relative min-h-0 overflow-hidden rounded-[14px] bg-[var(--color-soft)]">
                <Image
                  src={photoUrl(photo, 400)}
                  alt={photo.alt}
                  fill
                  unoptimized
                  loading="lazy"
                  sizes="(min-width: 1024px) 12vw, 22vw"
                  className="object-cover"
                />
              </div>
            ))}
          </div>
        ))}
      </div>
      <span className="absolute inset-x-3 bottom-3 rounded-full bg-[var(--color-background)] px-3 py-2 text-center text-[0.75rem] font-semibold text-[var(--color-text)] sm:text-[0.85rem]">
        {label}
      </span>
    </div>
  );
}

export default function Home() {
  return (
    <div className="min-h-screen bg-[var(--color-background)] text-[var(--color-text)]">
      <LandingMotion />

      <header className="sticky top-0 z-50 border-b border-[var(--theme-border)]/25 bg-[var(--color-background)]">
        <div className={`${container} flex min-h-16 items-center justify-between gap-4 py-2`}>
          <Link href="/" className="inline-flex min-h-11 items-center gap-2.5 font-serif text-lg leading-none sm:text-xl" aria-label="Point of Happiness, beranda">
            <Image src="/logo-point-of-happiness.svg" alt="" width={40} height={40} className="size-10 shrink-0" />
            <span className="hidden sm:inline">Point of Happiness</span>
          </Link>

          <nav aria-label="Navigasi utama" className="hidden items-center gap-1 lg:flex">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="inline-flex min-h-11 items-center rounded-full px-3.5 text-sm font-medium text-[var(--color-text)] hover:bg-[var(--color-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-focus)]"
              >
                {link.label}
              </a>
            ))}
          </nav>

        <div className="flex items-center gap-2">
          <Cta href="/admin">Buat album</Cta>
        </div>
        </div>
        <nav aria-label="Navigasi seluler" className="overflow-x-auto px-5 pb-2 [scrollbar-width:none] sm:px-8 lg:hidden">
          <div className="flex w-max gap-1">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="inline-flex min-h-11 shrink-0 items-center rounded-full px-3.5 text-sm font-medium text-[var(--color-text)] hover:bg-[var(--color-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-focus)]"
              >
                {link.label}
              </a>
            ))}
          </div>
        </nav>
      </header>

      <main>
        <section data-hero className="relative overflow-hidden bg-[var(--color-background)]">
          <div aria-hidden="true" className="pointer-events-none absolute -left-24 top-24 size-72 rounded-full border border-[var(--color-secondary)]/60" />
          <div aria-hidden="true" className="pointer-events-none absolute right-[-6rem] top-[-5rem] size-80 rounded-full bg-[var(--color-soft)]" />
          <div className={`${container} relative pb-16 pt-12 md:pb-24 md:pt-20`}>
            <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-end lg:gap-12">
              <div>
                <p className="inline-flex items-center gap-2 rounded-full border border-[var(--theme-border)]/40 bg-[var(--color-soft)] px-4 py-2 text-sm font-medium">
                  <span aria-hidden="true">✦</span> Album foto bersama untuk hari istimewa
                </p>
                <h1 className="mt-3 font-serif text-[clamp(2.55rem,8.2vw,5.25rem)] leading-[0.98] tracking-[-0.03em]">
                  <span className="-mb-[0.2em] block overflow-hidden pb-[0.2em]">
                    <span data-hero-line className="block">Satu hari,</span>
                  </span>
                  <span className="-mb-[0.2em] block overflow-hidden pb-[0.2em]">
                    <span data-hero-line className="block">banyak sudut</span>
                  </span>
                  <span className="-mb-[0.2em] block overflow-hidden pb-[0.2em]">
                    <span data-hero-line className="block italic">pandang.</span>
                  </span>
                </h1>
                <p className="mt-7 max-w-xl text-base leading-7 text-[var(--color-text)]/85">
                  Point of Happiness mengumpulkan foto dari sudut pandang tamu di hari pernikahanmu, lalu merapikannya menjadi satu album untuk pengantin.
                </p>
                <div className="mt-8 flex flex-wrap gap-3">
                  <Cta href="/admin">Buat album</Cta>
                  <Cta href="#contoh-album" variant="outline">Lihat contoh</Cta>
                </div>
                <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium">
                  {["Cukup pindai QR", "Tanpa unduh aplikasi", "Terkumpul di satu album"].map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-4 shrink-0">
                        <path d="m4 10.5 4 3.5 8-8" />
                      </svg>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="grid grid-cols-2 items-end gap-3 sm:gap-5">
                <HeroHighlight photos={heroPhotos[0]} label="Dari sudut tamu" side="left" />
                <HeroHighlight photos={heroPhotos[1]} label="Dari lantai dansa" side="right" />
              </div>
            </div>
          </div>
        </section>

        <section id="untuk-acara" className="scroll-mt-32 bg-[var(--color-soft)] py-16 md:py-24">
          <div className={container}>
            <div className="max-w-2xl" data-reveal>
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[var(--color-text)]/80">Untuk acara apa</p>
              <h2 className="mt-3 font-serif text-[clamp(2rem,5vw,3.5rem)] leading-[1.05] tracking-[-0.02em]">Semua momen bahagia punya tempat.</h2>
              <p className="mt-4 text-base leading-7 text-[var(--color-text)]/85">
                Dari akad yang khidmat sampai pesta yang riuh, setiap acara bisa punya album foto bersama dari tamunya sendiri.
              </p>
            </div>

            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {eventTypes.map((item, index) => (
                <div key={item.title} data-reveal className={index === 4 ? "sm:col-span-2 lg:col-span-1" : ""}>
                  <a
                    href="#buat-album"
                    aria-label={`Buat album untuk ${item.title}`}
                    className="group flex h-full flex-col overflow-hidden rounded-[24px] border border-[var(--theme-border)]/60 bg-[var(--color-background)] p-2.5 transition-transform duration-300 hover:-translate-y-2 focus-visible:-translate-y-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-focus)]"
                  >
                    <div className="relative aspect-[4/3] overflow-hidden rounded-[18px] bg-[var(--color-soft)]">
                      <Image
                        src={photoUrl(item.photo, 700)}
                        alt={item.photo.alt}
                        fill
                        unoptimized
                        loading="lazy"
                        sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                        className="object-cover transition-transform duration-500 group-hover:scale-105 group-focus-visible:scale-105"
                      />
                    </div>
                    <div className="flex flex-1 items-start justify-between gap-3 px-2 pb-2 pt-4">
                      <div>
                        <h3 className="font-serif text-2xl leading-tight">{item.title}</h3>
                        <p className="mt-2 text-sm leading-6 text-[var(--color-text)]/80">{item.note}</p>
                      </div>
                      <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-[var(--color-accent)] text-[var(--color-primary)] transition-transform duration-300 group-hover:rotate-45 group-focus-visible:rotate-45">
                        <ArrowIcon className="size-5" />
                      </span>
                    </div>
                  </a>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="cerita" className="scroll-mt-32 bg-[var(--color-background)] py-16 md:py-24">
          <div className={`${container} grid gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-14`}>
            <div data-reveal>
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[var(--color-text)]/80">Cerita konsep</p>
              <h2 className="mt-3 font-serif text-[clamp(2rem,5vw,3.5rem)] leading-[1.05] tracking-[-0.02em]">
                Satu hari, <span className="italic">banyak sudut pandang.</span>
              </h2>
              <p className="mt-5 max-w-xl text-base leading-7 text-[var(--color-text)]/85">
                Fotografer mengabadikan momen utama. Tapi tawa di meja belakang, pelukan nenek, dan langkah kecil di lorong biasanya hanya terlihat oleh tamu.
              </p>
              <p className="mt-4 max-w-xl text-base leading-7 text-[var(--color-text)]/85">
                Point of Happiness memberi satu tempat untuk semua sudut itu. Tamu membagikan apa yang mereka lihat, dan pengantin mendapatkan cerita yang jauh lebih utuh.
              </p>
              <div className="mt-8 flex flex-wrap gap-2 text-sm font-medium">
                {["Dari tamu", "Untuk pengantin", "Satu album"].map((item) => (
                  <span key={item} className="rounded-full bg-[var(--color-secondary)]/45 px-4 py-2">{item}</span>
                ))}
              </div>
            </div>

            <div data-reveal className="grid grid-cols-2 gap-3 sm:gap-4">
              <div className="relative row-span-2 min-h-[280px] overflow-hidden rounded-[24px] bg-[var(--color-soft)] sm:min-h-[400px]">
                <Image
                  src={photoUrl({ id: 19717356, alt: "Tamu memotret pengantin dengan ponsel" }, 700)}
                  alt="Tamu memotret pengantin dengan ponsel"
                  fill
                  unoptimized
                  loading="lazy"
                  sizes="(min-width: 1024px) 25vw, 50vw"
                  className="object-cover"
                />
              </div>
              <div className="relative aspect-[4/3] overflow-hidden rounded-[24px] bg-[var(--color-soft)]">
                <Image
                  src={photoUrl({ id: 17529971, alt: "Tamu tersenyum berfoto bersama pengantin" }, 500)}
                  alt="Tamu tersenyum berfoto bersama pengantin"
                  fill
                  unoptimized
                  loading="lazy"
                  sizes="(min-width: 1024px) 22vw, 45vw"
                  className="object-cover"
                />
              </div>
              <div className="relative aspect-[4/3] overflow-hidden rounded-[24px] bg-[var(--color-soft)]">
                <Image
                  src={photoUrl({ id: 34677202, alt: "Momen hangat resepsi pernikahan saat matahari terbenam" }, 500)}
                  alt="Momen hangat resepsi pernikahan saat matahari terbenam"
                  fill
                  unoptimized
                  loading="lazy"
                  sizes="(min-width: 1024px) 22vw, 45vw"
                  className="object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        <section id="cara-kerja" className="scroll-mt-32 bg-[var(--color-surface)] py-16 md:py-24">
          <div className={container}>
            <div className="max-w-2xl" data-reveal>
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[var(--color-text)]/80">Cara kerja</p>
              <h2 className="mt-3 font-serif text-[clamp(2rem,5vw,3.5rem)] leading-[1.05] tracking-[-0.02em]">Empat langkah, album terkumpul.</h2>
              <p className="mt-4 text-base leading-7 text-[var(--color-text)]/85">Alurnya dibuat sederhana supaya tamu tidak perlu belajar aplikasi baru.</p>
            </div>

            <ol className="mt-10 flex flex-col gap-5 md:gap-0">
              {howItWorks.map((step, index) => (
                <li
                  key={step.title}
                  className={`md:sticky ${stickyTops[index]} ${index > 0 ? "md:mt-[10vh]" : ""}`}
                >
                  <div data-reveal className="rounded-[24px] border border-[var(--theme-border)]/60 bg-[var(--color-background)] p-6 shadow-[0_12px_40px_var(--theme-shadow)] sm:p-9 md:p-10">
                    <div className="grid gap-5 sm:grid-cols-[auto_1fr] sm:gap-8">
                      <span aria-hidden="true" className="font-serif text-5xl leading-none text-[var(--color-primary)] sm:text-6xl">
                        0{index + 1}
                      </span>
                      <div>
                        <h3 className="font-serif text-2xl leading-tight sm:text-3xl">{step.title}</h3>
                        <p className="mt-3 max-w-2xl text-base leading-7 text-[var(--color-text)]/85">{step.text}</p>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="linimasa" className="scroll-mt-32 bg-[var(--color-background)] py-16 md:py-24">
          <div className={container}>
            <div className="max-w-2xl" data-reveal>
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[var(--color-text)]/80">Linimasa</p>
              <h2 className="mt-3 font-serif text-[clamp(2rem,5vw,3.5rem)] leading-[1.05] tracking-[-0.02em]">Dari persiapan sampai setelah acara.</h2>
              <p className="mt-4 text-base leading-7 text-[var(--color-text)]/85">Album mengikuti ritme hari besarmu, bukan sebaliknya.</p>
            </div>

            <div data-timeline className="relative mt-12">
              <div aria-hidden="true" className="absolute bottom-2 left-[15px] top-2 w-[2px] rounded-full bg-[var(--theme-border)]/25 md:left-[19px]" />
              <div aria-hidden="true" data-timeline-fill className="absolute bottom-2 left-[15px] top-2 w-[2px] origin-top rounded-full bg-[var(--color-primary)] md:left-[19px]" />
              <ol className="relative space-y-10 md:space-y-14">
                {timeline.map((phase) => (
                  <li key={phase.label} data-timeline-item data-reveal className="relative pl-12 md:pl-16">
                    <span
                      aria-hidden="true"
                      data-timeline-dot
                      className="absolute left-0 top-1 grid size-8 place-items-center rounded-full border-2 border-[var(--color-primary)] bg-[var(--color-background)] opacity-35 md:size-10"
                    >
                      <span className="block size-2.5 rounded-full bg-[var(--color-accent)] md:size-3" />
                    </span>
                    <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[var(--color-text)]/80">{phase.label}</p>
                    <h3 className="mt-2 font-serif text-2xl leading-tight sm:text-3xl">{phase.title}</h3>
                    <p className="mt-2 max-w-2xl text-base leading-7 text-[var(--color-text)]/85">{phase.body}</p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        <section id="manfaat" className="scroll-mt-32 bg-[var(--color-soft)] py-16 md:py-24">
          <div className={container}>
            <div className="max-w-2xl" data-reveal>
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[var(--color-text)]/80">Manfaat untuk pengantin</p>
              <h2 className="mt-3 font-serif text-[clamp(2rem,5vw,3.5rem)] leading-[1.05] tracking-[-0.02em]">Tiga hal yang membuat album terasa utuh.</h2>
            </div>

            <div className="mt-10 grid gap-4 md:grid-cols-3">
              {benefits.map((benefit, index) => (
                <article
                  key={benefit.title}
                  data-reveal
                  className={`rounded-[24px] border border-[var(--theme-border)]/50 p-7 sm:p-8 ${index === 2 ? "bg-[var(--color-primary)] text-[var(--color-background)]" : "bg-[var(--color-background)]"}`}
                >
                  <span
                    aria-hidden="true"
                    className={`grid size-12 place-items-center rounded-full text-xl ${index === 2 ? "bg-[var(--color-accent)] text-[var(--color-primary)]" : index === 1 ? "bg-[var(--color-secondary)]" : "bg-[var(--color-accent)]"}`}
                  >
                    {benefit.mark}
                  </span>
                  <h3 className="mt-6 font-serif text-2xl leading-tight">{benefit.title}</h3>
                  <p className={`mt-3 text-base leading-7 ${index === 2 ? "text-[var(--color-background)]/85" : "text-[var(--color-text)]/85"}`}>{benefit.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="contoh-album" className="scroll-mt-32 overflow-hidden bg-[var(--color-surface)] py-16 md:py-24">
          <div className={container}>
            <div className="flex flex-wrap items-end justify-between gap-6" data-reveal>
              <div className="max-w-2xl">
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[var(--color-text)]/80">Contoh album</p>
                <h2 className="mt-3 font-serif text-[clamp(2rem,5vw,3.5rem)] leading-[1.05] tracking-[-0.02em]">Begini rasanya melihat album terisi.</h2>
              </div>
              <p className="max-w-xs text-sm leading-6 text-[var(--color-text)]/80">Ilustrasi tata letak dengan foto stok. Arahkan kursor atau sentuh untuk menghentikan gulir.</p>
            </div>
          </div>

          <div
            data-reveal
            data-marquee
            role="region"
            tabIndex={0}
            aria-label="Contoh album. Arahkan kursor, fokus, atau sentuh untuk menghentikan gerak."
            className="mt-10 overflow-x-auto py-2 [scrollbar-width:none] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--theme-focus)] motion-safe:overflow-hidden"
          >
            <div data-marquee-track className="flex w-max">
              {[0, 1].map((copy) => (
                <div key={copy} aria-hidden={copy === 1} className="flex shrink-0 gap-4 pr-4 sm:gap-5 sm:pr-5">
                  {albumPhotos.map((photo, index) => (
                    <div
                      key={`${copy}-${photo.id}`}
                      className={`relative w-40 shrink-0 overflow-hidden rounded-[24px] border-2 border-[var(--color-background)] bg-[var(--color-soft)] sm:w-56 ${index % 2 === 0 ? "h-56 sm:h-72" : "h-64 sm:h-80"} self-center`}
                    >
                      <Image
                        src={photoUrl(photo, 500)}
                        alt={copy === 1 ? "" : photo.alt}
                        fill
                        unoptimized
                        loading="lazy"
                        sizes="(min-width: 640px) 224px, 160px"
                        className="object-cover"
                      />
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="kontak" className="scroll-mt-32 bg-[var(--color-primary)] py-16 text-[var(--color-background)] md:py-24">
          <div className={`${container} grid gap-10 lg:grid-cols-2 lg:gap-14`}>
            <div data-reveal id="buat-album" className="scroll-mt-32">
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[var(--color-accent)]">Mulai dari sini</p>
              <h2 className="mt-3 font-serif text-[clamp(2.1rem,5.5vw,4rem)] leading-[1.04] tracking-[-0.02em]">
                Siap mengumpulkan cerita dari hari bahagiamu?
              </h2>
              <p className="mt-5 max-w-lg text-base leading-7 text-[var(--color-background)]/85">
                Buat album acara pertamamu, bagikan QR ke tamu, dan lihat momennya terkumpul dari banyak sudut pandang.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Cta href="/admin" variant="accent">Buat album</Cta>
                <Cta href="#contoh-album" variant="outlineLight">Lihat contoh</Cta>
              </div>
              <p className="mt-6 text-sm leading-6 text-[var(--color-background)]/70">
                Kontak: <span className="font-medium">kontak@contoh.id</span> (placeholder, belum aktif).
              </p>
            </div>

            <div data-reveal className="rounded-[24px] bg-[var(--color-background)] p-6 text-[var(--color-text)] sm:p-8">
              <h2 className="font-serif text-3xl">Kirim pesan</h2>
              <p className="mt-2 text-sm leading-6 text-[var(--color-text)]/80">
                Tanya soal acara, fitur, atau kerja sama. Form ini masih contoh sampai alamat email resmi disiapkan.
              </p>
              <div className="mt-6">
                <ContactForm />
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-[var(--color-background)] py-10">
        <div className={`${container} flex flex-col gap-8 md:flex-row md:justify-between`}>
          <div className="max-w-xs">
            <Link href="/" className="inline-flex min-h-11 items-center gap-2.5 font-serif text-xl leading-none">
              <Image src="/logo-point-of-happiness.svg" alt="" width={40} height={40} className="size-10 shrink-0" />
              <span>Point of Happiness</span>
            </Link>
            <p className="mt-3 text-sm leading-6 text-[var(--color-text)]/80">Album foto bersama dari sudut pandang tamu untuk hari istimewa.</p>
          </div>

          <nav aria-label="Navigasi footer" className="grid grid-cols-2 gap-x-10 gap-y-1 text-sm">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="inline-flex min-h-11 items-center text-[var(--color-text)]/85 hover:text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-focus)]"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="text-sm leading-6 text-[var(--color-text)]/80">
            <p className="font-medium text-[var(--color-text)]">Kontak</p>
            <p className="mt-1">kontak@contoh.id <span className="text-[var(--color-text)]/80">(placeholder)</span></p>
            <p className="mt-4">Foto contoh: Pexels, untuk ilustrasi tata letak.</p>
          </div>
        </div>
        <div className={`${container} mt-8 border-t border-[var(--theme-border)]/25 pt-6 text-sm text-[var(--color-text)]/80`}>
          <p>© 2026 Point of Happiness.</p>
        </div>
      </footer>
    </div>
  );
}
