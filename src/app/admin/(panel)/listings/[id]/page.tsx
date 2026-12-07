import Link from "next/link";
import { notFound } from "next/navigation";
import { getListingById } from "@/lib/listings";
import { AdminTitle, Badge, Card } from "@/components/admin/ui";
import { ListingForm } from "@/components/admin/ListingForm";
import { PhotoManager } from "@/components/admin/PhotoManager";
import { fmtDateTime } from "@/lib/format";

export const metadata = { title: "Edit listing" };

export default async function EditListing({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  const l = await getListingById((await params).id);
  if (!l) notFound();
  const { created } = await searchParams;
  return (
    <>
      <AdminTitle title={l.street_address} actions={<Link href={`/property/${l.slug}`} target="_blank" className="btn-outline">Preview page ↗</Link>}>
        <span className="flex flex-wrap items-center gap-2">
          {l.city}, {l.state} {l.zip_code} · /property/{l.slug}
          {l.is_demo && <Badge tone="dark">Demo listing</Badge>}
          {l.review_flag && <Badge tone="warn">Missing from latest import</Badge>}
        </span>
        <span className="mt-1 block text-xs">Last import: {l.last_imported_at ? fmtDateTime(l.last_imported_at) : "never (created manually)"} · Updated {fmtDateTime(l.updated_at)}</span>
      </AdminTitle>
      {created && <p className="mb-4 bg-[#e3f1e6] px-4 py-3 text-sm text-[#1d5a2b]">Listing created. Add photos below.</p>}
      <div className="grid gap-6 2xl:grid-cols-[1.4fr_1fr]">
        <Card title="Listing details">
          <p className="mb-5 text-xs text-ash">Note: the next weekly import will overwrite any field the spreadsheet provides for this listing (matched by MLS number / listing ID). Blank spreadsheet cells never overwrite your edits.</p>
          <ListingForm l={l} />
        </Card>
        <Card title="Photographs"><PhotoManager listingId={l.id} images={l.images} /></Card>
      </div>
    </>
  );
}
