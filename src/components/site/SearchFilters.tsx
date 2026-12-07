"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { PROPERTY_TYPES } from "@/lib/constants";

const PRICES = [250000, 400000, 500000, 750000, 1000000, 1500000, 2000000, 3000000, 5000000];
const fmt = (n: number) => (n >= 1e6 ? `$${n / 1e6}M` : `$${n / 1e3}K`);
const FILTER_KEYS = ["q", "minPrice", "maxPrice", "type", "beds", "baths", "minSqft", "maxSqft", "status", "waterfront", "newConstruction", "openHouse", "category"];

export function SearchFilters({ total }: { total: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState(sp.get("q") ?? "");
  useEffect(() => setQ(sp.get("q") ?? ""), [sp]);

  const update = (patch: Record<string, string | null>) => {
    const p = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) (v ? p.set(k, v) : p.delete(k));
    if (!("page" in patch)) p.delete("page");
    start(() => router.push(`${pathname}${p.size ? `?${p}` : ""}`, { scroll: false }));
  };
  const val = (k: string) => sp.get(k) ?? "";
  const activeCount = FILTER_KEYS.filter((k) => sp.get(k)).length;

  const sel = (k: string, label: string, opts: [string, string][], any = "Any") => (
    <label className="block">
      <span className="field-label">{label}</span>
      <select className="field !py-2.5" value={val(k)} onChange={(e) => update({ [k]: e.target.value || null })}>
        <option value="">{any}</option>
        {opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
  const check = (k: string, label: string) => (
    <label className="flex cursor-pointer items-center gap-2.5 text-sm">
      <input type="checkbox" className="h-4 w-4 accent-burgundy" checked={val(k) === "1"} onChange={(e) => update({ [k]: e.target.checked ? "1" : null })} />
      {label}
    </label>
  );

  const panel = (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8">
      {sel("minPrice", "Min price", PRICES.map((p) => [String(p), fmt(p)]), "No min")}
      {sel("maxPrice", "Max price", PRICES.map((p) => [String(p), fmt(p)]), "No max")}
      {sel("type", "Property type", PROPERTY_TYPES.map((t) => [t, t]))}
      {sel("beds", "Bedrooms", [1, 2, 3, 4, 5].map((n) => [String(n), `${n}+`]))}
      {sel("baths", "Bathrooms", [1, 2, 3, 4].map((n) => [String(n), `${n}+`]))}
      {sel("minSqft", "Min sq ft", [1000, 1500, 2000, 3000, 4000, 5000].map((n) => [String(n), n.toLocaleString()]), "No min")}
      {sel("maxSqft", "Max sq ft", [1500, 2000, 3000, 4000, 5000, 7500].map((n) => [String(n), n.toLocaleString()]), "No max")}
      {sel("status", "Status", [["coming_soon", "Coming Soon"], ["pending", "Pending"], ["any", "Active, Coming Soon & Pending"], ["sold", "Sold"]], "Active")}
      <div className="flex flex-wrap gap-x-6 gap-y-3 sm:col-span-2 lg:col-span-4 xl:col-span-8">
        {check("waterfront", "Waterfront")}
        {check("newConstruction", "New construction")}
        {check("openHouse", "Upcoming open house")}
      </div>
    </div>
  );

  return (
    <div className="sticky top-[76px] z-30 border-b border-line bg-ivory/95 backdrop-blur lg:top-[88px]">
      <div className="container-x py-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <form role="search" className="flex flex-1" onSubmit={(e) => { e.preventDefault(); update({ q: q.trim() || null }); }}>
            <label htmlFor="search-q" className="sr-only">City, ZIP code, neighborhood or address</label>
            <input id="search-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="City, ZIP, neighborhood, address or MLS #" className="field flex-1" />
            <button className="btn-primary !px-5">Search</button>
          </form>
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="filters" className="btn-outline !py-3">
              Filters{activeCount ? ` (${activeCount})` : ""}
            </button>
            <label className="sr-only" htmlFor="sort">Sort</label>
            <select id="sort" className="field !w-auto !py-3" value={val("sort") || "newest"} onChange={(e) => update({ sort: e.target.value === "newest" ? null : e.target.value })}>
              <option value="newest">Newest</option>
              <option value="price_asc">Price: low to high</option>
              <option value="price_desc">Price: high to low</option>
              <option value="largest">Largest</option>
            </select>
            <div className="hidden border border-line sm:flex" role="group" aria-label="Layout">
              {(["grid", "list"] as const).map((v) => (
                <button key={v} type="button" aria-pressed={(val("view") || "grid") === v} onClick={() => update({ view: v === "grid" ? null : v, page: val("page") || null })}
                  className={`px-3 py-3 text-xs font-semibold uppercase tracking-widest ${(val("view") || "grid") === v ? "bg-charcoal text-white" : "bg-white"}`}>{v}</button>
              ))}
            </div>
          </div>
        </div>
        <div id="filters" hidden={!open} className="mt-5 border-t border-line pt-5">{panel}</div>
        <div className="mt-3 flex items-center justify-between text-sm">
          <p aria-live="polite" className="text-ash">
            {pending ? "Updating…" : <><span className="font-semibold text-charcoal">{total.toLocaleString()}</span> {total === 1 ? "property" : "properties"}</>}
          </p>
          {activeCount > 0 && (
            <button type="button" className="link-underline text-[12px] font-semibold uppercase tracking-[0.14em]"
              onClick={() => start(() => router.push(pathname, { scroll: false }))}>Clear filters</button>
          )}
        </div>
      </div>
    </div>
  );
}
