"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { gsap } from "gsap";
import { Draggable } from "gsap/Draggable";
import { InertiaPlugin } from "gsap/InertiaPlugin";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

const ITEM_COUNT = 6;
const STEP = 360 / ITEM_COUNT;
const RADIUS = 112;

type MenuItem = { href: string; label: string; icon: ReactNode };

const iconProps = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
  className: "size-6",
};

const menuItems: MenuItem[] = [
  {
    href: "#top",
    label: "Beranda",
    icon: (
      <svg {...iconProps}>
        <path d="M4 11.5 12 4.5l8 7" />
        <path d="M6.5 10v9.5h11V10" />
        <path d="M10 19.5v-5h4v5" />
      </svg>
    ),
  },
  {
    href: "#cara-kerja",
    label: "Cara Kerja",
    icon: (
      <svg {...iconProps}>
        <path d="m4 7 2 2 3.5-3.5M12 7.5h8" />
        <path d="m4 16 2 2 3.5-3.5M12 16.5h8" />
      </svg>
    ),
  },
  {
    href: "#contoh-album",
    label: "Contoh Album",
    icon: (
      <svg {...iconProps}>
        <rect x="3.5" y="4.5" width="17" height="15" rx="3.5" />
        <circle cx="9" cy="10" r="1.5" />
        <path d="m5.5 17 4-4 3.5 3.5 2.5-2.5 3 3" />
      </svg>
    ),
  },
  {
    href: "#kontak",
    label: "Kontak",
    icon: (
      <svg {...iconProps}>
        <rect x="3.5" y="5.5" width="17" height="13" rx="3.5" />
        <path d="m5 8.5 7 5 7-5" />
      </svg>
    ),
  },
  {
    href: "/admin/login",
    label: "Masuk",
    icon: (
      <svg {...iconProps}>
        <path d="M14 4h3a2.5 2.5 0 0 1 2.5 2.5v11A2.5 2.5 0 0 1 17 20h-3" />
        <path d="M4.5 12H15m0 0-4-4m4 4-4 4" />
      </svg>
    ),
  },
  {
    href: "/admin",
    label: "Buat Album",
    icon: (
      <svg {...iconProps}>
        <rect x="3.5" y="3.5" width="17" height="17" rx="4.5" />
        <path d="M12 8v8M8 12h8" />
      </svg>
    ),
  },
];

function FlowerIcon() {
  return (
    <svg viewBox="0 0 200 200" aria-hidden="true" className="size-9" fill="currentColor">
      {[0, 60, 120, 180, 240, 300].map((angle) => (
        <path
          key={angle}
          d="M100 82C80 62 72 46 76 32C81 14 119 14 124 32C128 46 120 62 100 82Z"
          transform={`rotate(${angle} 100 100)`}
        />
      ))}
      <circle cx="100" cy="100" r="12" fill="var(--color-primary)" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true" className="size-7">
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

function mod(value: number, divisor: number) {
  return ((value % divisor) + divisor) % divisor;
}

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function MobileRadialNav() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const backdropRef = useRef<HTMLDivElement>(null);
  const wheelRevealRef = useRef<HTMLDivElement>(null);
  const wheelRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const flowerRef = useRef<HTMLSpanElement>(null);
  const closeIconRef = useRef<HTMLSpanElement>(null);
  const uprightRefs = useRef<Array<HTMLDivElement | null>>([]);
  const popRefs = useRef<Array<HTMLDivElement | null>>([]);
  const itemRefs = useRef<Array<HTMLAnchorElement | null>>([]);

  const openRef = useRef(false);
  const activeRef = useRef(0);
  const busyRef = useRef(false);
  const suppressClickRef = useRef(false);
  const suppressTimerRef = useRef<number | null>(null);
  const animRef = useRef<gsap.core.Timeline | null>(null);
  const firstAnimRef = useRef(true);

  const getRotation = useCallback(() => {
    const wheel = wheelRef.current;
    if (!wheel) return 0;
    return Number(gsap.getProperty(wheel, "rotation")) || 0;
  }, []);

  const syncWheel = useCallback(() => {
    const rotation = getRotation();
    uprightRefs.current.forEach((node, index) => {
      if (node) gsap.set(node, { rotation: -(index * STEP + rotation) });
    });
    const nearest = mod(Math.round(-rotation / STEP), ITEM_COUNT);
    if (nearest !== activeRef.current) {
      activeRef.current = nearest;
      setActiveIndex(nearest);
    }
  }, [getRotation]);

  const closeMenu = useCallback(
    (returnFocus = true) => {
      busyRef.current = false;
      if (wheelRef.current) {
        gsap.killTweensOf(wheelRef.current);
        syncWheel();
      }
      setOpen(false);
      if (returnFocus) triggerRef.current?.focus({ preventScroll: true });
    },
    [syncWheel],
  );

  const rotateToIndex = useCallback(
    (index: number, onDone?: () => void) => {
      const wheel = wheelRef.current;
      if (!wheel) return;
      const current = getRotation();
      const targetMod = -index * STEP;
      let delta = mod(targetMod - current + 180, 360) - 180;
      if (delta === -180) delta = 180;
      if (Math.abs(delta) < 0.5) {
        syncWheel();
        onDone?.();
        return;
      }
      const target = current + delta;
      gsap.killTweensOf(wheel);
      if (prefersReducedMotion()) {
        gsap.set(wheel, { rotation: target });
        syncWheel();
        onDone?.();
        return;
      }
      gsap.to(wheel, {
        rotation: target,
        duration: 0.3,
        ease: "power3.out",
        overwrite: true,
        onUpdate: syncWheel,
        onComplete: () => {
          syncWheel();
          onDone?.();
        },
      });
    },
    [getRotation, syncWheel],
  );

  const navigateTo = useCallback(
    (href: string) => {
      if (!href.startsWith("#")) {
        router.push(href);
        return;
      }
      const behavior: ScrollBehavior = prefersReducedMotion() ? "auto" : "smooth";
      if (href === "#top") {
        window.scrollTo({ top: 0, behavior });
        return;
      }
      document.querySelector(href)?.scrollIntoView({ behavior, block: "start" });
    },
    [router],
  );

  const selectItem = useCallback(
    (index: number) => {
      if (busyRef.current || !menuItems[index]) return;
      busyRef.current = true;
      rotateToIndex(index, () => {
        if (!busyRef.current) return;
        busyRef.current = false;
        navigateTo(menuItems[index].href);
        setOpen(false);
        triggerRef.current?.focus({ preventScroll: true });
      });
    },
    [navigateTo, rotateToIndex],
  );

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  useEffect(() => {
    activeRef.current = activeIndex;
  }, [activeIndex]);

  useIsomorphicLayoutEffect(() => {
    gsap.registerPlugin(Draggable, InertiaPlugin);
    const wheel = wheelRef.current;
    if (!wheel) return;

    gsap.set(backdropRef.current, { opacity: 0 });
    gsap.set(wheelRevealRef.current, { opacity: 0, y: 48, scale: 0.86 });
    gsap.set(popRefs.current.filter((node): node is HTMLDivElement => node !== null), { opacity: 0, scale: 0.55 });
    gsap.set(flowerRef.current, { opacity: 1, rotate: 0 });
    gsap.set(closeIconRef.current, { opacity: 0, rotate: -90 });
    gsap.set(wheel, { rotation: 0, transformOrigin: "50% 50%" });
    syncWheel();

    const suppressClicks = () => {
      suppressClickRef.current = true;
      if (suppressTimerRef.current !== null) window.clearTimeout(suppressTimerRef.current);
      suppressTimerRef.current = window.setTimeout(() => {
        suppressClickRef.current = false;
        suppressTimerRef.current = null;
      }, 250);
    };

    const snapRotation = (value: number) => Math.round(value / STEP) * STEP;
    const reducedAtMount = prefersReducedMotion();
    const draggable = Draggable.create(wheel, {
      type: "rotation",
      inertia: !reducedAtMount,
      snap: reducedAtMount ? undefined : { rotation: snapRotation },
      dragClickables: true,
      allowContextMenu: false,
      minimumMovement: 10, // Android finger jitter easily exceeds the 2px default and turns taps into drags.
      maxDuration: 1.4,
      // Android Chrome suppresses native click after Draggable prevents touchstart default, so taps are handled here.
      onClick: (event: Event | undefined) => {
        const link = (event?.target as Element | null)?.closest?.("a[data-radial-item]");
        if (!link) return;
        const index = Number((link as HTMLElement).dataset.radialItem);
        if (!Number.isInteger(index) || !menuItems[index]) return;
        suppressClicks();
        selectItem(index);
      },
      onPress: () => {
        busyRef.current = false;
        gsap.killTweensOf(wheel);
      },
      onDrag: () => {
        suppressClicks();
        syncWheel();
      },
      onDragEnd: () => {
        suppressClicks();
        if (prefersReducedMotion()) {
          gsap.set(wheel, { rotation: snapRotation(getRotation()) });
          syncWheel();
        }
      },
      onThrowUpdate: () => syncWheel(),
      onThrowComplete: () => syncWheel(),
    })[0];

    return () => {
      draggable.kill();
      if (suppressTimerRef.current !== null) window.clearTimeout(suppressTimerRef.current);
      gsap.killTweensOf(wheel);
      animRef.current?.kill();
      const targets = [backdropRef.current, wheelRevealRef.current, flowerRef.current, closeIconRef.current, ...popRefs.current].filter(
        (node): node is HTMLDivElement | HTMLSpanElement => node !== null,
      );
      gsap.killTweensOf(targets);
    };
  }, [getRotation, selectItem, syncWheel]);

  useEffect(() => {
    if (firstAnimRef.current) {
      firstAnimRef.current = false;
      return;
    }
    animRef.current?.kill();
    const backdrop = backdropRef.current;
    const reveal = wheelRevealRef.current;
    const pops = popRefs.current.filter((node): node is HTMLDivElement => node !== null);
    const flower = flowerRef.current;
    const closeIcon = closeIconRef.current;
    if (!backdrop || !reveal || !flower || !closeIcon) return;

    if (prefersReducedMotion()) {
      gsap.set(backdrop, { opacity: open ? 1 : 0 });
      gsap.set(reveal, { opacity: open ? 1 : 0, y: open ? 0 : 32, scale: open ? 1 : 0.9 });
      gsap.set(pops, { opacity: open ? 1 : 0, scale: open ? 1 : 0.7 });
      gsap.set(flower, { opacity: open ? 0 : 1, rotate: open ? 90 : 0 });
      gsap.set(closeIcon, { opacity: open ? 1 : 0, rotate: open ? 0 : -90 });
      return;
    }

    const tl = gsap.timeline({
      defaults: { ease: "power2.out" },
      onComplete: () => {
        animRef.current = null;
      },
    });
    animRef.current = tl;
    if (open) {
      tl.to(backdrop, { opacity: 1, duration: 0.3 }, 0)
        .to(reveal, { opacity: 1, y: 0, scale: 1, duration: 0.3 }, 0)
        .fromTo(pops, { opacity: 0, scale: 0.55 }, { opacity: 1, scale: 1, duration: 0.18, stagger: 0.024 }, 0.04)
        .to(flower, { opacity: 0, rotate: 90, duration: 0.3 }, 0)
        .to(closeIcon, { opacity: 1, rotate: 0, duration: 0.3 }, 0);
    } else {
      tl.to(backdrop, { opacity: 0, duration: 0.3 }, 0)
        .to(reveal, { opacity: 0, y: 32, scale: 0.9, duration: 0.3 }, 0)
        .to(pops, { opacity: 0, scale: 0.7, duration: 0.18, stagger: { each: 0.015, from: "end" } }, 0)
        .to(flower, { opacity: 1, rotate: 0, duration: 0.3 }, 0)
        .to(closeIcon, { opacity: 0, rotate: -90, duration: 0.3 }, 0);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => {
      itemRefs.current[activeRef.current]?.focus({ preventScroll: true });
    });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      closeMenu(true);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, closeMenu]);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const onChange = () => {
      if (mq.matches) setOpen(false);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  function toggleMenu() {
    if (openRef.current) closeMenu(false);
    else {
      busyRef.current = false;
      setOpen(true);
    }
  }

  function handleSelect(index: number, event: MouseEvent<HTMLAnchorElement>) {
    event.preventDefault();
    if (suppressClickRef.current) return;
    selectItem(index);
  }

  function handleItemFocus(index: number) {
    if (!openRef.current || busyRef.current) return;
    if (index === activeRef.current) return;
    rotateToIndex(index);
  }

  return (
    <div className="lg:hidden">
      <div
        ref={backdropRef}
        aria-hidden="true"
        onClick={() => closeMenu(true)}
        className={`fixed inset-0 z-[60] touch-none bg-[#2F4466]/25 opacity-0 ${open ? "pointer-events-auto" : "pointer-events-none"}`}
      />

      <div
        id="mobile-radial-menu"
        aria-hidden={!open}
        inert={!open}
        className="pointer-events-none fixed inset-0 z-[61]"
      >
        <div
          className="pointer-events-none fixed left-1/2 size-80 -translate-x-1/2 translate-y-1/2"
          style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + 3rem)" }}
        >
          <div ref={wheelRevealRef} className="size-full opacity-0">
            <div
              ref={wheelRef}
              className={`relative size-full touch-none select-none rounded-full border border-[#FFFDF5]/70 bg-[#FFF7D6]/80 shadow-[0_20px_60px_rgba(47,68,102,0.2)] backdrop-blur-xl ${
                open ? "pointer-events-auto cursor-grab active:cursor-grabbing" : "pointer-events-none"
              }`}
            >
              {menuItems.map((item, index) => {
                const active = index === activeIndex;
                const visible =
                  index === activeIndex ||
                  index === (activeIndex + 1) % ITEM_COUNT ||
                  index === (activeIndex + ITEM_COUNT - 1) % ITEM_COUNT;
                return (
                  <div
                    key={item.href}
                    className="absolute left-1/2 top-1/2 size-0"
                    style={{ transform: `rotate(${index * STEP}deg) translateY(-${RADIUS}px)` }}
                  >
                    <div
                      ref={(node) => {
                        uprightRefs.current[index] = node;
                      }}
                      className="absolute left-0 top-0 size-0"
                    >
                      <div
                        ref={(node) => {
                          popRefs.current[index] = node;
                        }}
                        className="absolute left-0 top-0 size-0"
                      >
                        <div
                          className={`absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 transition-opacity duration-200 ${
                            visible ? "opacity-100" : "pointer-events-none opacity-0"
                          }`}
                        >
                          <Link
                            ref={(node) => {
                              itemRefs.current[index] = node;
                            }}
                            href={item.href}
                            data-radial-item={index}
                            aria-label={item.label}
                            onClick={(event) => handleSelect(index, event)}
                            onFocus={() => handleItemFocus(index)}
                            className={`relative grid size-14 place-items-center rounded-full border transition-[scale,background-color,color,box-shadow] duration-200 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F4466] ${
                              active
                                ? "scale-[1.18] border-[#FFE08A] bg-[#FFE08A] text-[#2F4466] shadow-[0_8px_24px_rgba(47,68,102,0.22)]"
                                : "scale-100 border-[#FFFDF5]/80 bg-[#FFFDF5]/90 text-[#2F4466] hover:bg-[#FFFDF5]"
                            }`}
                          >
                            {item.icon}
                          </Link>
                          <span
                            aria-hidden="true"
                            className={`pointer-events-none absolute left-1/2 top-full mt-3 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#FFE08A] px-3 py-1 text-[0.8125rem] font-semibold leading-none text-[#2F4466] shadow-[0_6px_18px_rgba(47,68,102,0.16)] transition-[opacity,translate] duration-200 ease-out ${
                              active ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0"
                            }`}
                          >
                            {item.label}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div
        className="pointer-events-none fixed inset-x-0 bottom-0 z-[62] flex justify-center"
        style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 1rem)" }}
      >
        <button
          ref={triggerRef}
          type="button"
          aria-label={open ? "Tutup menu navigasi" : "Buka menu navigasi"}
          aria-expanded={open}
          aria-controls="mobile-radial-menu"
          onClick={toggleMenu}
          className="pointer-events-auto relative grid size-16 place-items-center rounded-full bg-[#2F4466] text-[#FFFDF5] shadow-[0_14px_36px_rgba(47,68,102,0.35)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2F4466]"
        >
          <span ref={flowerRef} className="grid place-items-center">
            <FlowerIcon />
          </span>
          <span ref={closeIconRef} className="absolute inset-0 grid place-items-center opacity-0">
            <CloseIcon />
          </span>
        </button>
      </div>
    </div>
  );
}
