"use client";
import { useEffect, useState } from "react";

const KEY = "medousa:favorites";
export function readFavorites(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 200) : [];
  } catch {
    return [];
  }
}

/** Saved properties are kept only in the visitor's browser. */
export function FavoriteButton({ id, label, className = "" }: { id: string; label: string; className?: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    setOn(readFavorites().includes(id));
    const sync = () => setOn(readFavorites().includes(id));
    window.addEventListener("medousa:favorites", sync);
    return () => window.removeEventListener("medousa:favorites", sync);
  }, [id]);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? `Remove ${label} from saved properties` : `Save ${label}`}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        const cur = readFavorites();
        const next = cur.includes(id) ? cur.filter((x) => x !== id) : [id, ...cur];
        localStorage.setItem(KEY, JSON.stringify(next));
        window.dispatchEvent(new Event("medousa:favorites"));
      }}
      className={`grid h-10 w-10 place-items-center rounded-full bg-white/90 text-charcoal shadow-sm backdrop-blur transition hover:scale-105 hover:bg-white ${className}`}
    >
      <svg viewBox="0 0 24 24" className={`h-[18px] w-[18px] transition ${on ? "fill-burgundy stroke-burgundy" : "fill-none stroke-current"}`} strokeWidth="1.6">
        <path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 8 3.4 4.5 6.9 4.5c2.1 0 3.6 1.2 5.1 3 1.5-1.8 3-3 5.1-3 3.5 0 5.5 3.5 4.2 6.8-1.8 4.6-9.3 9.2-9.3 9.2Z" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
