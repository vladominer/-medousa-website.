"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Photo } from "../Photo";

export interface GalleryImage { url: string; alt: string }

export function Gallery({ images, title }: { images: GalleryImage[]; title: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const [idx, setIdx] = useState(0);
  const touch = useRef<number | null>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const n = images.length;
  const go = useCallback((d: number) => setOpen((o) => (o === null ? o : (o + d + n) % n)), [n]);

  useEffect(() => {
    if (open === null) return;
    document.body.style.overflow = "hidden";
    closeBtn.current?.focus();
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", k);
    return () => { document.body.style.overflow = ""; window.removeEventListener("keydown", k); };
  }, [open, go]);

  if (!n) {
    return <Photo src={null} alt={title} className="aspect-[16/9] w-full" />;
  }

  const swipe = {
    onTouchStart: (e: React.TouchEvent) => { touch.current = e.touches[0].clientX; },
    onTouchEnd: (e: React.TouchEvent, fn: (d: number) => void) => {
      if (touch.current === null) return;
      const dx = e.changedTouches[0].clientX - touch.current;
      if (Math.abs(dx) > 40) fn(dx < 0 ? 1 : -1);
      touch.current = null;
    },
  };

  return (
    <>
      {/* Mobile: swipeable carousel */}
      <div className="relative md:hidden" onTouchStart={swipe.onTouchStart} onTouchEnd={(e) => swipe.onTouchEnd(e, (d) => setIdx((i) => (i + d + n) % n))}>
        <button type="button" onClick={() => setOpen(idx)} className="block aspect-[4/3] w-full overflow-hidden bg-stone" aria-label={`Open photo ${idx + 1} of ${n} full screen`}>
          <Photo src={images[idx].url} alt={images[idx].alt} priority={idx === 0} width={1200} className="h-full w-full" />
        </button>
        <span className="absolute bottom-3 right-3 bg-black/60 px-2.5 py-1 text-xs text-white">{idx + 1} / {n}</span>
        {n > 1 && <>
          <button type="button" aria-label="Previous photo" onClick={() => setIdx((i) => (i - 1 + n) % n)} className="absolute left-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-white/85">‹</button>
          <button type="button" aria-label="Next photo" onClick={() => setIdx((i) => (i + 1) % n)} className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-white/85">›</button>
        </>}
      </div>

      {/* Desktop: editorial mosaic */}
      <div className={`hidden gap-2 md:grid ${n >= 3 ? "h-[min(72vh,680px)] grid-cols-4 grid-rows-2" : "aspect-[16/8]"}`}>
        {images.slice(0, n >= 5 ? 5 : n >= 3 ? 3 : 1).map((img, i) => (
          <button key={i} type="button" onClick={() => setOpen(i)} aria-label={`Open photo ${i + 1} of ${n} full screen`}
            className={`group relative overflow-hidden bg-stone ${i === 0 && n >= 3 ? "col-span-2 row-span-2" : n >= 5 ? "" : n >= 3 ? "col-span-2" : ""}`}>
            <Photo src={img.url} alt={img.alt} priority={i === 0} width={i === 0 ? 1600 : 800} sizes={i === 0 ? "50vw" : "25vw"}
              className="h-full w-full transition-transform duration-[1.4s] ease-[var(--ease-luxe)] group-hover:scale-[1.03]" />
            {i === (n >= 5 ? 4 : n >= 3 ? 2 : 0) && n > 1 && (
              <span className="absolute bottom-4 right-4 bg-white px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-charcoal">View all {n} photos</span>
            )}
          </button>
        ))}
      </div>

      {open !== null && (
        <div role="dialog" aria-modal="true" aria-label={`${title} — photo ${open + 1} of ${n}`} className="fixed inset-0 z-[80] flex flex-col bg-black/95 text-white"
          onTouchStart={swipe.onTouchStart} onTouchEnd={(e) => swipe.onTouchEnd(e, go)}>
          <div className="flex items-center justify-between px-5 py-4 text-sm">
            <span>{open + 1} / {n}</span>
            <button ref={closeBtn} type="button" onClick={() => setOpen(null)} className="px-3 py-2 text-xs font-semibold uppercase tracking-[0.18em]">Close ✕</button>
          </div>
          <div className="relative flex flex-1 items-center justify-center px-4 pb-6 sm:px-20">
            <Photo key={open} src={images[open].url} alt={images[open].alt} width={2200} className="max-h-full max-w-full !object-contain" />
            {n > 1 && <>
              <button type="button" aria-label="Previous photo" onClick={() => go(-1)} className="absolute left-2 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full border border-white/30 text-2xl hover:bg-white/10 sm:left-6">‹</button>
              <button type="button" aria-label="Next photo" onClick={() => go(1)} className="absolute right-2 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full border border-white/30 text-2xl hover:bg-white/10 sm:right-6">›</button>
            </>}
          </div>
        </div>
      )}
    </>
  );
}
