import Link from "next/link";
import type { Listing } from "@/lib/listings";
import { PropertyCard } from "../PropertyCard";

export function Results({ items, view, page, pages, baseQuery, basePath = "/listings" }: {
  items: Listing[]; view: string; page: number; pages: number; baseQuery: Record<string, string | string[] | undefined>; basePath?: string;
}) {
  if (!items.length) {
    return (
      <div className="border border-line bg-white px-6 py-20 text-center">
        <p className="font-serif text-4xl">No properties match your search.</p>
        <p className="mx-auto mt-3 max-w-md text-ash">Try widening your price range, removing a filter or searching a nearby community. Our team can also alert you to new opportunities.</p>
        <div className="mt-8 flex justify-center gap-3">
          <Link href={basePath} className="btn-outline">Clear filters</Link>
          <Link href="/contact" className="btn-primary">Contact our team</Link>
        </div>
      </div>
    );
  }
  const href = (p: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(baseQuery)) if (typeof v === "string" && v && k !== "page") q.set(k, v);
    if (p > 1) q.set("page", String(p));
    return `${basePath}${q.size ? `?${q}` : ""}`;
  };
  return (
    <>
      {view === "list" ? (
        <div className="space-y-6">{items.map((l, i) => <PropertyCard key={l.id} l={l} variant="list" priority={i < 2} />)}</div>
      ) : (
        <div className="grid gap-x-8 gap-y-14 sm:grid-cols-2 xl:grid-cols-3">{items.map((l, i) => <PropertyCard key={l.id} l={l} priority={i < 3} />)}</div>
      )}
      {pages > 1 && (
        <nav aria-label="Pagination" className="mt-16 flex items-center justify-center gap-2">
          {page > 1 && <Link href={href(page - 1)} className="btn-outline !px-4 !py-2.5">Previous</Link>}
          {Array.from({ length: pages }, (_, i) => i + 1)
            .filter((p) => p === 1 || p === pages || Math.abs(p - page) <= 2)
            .map((p, i, arr) => (
              <span key={p} className="flex items-center gap-2">
                {i > 0 && p - arr[i - 1] > 1 && <span className="text-ash">…</span>}
                <Link href={href(p)} aria-current={p === page ? "page" : undefined}
                  className={`grid h-10 min-w-10 place-items-center px-2 text-sm ${p === page ? "bg-charcoal text-white" : "border border-line bg-white hover:border-charcoal"}`}>{p}</Link>
              </span>
            ))}
          {page < pages && <Link href={href(page + 1)} className="btn-outline !px-4 !py-2.5">Next</Link>}
        </nav>
      )}
    </>
  );
}
