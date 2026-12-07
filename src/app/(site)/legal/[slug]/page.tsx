import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { db } from "@/lib/db";
import { Markdown } from "@/components/Markdown";
import { EqualHousingIcon } from "@/components/EqualHousing";
import { getBrokerage } from "@/lib/settings";
import { fmtDate } from "@/lib/format";

type Doc = { slug: string; title: string; summary: string | null; body: string; file_id: string | null; filename: string | null; reviewed_broker: boolean; reviewed_counsel: boolean; updated_at: Date };
const load = cache(async (slug: string) => {
  const [d] = await db()<Doc[]>`select d.*, f.filename from legal_documents d left join files f on f.id = d.file_id where d.slug = ${slug}`;
  return d ?? null;
});

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const d = await load((await params).slug);
  return d ? { title: d.title, description: d.summary ?? undefined, alternates: { canonical: `/legal/${d.slug}` } } : { title: "Not found" };
}

export default async function LegalDoc({ params }: { params: Promise<{ slug: string }> }) {
  const d = await load((await params).slug);
  if (!d) notFound();
  const b = await getBrokerage();
  const reviewed = d.reviewed_broker && d.reviewed_counsel;
  return (
    <article className="pt-[76px] lg:pt-[88px]">
      <div className="container-x max-w-4xl py-14 sm:py-20">
        <Link href="/legal" className="eyebrow hover:text-charcoal">← Disclosures</Link>
        <h1 className="mt-4 text-[42px] leading-[1.04] sm:text-[56px]">{d.title}</h1>
        {d.slug === "fair-housing" && <EqualHousingIcon className="mt-6 h-14 w-14 text-charcoal" />}
        {!reviewed && <p className="mt-6 inline-block bg-[#f3e6c8] px-3 py-1.5 text-xs font-semibold text-[#5b4410]">Draft — pending review by supervising broker and Michigan counsel</p>}
        <div className="mt-10"><Markdown text={d.body} /></div>
        {d.file_id ? (
          <a href={`/files/${d.file_id}`} className="btn-primary mt-8" download>Download official form{d.filename ? ` (${d.filename})` : ""}</a>
        ) : (["agency-disclosure", "seller-disclosure"].includes(d.slug) && (
          <p className="mt-8 border border-line bg-white px-5 py-4 text-sm text-ash">The official form will be available for download here once it has been uploaded by the brokerage. In the meantime, contact us and we will provide it.</p>
        ))}
        <p className="mt-12 border-t border-line pt-6 text-xs text-ash">{b.name} · Real Estate Broker · Last updated {fmtDate(d.updated_at)}</p>
      </div>
    </article>
  );
}
