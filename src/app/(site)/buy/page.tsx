import type { Metadata } from "next";
import Link from "next/link";
import { PageHero, SectionHeading } from "@/components/site/Section";
import { HeroSearch } from "@/components/site/HeroSearch";
import { PropertyCard } from "@/components/PropertyCard";
import { getLatestListings } from "@/lib/listings";

export const metadata: Metadata = {
  title: "Buy a Home in Michigan",
  description: "Buy a home in Michigan with Medousa Developers Realty. Search homes for sale in Detroit, Birmingham, Troy, Rochester Hills and beyond.",
  alternates: { canonical: "/buy" },
};

const STEPS = [
  ["Define what home means", "We start with how you want to live — location, space, schools, commute and budget."],
  ["Prepare to purchase", "Understand financing options and get pre-approved with a lender of your choice."],
  ["Discover & tour", "Explore listings and request private showings of the homes that resonate."],
  ["Offer & negotiate", "We help you structure a considered offer and advocate for you through negotiation."],
  ["Inspect & close", "Inspections, disclosures, appraisal and closing — coordinated with care."],
];

export default async function BuyPage() {
  const latest = await getLatestListings(3);
  return (
    <>
      <PageHero eyebrow="Buy" title="A More Personal Way to Find Your Home.">
        <p>From your first search to the day you receive the keys, we offer clear guidance and an attentive, thoughtful approach.</p>
      </PageHero>
      <section className="container-x -mt-px py-12"><HeroSearch /></section>
      <section className="container-x py-20">
        <SectionHeading eyebrow="The Journey" title="Buying with Medousa" />
        <ol className="mt-12 grid gap-px bg-line md:grid-cols-5">
          {STEPS.map(([t, d], i) => (
            <li key={t} className="bg-ivory p-7">
              <span className="font-serif text-4xl text-burgundy">{i + 1}</span>
              <h3 className="mt-3 text-2xl leading-tight">{t}</h3>
              <p className="mt-3 text-sm leading-relaxed text-charcoal/70">{d}</p>
            </li>
          ))}
        </ol>
        <div className="mt-10 border-l-2 border-burgundy bg-white p-6 text-sm leading-relaxed text-charcoal/75">
          <p className="font-semibold text-charcoal">Before you share confidential information</p>
          <p className="mt-1">Michigan law requires us to provide a written disclosure regarding real estate agency relationships before you share confidential information about your purchase. <Link href="/legal/agency-disclosure" className="underline">Learn about agency relationships</Link>.</p>
        </div>
      </section>
      {latest.length > 0 && (
        <section className="bg-white"><div className="container-x py-20">
          <div className="flex items-end justify-between gap-6"><SectionHeading eyebrow="Just Listed" title="Recently Added" />
            <Link href="/listings" className="link-underline hidden text-[13px] font-semibold uppercase tracking-[0.14em] sm:block">View all →</Link></div>
          <div className="mt-12 grid gap-x-8 gap-y-14 sm:grid-cols-2 xl:grid-cols-3">{latest.map((l) => <PropertyCard key={l.id} l={l} />)}</div>
        </div></section>
      )}
      <section className="container-x flex flex-col items-start justify-between gap-6 py-20 sm:flex-row sm:items-center">
        <h2 className="text-[40px] leading-tight">Ready to begin your search?</h2>
        <Link href="/contact?type=consultation#consultation" className="btn-primary">Schedule a Consultation</Link>
      </section>
    </>
  );
}
