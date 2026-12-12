"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * Site-wide depth effects, driven by data attributes so server components need no wrappers:
 *  - [data-reveal]   lifts into place in 3D when scrolled into view (staggered per batch)
 *  - [data-tilt]     tilts toward the pointer, with a soft light reflection (mouse / pen only)
 *  - [data-parallax] moves at a different speed from the page while scrolling (value = strength)
 * Everything is skipped when the visitor prefers reduced motion; content is never hidden without JS.
 */
export function DepthFX() {
  const path = usePathname();

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = document.documentElement;

    // ---------------------------------------------------------- reveal
    const seen = new WeakSet<Element>();
    const io = new IntersectionObserver(
      (entries) => {
        let i = 0;
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const el = e.target as HTMLElement;
          el.style.transitionDelay = `${Math.min(i++, 6) * 90}ms`;
          el.classList.add("in");
          io.unobserve(el);
          setTimeout(() => (el.style.transitionDelay = ""), 1400);
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );
    const scan = () => {
      document.querySelectorAll<HTMLElement>("[data-reveal]").forEach((el) => {
        if (seen.has(el)) return;
        seen.add(el);
        const r = el.getBoundingClientRect();
        if (r.top < window.innerHeight * 0.95) el.classList.add("in"); // already on screen: never hide it
        else io.observe(el);
      });
    };
    scan();
    root.classList.add("fx");
    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true });

    // ---------------------------------------------------------- tilt
    let tiltEl: HTMLElement | null = null;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const el = (e.target as Element | null)?.closest?.<HTMLElement>("[data-tilt]") ?? null;
      if (tiltEl && tiltEl !== el) { tiltEl.style.transform = ""; tiltEl.style.removeProperty("--glare"); }
      tiltEl = el;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      el.style.transform = `perspective(900px) rotateX(${(-y * 7).toFixed(2)}deg) rotateY(${(x * 9).toFixed(2)}deg) translateZ(0) scale(1.012)`;
      el.style.setProperty("--gx", `${((x + 0.5) * 100).toFixed(1)}%`);
      el.style.setProperty("--gy", `${((y + 0.5) * 100).toFixed(1)}%`);
      el.style.setProperty("--glare", "1");
    };
    const onLeaveDoc = () => { if (tiltEl) { tiltEl.style.transform = ""; tiltEl.style.removeProperty("--glare"); tiltEl = null; } };
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeaveDoc);

    // ---------------------------------------------------------- parallax
    let raf = 0;
    const para = () => {
      raf = 0;
      const vh = window.innerHeight;
      document.querySelectorAll<HTMLElement>("[data-parallax]").forEach((el) => {
        const r = el.parentElement!.getBoundingClientRect();
        if (r.bottom < -100 || r.top > vh + 100) return;
        const k = Number(el.dataset.parallax) || 0.15;
        const d = (r.top + r.height / 2 - vh / 2) * -k;
        el.style.transform = `translate3d(0, ${d.toFixed(1)}px, 0) scale(${1 + k * 0.9})`;
      });
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(para); };
    window.addEventListener("scroll", onScroll, { passive: true });
    para();

    return () => {
      io.disconnect();
      mo.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeaveDoc);
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [path]);

  return null;
}
