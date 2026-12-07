import { notFound } from "next/navigation";
import { getBatch, getBatchRows } from "@/lib/import/service";
import { IMPORT_FIELDS } from "@/lib/import/core";
import { db } from "@/lib/db";
import { AdminTitle } from "@/components/admin/ui";
import { ImportWizard } from "@/components/admin/import/ImportWizard";
import { fmtDateTime } from "@/lib/format";

export const metadata = { title: "Review import" };

export default async function ImportBatch({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const batch = await getBatch(id);
  if (!batch) notFound();
  const rows = await getBatchRows(id);
  const { created_at: _c, ...b } = batch;
  void _c;
  const [{ n: newer }] = await db()<{ n: number }[]>`
    select count(*)::int as n from import_batches where status = 'committed' and id <> ${id} and committed_at > coalesce(${batch.committed_at}, now())`;
  return (
    <>
      <AdminTitle title={batch.filename}>
        Uploaded {fmtDateTime(batch.created_at)} by {batch.created_by} · {batch.total_rows} rows · {batch.file_type.toUpperCase()}
      </AdminTitle>
      <ImportWizard
        batch={{ ...b, committed_at: batch.committed_at?.toISOString() ?? null, rolled_back_at: batch.rolled_back_at?.toISOString() ?? null, canRollback: batch.status === "committed" && newer === 0 }}
        rows={rows.map((r) => ({ id: r.id, row_number: r.row_number, raw: r.raw, edited: r.edited, excluded: r.excluded, analysis: r.analysis, outcome: r.outcome, listing_uuid: r.listing_uuid }))}
        fields={IMPORT_FIELDS.map((f) => ({ key: f.key, label: f.label, essential: "essential" in f ? !!f.essential : false, type: f.type }))}
      />
    </>
  );
}
