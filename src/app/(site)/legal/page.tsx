import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { PageHero } from "@/components/site/Section";

export const metadata: Metadata = { title: "Disclosures & Policies", description: "Michigan real estate disclosures, fair housing and website policies for Medousa Developers Realty.", alternates: { canonical: "/legal" } };

export default async function LegalIndex() {
  const docs = await db()<{ slug: string; title: string; summary: string | null }[]>`select slug, title, summary from legal_documents order by sort_order`;
  return (
    <>
      <PageHero eyebrow="Disclosures" title="Disclosures & Policies" />
      <section className="container-x py-16">
        <ul className="grid gap-px bg-line md:grid-cols-2">
          {docs.map((d) => (
            <li key={d.slug} className="bg-ivory">
              <Link href={`/legal/${d.slug}`} className="group block h-full p-8 transition hover:bg-white">
                <h2 className="text-3xl leading-tight group-hover:text-burgundy">{d.title}</h2>
                {d.summary && <p className="mt-3 text-sm leading-relaxed text-charcoal/70">{d.summary}</p>}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
