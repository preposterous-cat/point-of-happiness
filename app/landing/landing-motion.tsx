"use client";

import { useEffect, useLayoutEffect } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export function LandingMotion() {
  useIsomorphicLayoutEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const scope = document.body;
    const mm = gsap.matchMedia();

    mm.add("(prefers-reduced-motion: no-preference)", () => {
      // Hero title: satu per satu baris naik dari bawah.
      gsap.from(scope.querySelectorAll("[data-hero-line]"), {
        yPercent: 110,
        duration: 0.8,
        stagger: 0.12,
        ease: "power3.out",
      });

      // Kartu hero: masuk miring lalu lurus.
      gsap.from(scope.querySelectorAll("[data-hero-card]"), {
        y: 64,
        opacity: 0,
        rotate: (_index: number, target: Element) => (target.getAttribute("data-hero-card") === "left" ? -5 : 5),
        duration: 0.9,
        stagger: 0.12,
        ease: "power3.out",
        delay: 0.15,
        clearProps: "rotate,opacity",
      });

      // Section lain: fade dan naik 24px sekali saja, bertahap per kelompok.
      const revealItems = gsap.utils.toArray<HTMLElement>("[data-reveal]", scope);
      gsap.set(revealItems, { opacity: 0, y: 24 });
      ScrollTrigger.batch(revealItems, {
        start: "top 82%",
        once: true,
        onEnter: (batch) => {
          gsap.to(batch, {
            opacity: 1,
            y: 0,
            duration: 0.9,
            ease: "power3.out",
            stagger: 0.12,
            overwrite: true,
          });
        },
      });

      let alive = true;
      document.fonts?.ready.then(() => {
        if (alive) ScrollTrigger.refresh();
      });

      // Linimasa: garis terisi mengikuti scroll, titik menyala bergantian.
      const timelineFill = scope.querySelector<HTMLElement>("[data-timeline-fill]");
      const timelineList = scope.querySelector<HTMLElement>("[data-timeline]");
      if (timelineFill && timelineList) {
        gsap.fromTo(
          timelineFill,
          { scaleY: 0 },
          {
            scaleY: 1,
            ease: "none",
            scrollTrigger: { trigger: timelineList, start: "top 70%", end: "bottom 70%", scrub: true },
          },
        );
      }
      const timelineItems = Array.from(scope.querySelectorAll<HTMLElement>("[data-timeline-item]"));
      const dots = timelineItems.map((item) => item.querySelector<HTMLElement>("[data-timeline-dot]"));
      const light = (activeIndex: number) => {
        dots.forEach((dot, index) => {
          if (!dot) return;
          gsap.to(dot, {
            opacity: index === activeIndex ? 1 : 0.35,
            scale: index === activeIndex ? 1.35 : 1,
            duration: 0.35,
            ease: "power2.out",
            overwrite: true,
          });
        });
      };
      timelineItems.forEach((item, index) => {
        ScrollTrigger.create({
          trigger: item,
          start: "top 62%",
          onEnter: () => light(index),
          onLeaveBack: () => light(index - 1),
        });
      });

      // Contoh album: marquee horizontal pelan, berhenti saat hover, fokus, atau diketuk.
      const marquee = scope.querySelector<HTMLElement>("[data-marquee]");
      const track = scope.querySelector<HTMLElement>("[data-marquee-track]");
      let cleanupMarquee: (() => void) | undefined;
      if (marquee && track) {
        const tween = gsap.to(track, { xPercent: -50, duration: 48, ease: "none", repeat: -1 });
        let hovered = false;
        let focused = false;
        let tapped = false;
        let lastPointerType = "mouse";
        let keyboardFocus = false;
        const sync = () => {
          if (hovered || focused || tapped) tween.pause();
          else tween.resume();
        };
        const onDocumentKeyDown = () => {
          keyboardFocus = true;
        };
        const onPointerDown = (event: PointerEvent) => {
          lastPointerType = event.pointerType;
          keyboardFocus = false;
        };
        const onPointerEnter = (event: PointerEvent) => {
          if (event.pointerType !== "mouse") return;
          hovered = true;
          sync();
        };
        const onPointerLeave = (event: PointerEvent) => {
          if (event.pointerType !== "mouse") return;
          hovered = false;
          sync();
        };
        const onFocus = () => {
          if (!keyboardFocus) return;
          focused = true;
          sync();
        };
        const onBlur = () => {
          focused = false;
          sync();
        };
        const onTap = () => {
          if (lastPointerType === "mouse") return;
          tapped = !tapped;
          sync();
        };
        document.addEventListener("keydown", onDocumentKeyDown);
        marquee.addEventListener("pointerdown", onPointerDown);
        marquee.addEventListener("pointerenter", onPointerEnter);
        marquee.addEventListener("pointerleave", onPointerLeave);
        marquee.addEventListener("focus", onFocus);
        marquee.addEventListener("blur", onBlur);
        marquee.addEventListener("click", onTap);
        cleanupMarquee = () => {
          document.removeEventListener("keydown", onDocumentKeyDown);
          marquee.removeEventListener("pointerdown", onPointerDown);
          marquee.removeEventListener("pointerenter", onPointerEnter);
          marquee.removeEventListener("pointerleave", onPointerLeave);
          marquee.removeEventListener("focus", onFocus);
          marquee.removeEventListener("blur", onBlur);
          marquee.removeEventListener("click", onTap);
        };
      }

      return () => {
        alive = false;
        cleanupMarquee?.();
      };
    });

    // Parallax pelan hanya di desktop; mobile mematikannya.
    mm.add("(min-width: 768px) and (prefers-reduced-motion: no-preference)", () => {
      const hero = scope.querySelector<HTMLElement>("[data-hero]");
      if (hero) {
        gsap.utils.toArray<HTMLElement>("[data-hero-card]", scope).forEach((card) => {
          gsap.to(card, {
            yPercent: card.getAttribute("data-hero-card") === "left" ? -8 : 6,
            ease: "none",
            scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true },
          });
        });
      }
    });

    return () => mm.revert();
  }, []);

  return null;
}
