"use client";
import { useState } from "react";
import { parseTour } from "@/lib/tours";
import { Photo } from "@/components/Photo";

/**
 * 3D / video tour. Shows the cover photo with a "Start tour" button first, so the heavy tour player
 * (and the provider's cookies) only load when a visitor asks for it.
 */
export function VirtualTour({ url, poster, title }: { url: string; poster?: string | null; title: string }) {
  const tour = parseTour(url);
  const [on, setOn] = useState(false);
  if (!tour) return null;
  const label = tour.is3d ? "3D tour" : "Video tour";
  return (
    <section id="tour" className="mt-12 scroll-mt-28" aria-labelledby="tour-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="tour-heading" className="text-4xl">{tour.is3d ? "Walk through in 3D" : "Video walk-through"}</h2>
        <a href={tour.url} target="_blank" rel="noopener noreferrer" className="link-underline text-[12px] font-semibold uppercase tracking-[0.14em]">
          Open full screen ↗
        </a>
      </div>
      <div className="relative mt-5 aspect-[16/10] overflow-hidden bg-charcoal">
        {on ? (
          <iframe
            src={tour.embed}
            title={`${label} of ${title}`}
            className="absolute inset-0 h-full w-full"
            allow="fullscreen; xr-spatial-tracking; accelerometer; gyroscope; autoplay"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : (
          <button type="button" onClick={() => setOn(true)} className="group absolute inset-0 block h-full w-full text-white" aria-label={`Start the ${label.toLowerCase()} of ${title}`}>
            {poster && <Photo src={poster} alt="" width={1400} className="absolute inset-0 h-full w-full opacity-80 transition-transform duration-[1.4s] group-hover:scale-[1.03]" />}
            <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-black/10" />
            <span className="relative flex h-full flex-col items-center justify-center gap-5">
              <span className="cube-spin grid h-20 w-20 place-items-center rounded-full border border-white/60 bg-white/10 backdrop-blur-sm transition group-hover:bg-burgundy group-hover:border-burgundy">
                <svg viewBox="0 0 24 24" className="h-9 w-9" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
                  <path d="M12 2.8 20 7.4v9.2L12 21.2 4 16.6V7.4L12 2.8Z" /><path d="M4 7.4 12 12l8-4.6M12 12v9.2" />
                </svg>
              </span>
              <span className="text-[13px] font-semibold uppercase tracking-[0.2em]">Start {label}</span>
              <span className="text-xs text-white/70">Powered by {tour.provider}</span>
            </span>
          </button>
        )}
      </div>
    </section>
  );
}
