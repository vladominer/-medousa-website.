import Link from "next/link";
import { db } from "@/lib/db";
import { AdminTitle, Badge, Card, Stat } from "@/components/admin/ui";
import { fmtDateTime } from "@/lib/format";
import { getLaunchChecklist } from "@/lib/compliance";

export const metadata = { title: "Overview" };

export default async function Overview() {
  const sql = db();
  const [[c], recentInq, imports, updated, checklist] = await Promise.all([
    sql<Record<string, number>[]>`select
      count(*) filter (where status = 'active' and is_published)::int as active,
      count(*) filter (where status = 'pending')::int as pending,
      count(*) filter (where status = 'sold')::int as sold,
      count(*) filter (where review_flag is not null)::int as review,
      count(*) filter (where is_demo)::int as demo,
      (select count(*)::int from showing_requests where status = 'new') as new_showings
      from listings`,
    sql<{ kind: string; name: string; subject: string; created_at: Date; status: string; href: string; email_failed: boolean }[]>`
      (select 'Showing' as kind, full_name as name, property_address as subject, created_at, status, '/admin/showings' as href, notification_status = 'failed' as email_failed from showing_requests)
      union all (select 'Seller', full_name, property_address, created_at, status, '/admin/seller-inquiries', notification_status = 'failed' from seller_inquiries)
      union all (select case when kind = 'consultation' then 'Consultation' else 'Contact' end, full_name, left(message, 80), created_at, status, '/admin/contacts', notification_status = 'failed' from contact_inquiries)
      order by created_at desc limit 8`,
    sql<{ id: string; filename: string; status: string; created_at: Date; report: { created: number; updated: number; failed: number } | null }[]>`
      select id, filename, status, created_at, report from import_batches order by created_at desc limit 5`,
    sql<{ id: string; street_address: string; city: string; status: string; updated_at: Date; is_demo: boolean }[]>`
      select id, street_address, city, status, updated_at, is_demo from listings order by updated_at desc limit 6`,
    getLaunchChecklist(),
  ]);
  const remaining = checklist.filter((i) => !i.ok).length;
  return (
    <>
      <AdminTitle title="Overview" actions={<><Link href="/admin/import" className="btn-primary">Upload weekly spreadsheet</Link><Link href="/admin/listings/new" className="btn-outline">Add listing</Link></>} />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        <Stat label="Active listings" value={c.active} href="/admin/listings?status=active" />
        <Stat label="Pending" value={c.pending} href="/admin/listings?status=pending" />
        <Stat label="Sold" value={c.sold} href="/admin/listings?status=sold" />
        <Stat label="New showing requests" value={c.new_showings} href="/admin/showings?status=new" tone="alert" />
        <Stat label="Needs review" value={c.review} href="/admin/listings?review=1" tone="alert" />
        <Stat label="Launch items left" value={remaining} href="/admin/checklist" tone="alert" />
      </div>
      {c.review > 0 && (
        <p className="mt-4 border-l-2 border-burgundy bg-white px-4 py-3 text-sm">
          {c.review} listing{c.review === 1 ? " was" : "s were"} missing from the latest spreadsheet and {c.review === 1 ? "is" : "are"} waiting for your decision.{" "}
          <Link href="/admin/listings?review=1" className="font-semibold underline">Review now</Link>
        </p>
      )}
      <div className="mt-8 grid gap-6 xl:grid-cols-2">
        <Card title="Recent inquiries">
          <ul className="divide-y divide-line">
            {recentInq.length === 0 && <li className="py-6 text-center text-sm text-ash">No inquiries yet.</li>}
            {recentInq.map((r, i) => (
              <li key={i}><Link href={r.href} className="flex items-start justify-between gap-4 py-3 hover:bg-ivory">
                <div className="min-w-0"><p className="text-sm font-semibold">{r.name} <span className="font-normal text-ash">· {r.kind}</span></p><p className="truncate text-sm text-ash">{r.subject}</p></div>
                <div className="shrink-0 text-right text-xs text-ash">{fmtDateTime(r.created_at)}<div className="mt-1 flex justify-end gap-1">{r.email_failed && <Badge tone="bad">Email failed</Badge>}<Badge tone={r.status === "new" ? "brand" : "neutral"}>{r.status}</Badge></div></div>
              </Link></li>
            ))}
          </ul>
        </Card>
        <Card title="Recent imports" actions={<Link href="/admin/import/history" className="text-xs underline">History</Link>}>
          <ul className="divide-y divide-line">
            {imports.length === 0 && <li className="py-6 text-center text-sm text-ash">No spreadsheets imported yet.</li>}
            {imports.map((b) => (
              <li key={b.id}><Link href={`/admin/import/${b.id}`} className="flex items-center justify-between gap-4 py-3 hover:bg-ivory">
                <div><p className="text-sm font-semibold">{b.filename}</p><p className="text-xs text-ash">{fmtDateTime(b.created_at)}{b.report ? ` · ${b.report.created} new · ${b.report.updated} updated · ${b.report.failed} failed` : ""}</p></div>
                <Badge tone={b.status === "committed" ? "good" : b.status === "failed" ? "bad" : b.status === "draft" ? "warn" : "neutral"}>{b.status.replace("_", " ")}</Badge>
              </Link></li>
            ))}
          </ul>
        </Card>
        <Card title="Recently updated properties">
          <ul className="divide-y divide-line">
            {updated.map((l) => (
              <li key={l.id}><Link href={`/admin/listings/${l.id}`} className="flex items-center justify-between py-3 hover:bg-ivory">
                <span className="text-sm">{l.street_address}, {l.city} {l.is_demo && <Badge tone="dark">Demo listing</Badge>}</span>
                <span className="text-xs text-ash">{l.status} · {fmtDateTime(l.updated_at)}</span>
              </Link></li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
