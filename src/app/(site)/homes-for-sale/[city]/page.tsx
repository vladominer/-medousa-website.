import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getInventoryCities, parseSearchParams, searchListings } from "@/lib/listings";
import { Results } from "@/components/site/Results";

type P = { params: Promise<{ city: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Location pages exist only for cities with genuine active inventory. */
async function resolve(slug: string) {
  return (await getInventoryCities()).find((c) => c.slug === slug) ?? null;
}

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const c = await resolve((await params).city);
  if (!c) return { title: "Not found", robots: { index: false } };
  return {
    title: `${c.city}, Michigan Homes for Sale`,
    description: `Browse ${c.count} ${c.city}, Michigan ${c.count === 1 ? "home" : "homes"} for sale with Medousa Developers Realty. ${c.city} MI real estate listings, updated weekly.`,
    alternates: { canonical: `/homes-for-sale/${c.slug}` },
  };
}

export default async function CityPage({ params, searchParams }: P) {
  const c = await resolve((await params).city);
  if (!c) notFound();
  const sp = await searchParams;
  const res = await searchListings({ ...parseSearchParams(sp), city: c.city, status: "any" });
  return (
    <>
      <section className="border-b border-line pt-[76px] lg:pt-[88px]">
        <div className="container-x py-14 sm:py-20">
          <p className="eyebrow">Michigan Real Estate</p>
          <h1 className="mt-3 text-[46px] leading-[1.02] sm:text-[64px]">{c.city}, Michigan Homes for Sale</h1>
          <p className="mt-4 max-w-xl text-charcoal/70">{res.total} {res.total === 1 ? "property" : "properties"} currently available in {c.city} through Medousa Developers Realty.</p>
        </div>
      </section>
      <section className="container-x py-12">
        <Results items={res.items} view="grid" page={res.page} pages={res.pages} baseQuery={sp} basePath={`/homes-for-sale/${c.slug}`} />
      </section>
    </>
  );
}
