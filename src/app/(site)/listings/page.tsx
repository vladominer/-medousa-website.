import type { Metadata } from "next";
import { Suspense } from "react";
import { parseSearchParams, searchListings, CATEGORIES, type CategoryKey } from "@/lib/listings";
import { SearchFilters } from "@/components/site/SearchFilters";
import { Results } from "@/components/site/Results";

type SP = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const sp = await searchParams;
  const cat = CATEGORIES[sp.category as CategoryKey];
  const title = cat ? `${cat.label} for Sale in Michigan` : "Michigan Homes for Sale — Our Listings";
  return {
    title,
    description: "Search Michigan homes for sale by city, ZIP code, neighborhood, price, bedrooms, bathrooms and more with Medousa Developers Realty.",
    alternates: { canonical: "/listings" },
    // filtered permutations shouldn't be indexed as separate pages
    robots: Object.keys(sp).length ? { index: false, follow: true } : undefined,
  };
}

export default async function ListingsPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const p = parseSearchParams(sp);
  const res = await searchListings(p);
  const cat = CATEGORIES[sp.category as CategoryKey];
  return (
    <>
      <section className="bg-ivory pt-[76px] lg:pt-[88px]">
        <div className="container-x pb-8 pt-12 sm:pt-16">
          <p className="eyebrow">Our Listings</p>
          <h1 className="mt-3 text-[44px] leading-[1.03] sm:text-[60px]">{cat ? cat.label : "Michigan Homes for Sale"}</h1>
          <p className="mt-3 max-w-xl text-charcoal/70">{cat ? cat.blurb : "Explore properties represented by Medousa Developers Realty."}</p>
        </div>
      </section>
      <Suspense>
        <SearchFilters total={res.total} />
      </Suspense>
      <section className="container-x py-12">
        <Results items={res.items} view={typeof sp.view === "string" ? sp.view : "grid"} page={res.page} pages={res.pages} baseQuery={sp} />
        <p className="mt-16 text-xs leading-relaxed text-ash">
          Only active listings are shown by default. Information is believed reliable but not guaranteed and should be independently verified.
        </p>
      </section>
    </>
  );
}
