import Link from "next/link";
import type { Listing } from "@/lib/listings";
import { STATUS_LABEL } from "@/lib/constants";
import { fmtBaths, fmtNum, fmtPrice } from "@/lib/format";
import { Photo } from "./Photo";
import { FavoriteButton } from "./FavoriteButton";

export function StatusPill({ status, className = "" }: { status: Listing["status"]; className?: string }) {
  const tone =
    status === "active" ? "bg-white text-charcoal" : status === "coming_soon" ? "bg-charcoal text-white" : status === "pending" ? "bg-[#f3e6c8] text-[#5b4410]" : "bg-burgundy text-white";
  return <span className={`inline-block px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.18em] ${tone} ${className}`}>{STATUS_LABEL[status]}</span>;
}

function Facts({ l }: { l: Listing }) {
  const facts = [
    l.bedrooms !== null ? `${fmtBaths(l.bedrooms)} Bd` : null,
    l.bathrooms !== null ? `${fmtBaths(l.bathrooms)} Ba` : null,
    l.square_feet !== null ? `${fmtNum(l.square_feet)} Sq Ft` : null,
  ].filter(Boolean);
  return (
    <p className="flex flex-wrap items-center gap-x-3 text-[13px] text-charcoal/75">
      {facts.length ? facts.map((f, i) => (
        <span key={i} className="flex items-center gap-3">{i > 0 && <span className="h-3 w-px bg-line" aria-hidden />}{f}</span>
      )) : <span className="text-ash">Details not provided</span>}
    </p>
  );
}

export function PropertyCard({ l, variant = "grid", priority = false }: { l: Listing; variant?: "grid" | "list"; priority?: boolean }) {
  const label = `${l.street_address}, ${l.city}`;
  if (variant === "list") {
    return (
      <article className="group relative grid gap-5 border-b border-line pb-6 sm:grid-cols-[minmax(0,340px)_1fr]">
        <Link href={`/property/${l.slug}`} className="relative block aspect-[4/3] overflow-hidden bg-stone">
          <Photo src={l.cover_url} alt={`${label} — exterior`} sizes="(min-width: 640px) 340px, 100vw" width={800} priority={priority}
            className="h-full w-full transition-transform duration-[1.4s] ease-[var(--ease-luxe)] group-hover:scale-[1.04]" />
          <StatusPill status={l.status} className="absolute left-3 top-3" />
          {l.is_demo && <DemoTag />}
        </Link>
        <div className="flex flex-col justify-center gap-2">
          <p className="font-serif text-3xl">{fmtPrice(l.price)}</p>
          <Link href={`/property/${l.slug}`} className="text-[15px] font-semibold text-charcoal hover:text-burgundy">{l.street_address}</Link>
          <p className="text-sm text-ash">{l.city}, {l.state} {l.zip_code}{l.neighborhood ? ` · ${l.neighborhood}` : ""}</p>
          <Facts l={l} />
          {l.description && <p className="mt-1 line-clamp-2 max-w-2xl text-sm leading-relaxed text-charcoal/70">{l.description}</p>}
        </div>
        <FavoriteButton id={l.id} label={label} className="absolute right-3 top-3 sm:left-[292px] sm:right-auto" />
      </article>
    );
  }
  return (
    <article className="group relative" data-reveal>
      <Link href={`/property/${l.slug}`} className="block" aria-label={`${fmtPrice(l.price)} — ${label}`}>
        <div className="relative aspect-[4/3] overflow-hidden bg-stone" data-tilt>
          <Photo src={l.cover_url} alt={`${label} — exterior`} sizes="(min-width: 1280px) 30vw, (min-width: 768px) 45vw, 100vw" width={900} priority={priority}
            className="h-full w-full transition-transform duration-[1.4s] ease-[var(--ease-luxe)] group-hover:scale-[1.045]" />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
          <StatusPill status={l.status} className="absolute left-3 top-3" />
          {l.is_demo && <DemoTag />}
          {(l.open_house_date || l.virtual_tour_url) && (
            <span className="absolute bottom-3 left-3 flex gap-1.5">
              {l.open_house_date && <span className="bg-white/95 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em]">Open house</span>}
              {l.virtual_tour_url && <span className="bg-charcoal/90 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-white">3D tour</span>}
            </span>
          )}
        </div>
        <div className="space-y-1.5 pt-4">
          <p className="font-serif text-[28px] leading-none">{fmtPrice(l.price)}</p>
          <p className="pt-1 text-[15px] font-semibold text-charcoal transition-colors group-hover:text-burgundy">{l.street_address}</p>
          <p className="text-sm text-ash">{l.city}, {l.state} {l.zip_code}</p>
          <Facts l={l} />
        </div>
      </Link>
      <FavoriteButton id={l.id} label={label} className="absolute right-3 top-3" />
    </article>
  );
}

function DemoTag() {
  return (
    <span className="absolute bottom-3 right-3 bg-charcoal/85 px-2 py-1 text-[9px] font-semibold uppercase tracking-[0.18em] text-white" title="Fictional demonstration listing — not actual inventory">
      Demo listing
    </span>
  );
}
