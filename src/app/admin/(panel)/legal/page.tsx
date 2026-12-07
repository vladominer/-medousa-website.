import Link from "next/link";
import { db } from "@/lib/db";
import { AdminTitle, Badge, Table, td } from "@/components/admin/ui";
import { fmtDateTime } from "@/lib/format";

export const metadata = { title: "Legal disclosures" };

export default async function LegalAdmin() {
  const docs = await db()<{ slug: string; title: string; reviewed_broker: boolean; reviewed_counsel: boolean; file_id: string | null; updated_at: Date; body: string }[]>`
    select slug, title, reviewed_broker, reviewed_counsel, file_id, updated_at, body from legal_documents order by sort_order`;
  return (
    <>
      <AdminTitle title="Legal Disclosures">
        All statutory language, disclosure forms and policies must be reviewed by the supervising Michigan broker and qualified Michigan real estate counsel before launch.
        Upload the official MCL 339.2517 agency disclosure and MCL 565.957 Seller’s Disclosure Statement forms — do not substitute invented versions.
      </AdminTitle>
      <Table head={["Document", "Broker review", "Counsel review", "Official file", "Placeholders", "Updated"]}>
        {docs.map((d) => (
          <tr key={d.slug}>
            <td className={td}><Link href={`/admin/legal/${d.slug}`} className="font-semibold hover:text-burgundy">{d.title}</Link><p className="text-xs text-ash">/legal/{d.slug}</p></td>
            <td className={td}>{d.reviewed_broker ? <Badge tone="good">Reviewed</Badge> : <Badge tone="warn">Pending</Badge>}</td>
            <td className={td}>{d.reviewed_counsel ? <Badge tone="good">Reviewed</Badge> : <Badge tone="warn">Pending</Badge>}</td>
            <td className={td}>{d.file_id ? <Badge tone="good">Uploaded</Badge> : ["agency-disclosure", "seller-disclosure"].includes(d.slug) ? <Badge tone="bad">Required</Badge> : "—"}</td>
            <td className={td}>{/\[[^\]]*\]/.test(d.body) ? <Badge tone="bad">Contains [ ]</Badge> : <Badge tone="good">None</Badge>}</td>
            <td className={`${td} text-xs text-ash`}>{fmtDateTime(d.updated_at)}</td>
          </tr>
        ))}
      </Table>
    </>
  );
}
