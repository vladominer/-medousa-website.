"use client";
import { useEffect, useRef, useState } from "react";
import { imgSrc, imgSrcSet } from "@/lib/format";

/**
 * Property photograph with responsive sources and an elegant branded fallback if the image
 * cannot be loaded (broken link in an imported spreadsheet, offline host, etc.).
 */
export function Photo({
  src, alt, sizes = "100vw", width = 1200, className = "", priority = false,
}: { src: string | null | undefined; alt: string; sizes?: string; width?: number; className?: string; priority?: boolean }) {
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLImageElement>(null);
  // an image can fail before hydration (onError never fires) — detect that on mount
  useEffect(() => {
    const el = ref.current;
    if (el && el.complete && el.naturalWidth === 0) setFailed(true);
  }, [src]);
  if (!src || failed) {
    return (
      <div role="img" aria-label={`${alt} (photo unavailable)`}
        className={`flex items-center justify-center bg-gradient-to-br from-stone via-[#e9e6e1] to-[#d9d4cd] ${className}`}>
        <span className="font-serif text-lg italic text-charcoal/40">Photography coming soon</span>
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      src={imgSrc(src, width)}
      srcSet={imgSrcSet(src)}
      sizes={sizes}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "auto"}
      decoding="async"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}
