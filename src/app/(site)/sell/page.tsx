import type { Metadata } from "next";
import { PageHero } from "@/components/site/Section";
import { SellerForm } from "@/components/forms/SellerForm";
import { Photo } from "@/components/Photo";
import { getBrokerage, NOTIFY_EMAIL } from "@/lib/settings";

export const metadata: Metadata = {
  title: "Sell Your Michigan Home",
  description: "Sell your Michigan property with Medousa Developers Realty. Request a seller consultation or a property valuation discussion.",
  alternates: { canonical: "/sell" },
};

const STEPS = [
  ["Consultation", "We begin by listening — your goals, your timeline and what matters most to you in a sale."],
  ["Market perspective", "We review your property and the surrounding market to recommend a positioning and pricing strategy."],
  ["Preparation", "Guidance on presentation, timing and the disclosures Michigan sellers are responsible for completing."],
  ["Presentation", "Considered photography and marketing that present your property to qualified buyers."],
  ["Negotiation", "Clear communication on every offer, with careful advocacy through negotiation."],
  ["Closing", "Coordination with the parties involved through to a well-managed closing."],
];

export default async function SellPage() {
  const b = await getBrokerage();
  return (
    <>
      <PageHero eyebrow="Sell" title="Your Property Deserves the Right Perspective."
        image={<div className="relative hidden aspect-[4/3] overflow-hidden bg-stone lg:block"><Photo src="https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3" alt="An elegantly staged living room" width={1200} className="h-full w-full" /></div>}>
        <p>Selling a home is a significant decision. We bring a thoughtful, personal approach — and a clear plan — to every listing.</p>
      </PageHero>

      <section className="container-x py-24">
        <p className="eyebrow">The Process</p>
        <h2 className="mt-3 text-[40px] leading-[1.05] sm:text-[52px]">How we sell with you</h2>
        <ol className="mt-12 grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-3">
          {STEPS.map(([t, d], i) => (
            <li key={t} className="bg-ivory p-8">
              <span className="font-serif text-5xl text-burgundy">{String(i + 1).padStart(2, "0")}</span>
              <h3 className="mt-4 text-3xl">{t}</h3>
              <p className="mt-3 leading-relaxed text-charcoal/70">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="consultation" className="bg-white">
        <div className="container-x grid gap-14 py-24 lg:grid-cols-[1fr_1.2fr]">
          <div>
            <p className="eyebrow">Seller Consultation</p>
            <h2 className="mt-3 text-[40px] leading-[1.05] sm:text-[52px]">Start the conversation</h2>
            <p className="mt-5 max-w-md leading-relaxed text-charcoal/70">
              Share a few details about your property and we will be in touch to arrange a consultation or valuation discussion.
            </p>
            <div className="mt-8 border-l-2 border-burgundy pl-5 text-sm leading-relaxed text-charcoal/70">
              <p className="font-semibold text-charcoal">About property valuations</p>
              <p className="mt-1">Any value discussion we provide is a broker&apos;s opinion based on market information. It is not an appraisal, and no automated estimate on this website should be treated as one.</p>
            </div>
            <dl className="mt-10 space-y-4 text-sm">
              <div><dt className="eyebrow">Email</dt><dd className="mt-1"><a href={`mailto:${NOTIFY_EMAIL}`} className="link-underline">{NOTIFY_EMAIL}</a></dd></div>
              <div><dt className="eyebrow">Phone</dt><dd className="mt-1">{b.fields.phone.value}</dd></div>
              <div><dt className="eyebrow">Seller disclosures</dt><dd className="mt-1"><a href="/legal/seller-disclosure" className="link-underline">Michigan Seller&apos;s Disclosure Statement</a></dd></div>
            </dl>
          </div>
          <SellerForm />
        </div>
      </section>
    </>
  );
}
