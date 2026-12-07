"use client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { PROPERTY_TYPES } from "@/lib/constants";

const PRICES = [250000, 400000, 500000, 750000, 1000000, 1500000, 2000000, 3000000, 5000000];
const fmt = (n: number) => (n >= 1e6 ? `$${n / 1e6}M` : `$${n / 1e3}K`);

export function HeroSearch() {
  const router = useRouter();
  return (
    <form
      role="search"
      aria-label="Search properties"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const p = new URLSearchParams();
        for (const [k, v] of fd.entries()) if (String(v).trim()) p.set(k, String(v).trim());
        router.push(`/listings${p.size ? `?${p}` : ""}`);
      }}
      className="w-full bg-white p-3 text-charcoal shadow-[0_30px_80px_-30px_rgba(0,0,0,0.45)] sm:p-4"
    >
      <div className="grid grid-cols-2 gap-px bg-line lg:grid-cols-[2fr_1fr_1fr_1.2fr_0.8fr_0.8fr]">
        <label className="col-span-2 bg-white px-4 py-3 lg:col-span-1">
          <span className="field-label">Location</span>
          <input name="q" placeholder="City, ZIP, neighborhood or address" className="w-full bg-transparent text-[15px] outline-none placeholder:text-ash/70" />
        </label>
        <label className="bg-white px-4 py-3">
          <span className="field-label">Min price</span>
          <select name="minPrice" className="w-full bg-transparent text-[15px] outline-none" defaultValue="">
            <option value="">No min</option>
            {PRICES.map((p) => <option key={p} value={p}>{fmt(p)}</option>)}
          </select>
        </label>
        <label className="bg-white px-4 py-3">
          <span className="field-label">Max price</span>
          <select name="maxPrice" className="w-full bg-transparent text-[15px] outline-none" defaultValue="">
            <option value="">No max</option>
            {PRICES.map((p) => <option key={p} value={p}>{fmt(p)}</option>)}
          </select>
        </label>
        <label className="col-span-2 bg-white px-4 py-3 sm:col-span-1 lg:col-span-1">
          <span className="field-label">Property type</span>
          <select name="type" className="w-full bg-transparent text-[15px] outline-none" defaultValue="">
            <option value="">Any type</option>
            {PROPERTY_TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </label>
        <label className="bg-white px-4 py-3">
          <span className="field-label">Beds</span>
          <select name="beds" className="w-full bg-transparent text-[15px] outline-none" defaultValue="">
            <option value="">Any</option>
            {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}+</option>)}
          </select>
        </label>
        <label className="bg-white px-4 py-3">
          <span className="field-label">Baths</span>
          <select name="baths" className="w-full bg-transparent text-[15px] outline-none" defaultValue="">
            <option value="">Any</option>
            {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}+</option>)}
          </select>
        </label>
      </div>
      <div className="mt-3 flex flex-col gap-3 sm:flex-row">
        <button type="submit" className="btn-primary flex-1">Search Properties</button>
        <Link href="/listings" className="btn-outline flex-1 sm:flex-none">Explore All Listings</Link>
      </div>
    </form>
  );
}
