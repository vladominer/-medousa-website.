import Link from "next/link";
import { db } from "@/lib/db";
import { retryNotification, updateInquiry } from "@/app/admin/actions";
import { AdminTitle, Badge } from "./ui";
import { fmtDate, fmtDateTime } from "@/lib/format";

export type InboxKind = "showing" | "seller" | "contact";
const CONF = {
  showing: { table: "showing_requests", title: "Showing Requests", search: "property_address", path: "/admin/showings" },
  seller: { table: "seller_inquiries", title: "Seller Inquiries", search: "property_address", path: "/admin/seller-inquiries" },
  contact: { table: "contact_inquiries", title: "Contact Inquiries", search: "message", path: "/admin/contacts" },
} as const;
const STATUSES = ["new", "contacted", "scheduled", "completed"];

type Row = Record<string, unknown> & { id: string; status: string; notes: string | null; full_name: string; email: string; phone: string | null; created_at: Date; notification_status: string; notification_error: string | null };

export async function Inbox({ kind, sp }: { kind: InboxKind; sp: Record<string, string | undefined> }) {
  const c = CONF[kind];
  const q = sp.q?.trim().slice(0, 100) || null;
  const status = STATUSES.includes(sp.status ?? "") ? sp.status! : null;
  const from = /^\d{4}-\d{2}-\d{2}$/.test(sp.from ?? "") ? sp.from! : null;
  const to = /^\d{4}-\d{2}-\d{2}$/.test(sp.to ?? "") ? sp.to! : null;
  const rows = await db().unsafe<Row[]>(
    `select * from ${c.table}
     where ($1::text is null or ${c.search} ilike '%' || $1 || '%' or full_name ilike '%' || $1 || '%' or email ilike '%' || $1 || '%')
       and ($2::text is null or status = $2)
       and ($3::date is null or created_at >= $3::date)
       and ($4::date is null or created_at < $4::date + 1)
     order by created_at desc limit 500`,
    [q, status, from, to] as never[],
  );
  const qs = new URLSearchParams(Object.entries({ q, status, from, to }).filter(([, v]) => v) as [string, string][]).toString();
  return (
    <>
      <AdminTitle title={c.title} actions={<a href={`/api/admin/export/${kind}${qs ? `?${qs}` : ""}`} className="btn-outline">Export CSV</a>}>
        Private customer records. {kind === "showing" && "Requests are not confirmed appointments — contact the visitor to confirm."}
      </AdminTitle>
      <form className="mb-5 flex flex-wrap items-end gap-2">
        <label><span className="field-label">Search</span><input name="q" defaultValue={q ?? ""} placeholder={kind === "contact" ? "Name, email or message" : "Property, name or email"} className="field !w-72" /></label>
        <label><span className="field-label">Status</span><select name="status" defaultValue={status ?? ""} className="field !w-auto"><option value="">All</option>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></label>
        <label><span className="field-label">From</span><input type="date" name="from" defaultValue={from ?? ""} className="field !w-auto" /></label>
        <label><span className="field-label">To</span><input type="date" name="to" defaultValue={to ?? ""} className="field !w-auto" /></label>
        <button className="btn-outline !py-3">Filter</button>
        {qs && <Link href={c.path} className="px-2 py-3 text-sm underline">Clear</Link>}
      </form>
      <p className="mb-3 text-sm text-ash">{rows.length} record{rows.length === 1 ? "" : "s"}</p>
      <div className="space-y-3">
        {rows.length === 0 && <p className="bg-white px-4 py-12 text-center text-ash">No records match.</p>}
        {rows.map((r) => (
          <details key={r.id} className="group bg-white" open={rows.length <= 3}>
            <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 px-5 py-4 hover:bg-ivory">
              <div className="min-w-0">
                <p className="font-semibold">{r.full_name} <span className="font-normal text-ash">· {r.email}</span></p>
                <p className="truncate text-sm text-ash">
                  {kind === "showing" ? `${r.property_address} — prefers ${fmtDate(r.preferred_date as string, { month: "short", day: "numeric" })} ${r.preferred_time}`
                    : kind === "seller" ? `${r.kind === "valuation" ? "Valuation" : "Consultation"} · ${r.property_address}`
                      : `${r.kind === "consultation" ? "Consultation" : "Inquiry"} · ${String(r.message).slice(0, 90)}`}
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs text-ash">
                {r.notification_status === "failed" && <Badge tone="bad">Email failed</Badge>}
                <Badge tone={r.status === "new" ? "brand" : r.status === "completed" ? "good" : "warn"}>{r.status}</Badge>
                {fmtDateTime(r.created_at)}
              </div>
            </summary>
            <div className="grid gap-6 border-t border-line px-5 py-5 lg:grid-cols-[1.2fr_1fr]">
              <dl className="grid grid-cols-[150px_1fr] gap-x-4 gap-y-2 text-sm">
                {kind === "showing" && <>
                  <dt className="text-ash">Property</dt><dd>{r.listing_uuid ? <Link className="underline" href={`/admin/listings/${r.listing_uuid}`}>{String(r.property_address)}</Link> : String(r.property_address)}</dd>
                  <dt className="text-ash">Listing ID / MLS</dt><dd>{String(r.listing_ref ?? "—")} / {String(r.mls_number ?? "—")}</dd>
                  <dt className="text-ash">Preferred</dt><dd>{fmtDate(r.preferred_date as string, { weekday: "long", month: "long", day: "numeric" })} at {String(r.preferred_time)}</dd>
                  <dt className="text-ash">Alternative</dt><dd>{fmtDate(r.alt_date as string, { weekday: "long", month: "long", day: "numeric" })} at {String(r.alt_time)}</dd>
                </>}
                {kind === "seller" && <>
                  <dt className="text-ash">Type</dt><dd>{r.kind === "valuation" ? "Property valuation inquiry" : "Seller consultation"}</dd>
                  <dt className="text-ash">Property</dt><dd>{String(r.property_address)}</dd>
                  <dt className="text-ash">Property type</dt><dd>{String(r.property_type ?? "—")}</dd>
                  <dt className="text-ash">Timeline</dt><dd>{String(r.timeline ?? "—")}</dd>
                </>}
                {kind === "contact" && <>
                  <dt className="text-ash">Type</dt><dd>{r.kind === "consultation" ? "Consultation request" : "General inquiry"}</dd>
                  <dt className="text-ash">Interested in</dt><dd>{String(r.interest ?? "—")}</dd>
                  <dt className="text-ash">Preferred contact</dt><dd>{String(r.preferred_contact ?? "—")}</dd>
                </>}
                <dt className="text-ash">Email</dt><dd><a className="underline" href={`mailto:${r.email}`}>{r.email}</a></dd>
                <dt className="text-ash">Phone</dt><dd>{r.phone ? <a className="underline" href={`tel:${r.phone}`}>{r.phone}</a> : "—"}</dd>
                <dt className="text-ash">{kind === "contact" ? "Message" : "Comments"}</dt><dd className="whitespace-pre-wrap">{String((kind === "contact" ? r.message : r.comments) ?? "—")}</dd>
                <dt className="text-ash">Submitted</dt><dd>{fmtDateTime(r.created_at)}</dd>
                <dt className="text-ash">Email to info@</dt>
                <dd>{r.notification_status === "sent" ? "Delivered to provider" : <span className="text-burgundy">Failed — {r.notification_error}</span>}
                  {r.notification_status !== "sent" && (
                    <form action={retryNotification} className="mt-1"><input type="hidden" name="kind" value={kind} /><input type="hidden" name="id" value={r.id} /><button className="text-xs underline">Retry email</button></form>
                  )}
                </dd>
              </dl>
              <form action={updateInquiry} className="space-y-3">
                <input type="hidden" name="kind" value={kind} /><input type="hidden" name="id" value={r.id} />
                <fieldset><legend className="field-label">Status</legend>
                  <div className="flex flex-wrap gap-2">{STATUSES.map((s) => (
                    <label key={s} className="flex items-center gap-1.5 border border-line px-3 py-1.5 text-sm has-[:checked]:border-charcoal has-[:checked]:bg-charcoal has-[:checked]:text-white">
                      <input type="radio" name="status" value={s} defaultChecked={r.status === s} className="sr-only" />{s}
                    </label>))}</div>
                </fieldset>
                <label className="block"><span className="field-label">Internal notes (never shown to the customer)</span>
                  <textarea name="notes" rows={4} defaultValue={r.notes ?? ""} className="field" /></label>
                <button className="btn-primary !py-2.5">Save</button>
              </form>
            </div>
          </details>
        ))}
      </div>
    </>
  );
}
