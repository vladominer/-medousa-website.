import type { Metadata } from "next";
import { PageHero } from "@/components/site/Section";
import { ContactForm } from "@/components/forms/ContactForm";
import { getBrokerage, NOTIFY_EMAIL } from "@/lib/settings";

export const metadata: Metadata = {
  title: "Contact Us",
  description: "Contact Medousa Developers Realty about Michigan real estate, or schedule a consultation with our team.",
  alternates: { canonical: "/contact" },
};

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const { type } = await searchParams;
  const b = await getBrokerage();
  const f = b.fields;
  const mapQuery = !f.address.placeholder && f.address.verified ? encodeURIComponent(f.address.value) : null;
  return (
    <>
      <PageHero eyebrow="Contact" title="Let's Talk About What Comes Next.">
        <p>Whether you&apos;re buying, selling or simply exploring, our team is here to help.</p>
      </PageHero>
      <section id="consultation" className="container-x grid gap-16 py-20 lg:grid-cols-[0.8fr_1.2fr]">
        <div>
          <h2 className="text-4xl">{b.name}</h2>
          <p className="mt-1 text-sm text-ash">Real Estate Broker</p>
          <dl className="mt-8 space-y-6">
            <div><dt className="eyebrow">Official email</dt><dd className="mt-1.5 text-lg"><a href={`mailto:${NOTIFY_EMAIL}`} className="link-underline">{NOTIFY_EMAIL}</a></dd></div>
            <div><dt className="eyebrow">Telephone</dt><dd className={`mt-1.5 text-lg ${f.phone.placeholder ? "text-ash" : ""}`}>{f.phone.placeholder ? f.phone.value : <a href={`tel:${f.phone.value.replace(/[^\d+]/g, "")}`}>{f.phone.value}</a>}</dd></div>
            <div><dt className="eyebrow">Brokerage office</dt><dd className={`mt-1.5 text-lg ${f.address.placeholder ? "text-ash" : ""}`}>{f.address.value}</dd></div>
            <div><dt className="eyebrow">Michigan broker license</dt><dd className="mt-1.5">{f.license_number.value}</dd></div>
          </dl>
          {mapQuery ? (
            <iframe title={`Map of ${f.address.value}`} className="mt-10 aspect-[4/3] w-full border border-line grayscale" loading="lazy"
              referrerPolicy="no-referrer" src={`https://www.google.com/maps?q=${mapQuery}&output=embed`} />
          ) : null}
        </div>
        <div className="border border-line bg-white p-6 sm:p-10">
          <ContactForm defaultKind={type === "consultation" ? "consultation" : "contact"} />
        </div>
      </section>
    </>
  );
}
