import { requireAdminApi } from "@/lib/auth";
import { getBatch, reportCsv } from "@/lib/import/service";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdminApi(req);
  if (admin instanceof Response) return admin;
  const { id } = await params;
  const [csv, b] = await Promise.all([reportCsv(id), getBatch(id)]);
  if (!csv || !b) return new Response("Not found", { status: 404 });
  return new Response("﻿" + csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="import-report-${b.created_at.toISOString().slice(0, 10)}-${b.filename.replace(/[^\w.-]/g, "_")}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
