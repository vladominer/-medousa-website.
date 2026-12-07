import { db } from "@/lib/db";
import { requireAdminApi } from "@/lib/auth";
import { audit } from "@/lib/security";
import { toCsv } from "@/lib/import/core";

const CONF = {
  showing: { table: "showing_requests", cols: ["created_at", "status", "property_address", "listing_ref", "mls_number", "full_name", "email", "phone", "preferred_date", "preferred_time", "alt_date", "alt_time", "comments", "notes", "notification_status"], search: "property_address" },
  seller: { table: "seller_inquiries", cols: ["created_at", "status", "kind", "full_name", "email", "phone", "property_address", "property_type", "timeline", "comments", "notes", "notification_status"], search: "property_address" },
  contact: { table: "contact_inquiries", cols: ["created_at", "status", "kind", "full_name", "email", "phone", "interest", "preferred_contact", "message", "notes", "notification_status"], search: "message" },
} as const;

export async function GET(req: Request, { params }: { params: Promise<{ kind: string }> }) {
  const admin = await requireAdminApi(req);
  if (admin instanceof Response) return admin;
  const c = CONF[(await params).kind as keyof typeof CONF];
  if (!c) return new Response("Not found", { status: 404 });
  const sp = new URL(req.url).searchParams;
  const d = (k: string) => (/^\d{4}-\d{2}-\d{2}$/.test(sp.get(k) ?? "") ? sp.get(k) : null);
  const rows = await db().unsafe<Record<string, unknown>[]>(
    `select ${c.cols.join(", ")} from ${c.table}
     where ($1::text is null or ${c.search} ilike '%' || $1 || '%' or full_name ilike '%' || $1 || '%' or email ilike '%' || $1 || '%')
       and ($2::text is null or status = $2) and ($3::date is null or created_at >= $3::date) and ($4::date is null or created_at < $4::date + 1)
     order by created_at desc`,
    [sp.get("q") || null, sp.get("status") || null, d("from"), d("to")] as never[],
  );
  await audit(admin.email, "inquiries.exported", c.table, null, { count: rows.length });
  const csv = toCsv([[...c.cols], ...rows.map((r) => c.cols.map((k) => r[k] as string))]);
  return new Response("﻿" + csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${c.table}-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
