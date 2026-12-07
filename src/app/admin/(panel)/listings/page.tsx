import Link from "next/link";
import { db } from "@/lib/db";
import { AdminTitle, Badge, Table, td } from "@/components/admin/ui";
import { quickUpdateListing } from "../../actions";
import { fmtDateTime, fmtPrice } from "@/lib/format";
import { STATUS_LABEL, type Listing } from "@/lib/listings";

export const metadata = { title: "Listings" };
const STATUSES = Object.keys(STATUS_LABEL) as Listing["status"][];

export default async function AdminListings({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const sql = db();
  const q = sp.q?.trim().slice(0, 100);
  const like = q ? `%${q}%` : null;
  const rows = await sql<(Listing & { cover: string | null })[]>`
    select l.*, (select url from listing_images i where i.listing_id = l.id order by position limit 1) as cover from listings l
    where (${like}::text is null or l.street_address ilike ${like} or l.city ilike ${like} or l.zip_code ilike ${like} or l.mls_number ilike ${like} or l.listing_id ilike ${like})
      and (${sp.status ?? null}::text is null or l.status = ${sp.status ?? null})
      and (${sp.review === "1"} = false or l.review_flag is not null)
      and (${sp.featured === "1"} = false or l.is_featured)
      and (${sp.demo ?? null}::text is null or l.is_demo = ${sp.demo === "1"})
    order by (l.review_flag is not null) desc, l.updated_at desc limit 300`;
  const reviewing = sp.review === "1";
  return (
    <>
      <AdminTitle title={reviewing ? "Listings needing review" : "Listings"} actions={<Link href="/admin/listings/new" className="btn-primary">Add listing</Link>}>
        {reviewing
          ? "These listings were active but missing from the most recent spreadsheet. Nothing has been changed — choose what should happen to each."
          : "Search, edit, feature, publish and change the status of every property."}
      </AdminTitle>
      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Address, city, ZIP, MLS # or listing ID" className="field !w-80" aria-label="Search listings" />
        <select name="status" defaultValue={sp.status ?? ""} className="field !w-auto" aria-label="Status">
          <option value="">All statuses</option>{STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
        </select>
        <select name="demo" defaultValue={sp.demo ?? ""} className="field !w-auto" aria-label="Demo">
          <option value="">Real + demo</option><option value="0">Real listings only</option><option value="1">Demo listings only</option>
        </select>
        {reviewing && <input type="hidden" name="review" value="1" />}
        <button className="btn-outline !py-3">Filter</button>
        <Link href="/admin/listings?review=1" className="btn-outline !py-3">Needs review</Link>
      </form>
      <Table head={["Property", "Price", "Status", "Visibility", "Featured", "Updated", ""]} empty="No listings match.">
        {rows.map((l) => (
          <tr key={l.id} className={l.review_flag ? "bg-[#fffaf0]" : ""}>
            <td className={td}>
              <div className="flex gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {l.cover ? <img src={l.cover.includes("unsplash") ? `${l.cover}?w=120&q=60` : l.cover} alt="" className="h-12 w-16 shrink-0 bg-stone object-cover" /> : <div className="h-12 w-16 shrink-0 bg-stone" />}
                <div>
                  <Link href={`/admin/listings/${l.id}`} className="font-semibold hover:text-burgundy">{l.street_address}</Link>
                  <p className="text-xs text-ash">{l.city}, {l.state} {l.zip_code} · {l.mls_number ? `MLS ${l.mls_number}` : l.listing_id}</p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {l.is_demo && <Badge tone="dark">Demo listing</Badge>}
                    {l.review_flag === "missing_from_import" && <Badge tone="warn">Missing from latest import</Badge>}
                  </div>
                  {l.review_flag && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {[["review-keep", "Keep active"], ["review-inactive", "Mark inactive"], ["review-unpublish", "Unpublish"]].map(([op, label]) => (
                        <form key={op} action={quickUpdateListing}><input type="hidden" name="id" value={l.id} /><input type="hidden" name="op" value={op} />
                          <button className="border border-line bg-white px-2 py-1 text-xs hover:border-charcoal">{label}</button></form>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </td>
            <td className={td}>{fmtPrice(l.price)}</td>
            <td className={td}>
              <form action={quickUpdateListing} className="flex gap-1">
                <input type="hidden" name="id" value={l.id} /><input type="hidden" name="op" value="status" />
                <select name="status" defaultValue={l.status} className="border border-line bg-white px-2 py-1 text-xs" aria-label="Status">
                  {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                </select>
                <button className="border border-line px-2 text-xs hover:border-charcoal">Set</button>
              </form>
            </td>
            <td className={td}>
              <form action={quickUpdateListing}><input type="hidden" name="id" value={l.id} /><input type="hidden" name="op" value="publish" />
                <button title="Toggle">{l.is_published ? <Badge tone="good">Published</Badge> : <Badge>Unpublished</Badge>}</button></form>
            </td>
            <td className={td}>
              <form action={quickUpdateListing}><input type="hidden" name="id" value={l.id} /><input type="hidden" name="op" value="feature" />
                <button aria-label={l.is_featured ? "Unfeature" : "Feature"} className={`text-xl ${l.is_featured ? "text-burgundy" : "text-line hover:text-ash"}`}>★</button></form>
            </td>
            <td className={`${td} text-xs text-ash`}>{fmtDateTime(l.updated_at)}</td>
            <td className={`${td} whitespace-nowrap text-xs`}>
              <Link href={`/admin/listings/${l.id}`} className="underline">Edit</Link>{" · "}
              <Link href={`/property/${l.slug}`} target="_blank" className="underline">Preview ↗</Link>
            </td>
          </tr>
        ))}
      </Table>
    </>
  );
}
