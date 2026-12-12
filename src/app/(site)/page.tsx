import Link from "next/link";
import type { Metadata } from "next";
import { getFeaturedListings, getInventoryCities, getLatestListings, CATEGORIES, type CategoryKey } from "@/lib/listings";
import { getBrokerage, getSiteContent } from "@/lib/settings";
import { organizationLd } from "@/lib/structured";
import { PropertyCard } from "@/components/PropertyCard";
import { HeroSearch } from "@/components/site/HeroSearch";
import { Hero3D } from "@/components/site/Hero3D";
import { Logo3D } from "@/components/site/Logo3D";
import { Photo } from "@/components/Photo";
import { SectionHeading } from "@/components/site/Section";
import { JsonLd } from "@/components/JsonLd";

export const metadata: Metadata = {
  title: { absolute: "Michigan Real Estate & Homes for Sale | Medousa Developers Realty" },
  description:
    "Find a place that feels like home. Explore Michigan homes for sale — from Detroit and Royal Oak to Birmingham, Troy and Rochester Hills — with Medousa Developers Realty.",
  alternates: { canonical: "/" },
};

const CATEGORY_IMAGES: Record<CategoryKey, string> = {
  luxury: "https://images.unsplash.com/photo-1613490493576-7fde63acd811",
  modern: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c",
  waterfront: "https://images.unsplash.com/photo-1512917774080-9991f1c4c750",
  "new-construction": "https://images.unsplash.com/photo-1605276374104-dee2a0ed3cd6",
  investment: "https://images.unsplash.com/photo-1580587771525-78b9dba3b914",
  residential: "https://images.unsplash.com/photo-1570129477492-45c003edd2be",
};

export default async function Home() {
  const [featuredRaw, content, cities, brokerage] = await Promise.all([getFeaturedListings(6), getSiteContent(), getInventoryCities(), getBrokerage()]);
  const featured = featuredRaw.length ? featuredRaw : await getLatestListings(6);

  return (
    <>
      <JsonLd data={organizationLd(brokerage)} />
      {/* HERO — interactive 3D homes, with the photo as the fallback */}
      <Hero3D fallback={<><Photo src={content.hero_image} alt="A refined Michigan home at dusk" priority width={2200} className="h-full w-full scale-[1.02]" /><div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/25 to-black/70" /></>}>
        <div className="max-w-3xl animate-fade-up lg:max-w-2xl xl:max-w-3xl">
          <p className="eyebrow !text-white/80">Medousa Developers Realty · Michigan</p>
          <h1 className="mt-5 text-[52px] leading-[0.98] sm:text-[76px] lg:text-[84px] xl:text-[92px]">Find a Place That Feels Like Home.</h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/85">
            Discover exceptional properties and a more personal approach to real estate with Medousa Developers Realty.
          </p>
        </div>
        <div className="mt-10 animate-fade-up [animation-delay:200ms]">
          <HeroSearch />
        </div>
      </Hero3D>

      {/* FEATURED */}
      <section className="container-x py-24 sm:py-32" aria-labelledby="featured-heading">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end" data-reveal>
          <div className="max-w-2xl">
            <p className="eyebrow">Curated Selection</p>
            <h2 id="featured-heading" className="mt-3 text-[40px] leading-[1.05] sm:text-[52px]">Featured Properties</h2>
          </div>
          <Link href="/listings" className="link-underline self-start text-[13px] font-semibold uppercase tracking-[0.14em] sm:self-auto">View all listings →</Link>
        </div>
        {featured.length ? (
          <div className="mt-12 grid gap-x-8 gap-y-14 sm:grid-cols-2 xl:grid-cols-3">
            {featured.map((l, i) => <PropertyCard key={l.id} l={l} priority={i < 3} />)}
          </div>
        ) : (
          <div className="mt-12 border border-line bg-white p-12 text-center">
            <p className="font-serif text-3xl">New properties are on their way.</p>
            <p className="mt-3 text-ash">Contact our team to learn about upcoming opportunities.</p>
          </div>
        )}
      </section>

      {/* BRAND INTRODUCTION */}
      <section className="bg-white">
        <div className="container-x grid items-center gap-12 py-24 sm:py-32 lg:grid-cols-2 lg:gap-20">
          <div className="relative aspect-[4/5] overflow-hidden bg-stone" data-reveal>
            <div data-parallax="0.12" className="absolute inset-0">
              <Photo src={content.about_image} alt="A light-filled living room" width={1200} sizes="(min-width: 1024px) 50vw, 100vw" className="h-full w-full" />
            </div>
          </div>
          <div data-reveal>
            <p className="eyebrow">Our Approach</p>
            <h2 className="mt-4 text-[44px] leading-[1.03] sm:text-[60px]">Real Estate, With a More Personal Perspective.</h2>
            <div className="mt-8 space-y-5 text-[17px] leading-relaxed text-charcoal/75">
              <p>
                Buying or selling a home is rarely just a transaction. It is a decision about how you want to live, where you want to grow,
                and what comes next.
              </p>
              <p>
                Medousa Developers Realty pairs thoughtful, attentive guidance with modern tools — so every client receives clear
                communication, honest advice and an advisor who listens first.
              </p>
            </div>
            <div className="mt-10 flex flex-wrap gap-4">
              <Link href="/about" className="btn-outline">About Medousa</Link>
              <Link href="/sell" className="btn-primary">Sell With Us</Link>
            </div>
          </div>
        </div>
      </section>

      {/* EXPLORE BY TYPE */}
      <section className="container-x py-24 sm:py-32" aria-labelledby="types-heading">
        <div data-reveal><SectionHeading eyebrow="Explore" title="Explore by Property Type" /></div>
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(Object.keys(CATEGORIES) as CategoryKey[]).map((k) => (
            <Link key={k} href={`/listings?category=${k}&status=any`} data-reveal data-tilt className="group relative block aspect-[5/4] overflow-hidden bg-charcoal text-white">
              <Photo src={CATEGORY_IMAGES[k]} alt="" width={900} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                className="absolute inset-0 h-full w-full opacity-90 transition-transform duration-[1.6s] ease-[var(--ease-luxe)] group-hover:scale-105" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-6">
                <h3 className="text-[32px] leading-none">{CATEGORIES[k].label}</h3>
                <p className="mt-2 max-h-0 overflow-hidden text-sm text-white/80 opacity-0 transition-all duration-500 group-hover:max-h-20 group-hover:opacity-100 group-focus-visible:max-h-20 group-focus-visible:opacity-100">
                  {CATEGORIES[k].blurb}
                </p>
                <span className="mt-3 inline-block text-[11px] font-semibold uppercase tracking-[0.2em]">Explore →</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* COMMUNITIES — generated only from genuine inventory */}
      {cities.length > 0 && (
        <section className="border-t border-line">
          <div className="container-x py-16">
            <p className="eyebrow">Michigan Homes for Sale</p>
            <ul className="mt-5 flex flex-wrap gap-x-8 gap-y-3">
              {cities.map((c) => (
                <li key={c.slug}>
                  <Link href={`/homes-for-sale/${c.slug}`} className="link-underline font-serif text-2xl">
                    {c.city} <span className="font-sans text-xs text-ash">({c.count})</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* CLOSING CTA */}
      <section className="bg-burgundy text-white">
        <div className="container-x grid items-center gap-8 py-16 sm:py-24 lg:grid-cols-[1fr_auto_auto] lg:gap-14">
          <div data-reveal>
            <p className="eyebrow !text-white/70">Begin</p>
            <h2 className="mt-4 max-w-2xl text-[46px] leading-[1.02] sm:text-[68px]">Your Next Chapter Starts Here.</h2>
            <Link href="/contact" className="btn-light mt-10 lg:hidden">Connect With Our Team</Link>
          </div>
          <Logo3D className="order-first w-40 sm:w-52 lg:order-none lg:w-64" />
          <Link href="/contact" className="btn-light hidden lg:inline-flex">Connect With Our Team</Link>
        </div>
      </section>
    </>
  );
}
