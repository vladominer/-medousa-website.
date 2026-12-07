import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/site/Section";
import { Photo } from "@/components/Photo";
import { Markdown } from "@/components/Markdown";
import { getBrokerage, getSiteContent, isPlaceholder } from "@/lib/settings";

export const metadata: Metadata = {
  title: "About Us",
  description: "Medousa Developers Realty is a modern Michigan real estate brokerage focused on helping clients discover properties and real estate opportunities.",
  alternates: { canonical: "/about" },
};

function Block({ eyebrow, title, text }: { eyebrow: string; title: string; text: string }) {
  return (
    <div className="grid gap-6 border-t border-line py-14 lg:grid-cols-[0.8fr_1.2fr]">
      <div><p className="eyebrow">{eyebrow}</p><h2 className="mt-3 text-[38px] leading-[1.05]">{title}</h2></div>
      <Markdown text={text} className="prose-legal text-[17px]" />
    </div>
  );
}

export default async function AboutPage() {
  const [c, b] = await Promise.all([getSiteContent(), getBrokerage()]);
  const agents = b.agents.filter((a) => a.name);
  return (
    <>
      <PageHero eyebrow="About Us" title="Built Around People. Focused on Possibilities."
        image={<div className="relative hidden aspect-[4/5] max-h-[560px] overflow-hidden bg-stone lg:block"><Photo src={c.about_image} alt="A refined, light-filled interior" width={1200} className="h-full w-full" /></div>}>
        <p>Medousa Developers Realty is a modern real estate brokerage focused on helping clients discover properties and real estate opportunities across Michigan.</p>
      </PageHero>
      <section className="container-x py-10">
        <Block eyebrow="Our Story" title="Who we are" text={c.company_story} />
        <Block eyebrow="Philosophy" title="How we work" text={c.philosophy} />
        <Block eyebrow="Leadership" title="Leadership" text={c.leadership} />
        <div className="grid gap-6 border-t border-line py-14 lg:grid-cols-[0.8fr_1.2fr]">
          <div><p className="eyebrow">Our Team</p><h2 className="mt-3 text-[38px] leading-[1.05]">Agents</h2></div>
          <div>
            {/* Broker identification shown with equal or greater prominence than agents (MCL 339.2512e) */}
            <p className="text-xl font-semibold">{b.name}, Real Estate Broker</p>
            <p className="mt-1 text-sm text-ash">Supervising Broker: {b.fields.supervising_broker.value} · Michigan Broker License {b.fields.license_number.value}</p>
            <ul className="mt-6 grid gap-4 sm:grid-cols-2">
              {agents.map((a, i) => (
                <li key={i} className="border border-line bg-white p-5">
                  <p className="text-base font-semibold">{a.name}</p>
                  <p className="text-sm text-ash">{a.title || "Real Estate Salesperson"}{isPlaceholder(a.license) ? ` · License ${a.license}` : ` · Michigan License ${a.license}`}</p>
                  <p className="mt-1 text-xs text-ash">Affiliated with {b.name}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <Block eyebrow="Service Areas" title="Where we work" text={c.service_areas.split("\n").filter(Boolean).map((l) => `- ${l.replace(/^- /, "")}`).join("\n")} />
        <Block eyebrow="Credentials" title="Professional credentials" text={c.credentials} />
      </section>
      <section className="bg-burgundy text-white">
        <div className="container-x flex flex-col justify-between gap-8 py-20 lg:flex-row lg:items-end">
          <h2 className="max-w-xl text-[44px] leading-[1.03] sm:text-[56px]">Let&apos;s find what&apos;s possible, together.</h2>
          <Link href="/contact" className="btn-light">Connect With Our Team</Link>
        </div>
      </section>
    </>
  );
}
