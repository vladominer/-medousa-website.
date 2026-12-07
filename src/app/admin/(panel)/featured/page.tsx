import Link from "next/link";
import { db } from "@/lib/db";
import { AdminTitle, Badge, Table, td } from "@/components/admin/ui";
import { quickUpdateListing } from "../../actions";
import { fmtPrice } from "@/lib/format";

export const metadata = { title: "Featured properties" };

export default async function Featured() {
  const rows = await db()<{ id: string; street_address: string; city: string; price: number | null; status: string; is_featured: boolean; is_published: boolean; is_demo: boolean }[]>`
    select id, street_address, city, price, status, is_featured, is_published, is_demo from listings
    where status in ('active','coming_soon','pending') order by is_featured desc, updated_at desc`;
  return (
    <>
      <AdminTitle title="Featured properties">
        Featured listings appear in the homepage “Featured Properties” grid (up to six, most recently updated first). Featured status you set here is preserved by weekly imports unless the spreadsheet’s <code>is_featured</code> column contains a value.
      </AdminTitle>
      <Table head={["", "Property", "Price", "Status", "Visibility"]}>
        {rows.map((l) => (
          <tr key={l.id}>
            <td className={td}>
              <form action={quickUpdateListing}><input type="hidden" name="id" value={l.id} /><input type="hidden" name="op" value="feature" />
                <button className={l.is_featured ? "btn-primary !px-3 !py-1.5" : "btn-outline !px-3 !py-1.5"}>{l.is_featured ? "★ Featured" : "Feature"}</button></form>
            </td>
            <td className={td}><Link href={`/admin/listings/${l.id}`} className="font-semibold">{l.street_address}</Link> <span className="text-ash">· {l.city}</span> {l.is_demo && <Badge tone="dark">Demo</Badge>}</td>
            <td className={td}>{fmtPrice(l.price)}</td>
            <td className={td}>{l.status}</td>
            <td className={td}>{l.is_published ? <Badge tone="good">Published</Badge> : <Badge>Unpublished</Badge>}</td>
          </tr>
        ))}
      </Table>
    </>
  );
}
