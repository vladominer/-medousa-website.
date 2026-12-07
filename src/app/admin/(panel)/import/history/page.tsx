import Link from "next/link";
import { db } from "@/lib/db";
import { AdminTitle, Badge, Table, td } from "@/components/admin/ui";
import { fmtDateTime } from "@/lib/format";
import type { ImportReport } from "@/lib/import/service";

export const metadata = { title: "Import history" };

export default async function History() {
  const [batches, log] = await Promise.all([
    db()<{ id: string; filename: string; status: string; created_at: Date; committed_at: Date | null; rolled_back_at: Date | null; created_by: string | null; total_rows: number; report: ImportReport | null }[]>`
      select id, filename, status, created_at, committed_at, rolled_back_at, created_by, total_rows, report from import_batches order by created_at desc limit 200`,
    db()<{ actor: string | null; action: string; entity_id: string | null; created_at: Date }[]>`
      select actor, action, entity_id, created_at from audit_log where action like 'import.%' order by created_at desc limit 40`,
  ]);
  return (
    <>
      <AdminTitle title="Import history">Every upload is retained, including failed and discarded ones.</AdminTitle>
      <Table head={["File", "Uploaded", "By", "Rows", "New", "Updated", "Unchanged", "Failed", "Flagged", "Status", ""]}>
        {batches.map((b) => (
          <tr key={b.id}>
            <td className={`${td} font-semibold`}>{b.filename}</td>
            <td className={`${td} text-xs`}>{fmtDateTime(b.created_at)}</td>
            <td className={`${td} text-xs`}>{b.created_by}</td>
            <td className={td}>{b.total_rows}</td>
            <td className={td}>{b.report?.created ?? "—"}</td>
            <td className={td}>{b.report?.updated ?? "—"}</td>
            <td className={td}>{b.report?.unchanged ?? "—"}</td>
            <td className={td}>{b.report?.failed ?? "—"}</td>
            <td className={td}>{b.report?.flaggedMissing ?? "—"}</td>
            <td className={td}><Badge tone={b.status === "committed" ? "good" : b.status === "failed" ? "bad" : b.status === "draft" ? "warn" : "neutral"}>{b.status.replace("_", " ")}</Badge></td>
            <td className={`${td} whitespace-nowrap text-xs`}><Link href={`/admin/import/${b.id}`} className="underline">Open</Link> · <a href={`/api/admin/import/${b.id}/report`} className="underline">Report</a></td>
          </tr>
        ))}
      </Table>
      <h2 className="mb-3 mt-10 font-sans text-sm font-semibold uppercase tracking-[0.14em]">Import audit log</h2>
      <ul className="divide-y divide-line bg-white text-sm">
        {log.map((l, i) => <li key={i} className="flex justify-between gap-4 px-4 py-2"><span><code>{l.action}</code> · {l.actor}</span><span className="text-xs text-ash">{fmtDateTime(l.created_at)}</span></li>)}
      </ul>
    </>
  );
}
