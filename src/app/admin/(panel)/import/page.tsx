import Link from "next/link";
import { db } from "@/lib/db";
import { AdminTitle, Badge, Card } from "@/components/admin/ui";
import { UploadDropzone } from "@/components/admin/import/UploadDropzone";
import { fmtDateTime } from "@/lib/format";

export const metadata = { title: "Listing Import Center" };

export default async function ImportCenter() {
  const recent = await db()<{ id: string; filename: string; status: string; created_at: Date; total_rows: number; error: string | null }[]>`
    select id, filename, status, created_at, total_rows, error from import_batches order by created_at desc limit 6`;
  return (
    <>
      <AdminTitle title="Listing Import Center" actions={<Link href="/admin/import/history" className="btn-outline">Import history</Link>}>
        Upload your weekly CSV or Excel spreadsheet. Nothing on the website changes until you review the preview and choose “Import and update listings”.
      </AdminTitle>
      <ol className="mb-6 grid grid-cols-2 gap-px bg-line text-xs sm:grid-cols-4 xl:grid-cols-8">
        {["Upload", "Analysis", "Column mapping", "Preview", "Validation", "Import", "Missing properties", "Report"].map((s, i) => (
          <li key={s} className={`px-3 py-2.5 ${i === 0 ? "bg-burgundy text-white" : "bg-white text-ash"}`}><span className="font-semibold">{i + 1}.</span> {s}</li>
        ))}
      </ol>
      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <Card title="Step 1 — Upload spreadsheet"><UploadDropzone /></Card>
        <Card title="Spreadsheet template">
          <p className="text-sm text-charcoal/75">Start from the template so columns map automatically. Common alternative names (List Price, Beds, Baths, Sq Ft, Address, MLS ID…) are recognized too, and your mapping choices are remembered for next week.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <a href="/api/admin/import/template?format=xlsx" className="btn-primary !py-2.5">Download Excel template</a>
            <a href="/api/admin/import/template?format=csv" className="btn-outline !py-2.5">Download CSV template</a>
          </div>
          <ul className="mt-5 list-disc space-y-1.5 pl-5 text-xs text-ash">
            <li>Listings are matched by <strong>MLS number</strong> (preferred) or <strong>listing ID</strong> — keep these stable week to week.</li>
            <li>Blank cells never erase information already on the website.</li>
            <li>Listings missing from a new spreadsheet are flagged for your review — never deleted.</li>
            <li>Photos: put https:// image links in <code>image_urls</code>, separated by <code>|</code>.</li>
            <li>Accepted: .csv and .xlsx up to 10 MB / 5,000 rows. Save legacy .xls files as .xlsx first.</li>
          </ul>
        </Card>
      </div>
      {recent.length > 0 && (
        <Card title="Recent uploads" className="mt-6">
          <ul className="divide-y divide-line">
            {recent.map((b) => (
              <li key={b.id}><Link href={`/admin/import/${b.id}`} className="flex items-center justify-between gap-4 py-3 hover:bg-ivory">
                <span className="text-sm"><strong>{b.filename}</strong> <span className="text-ash">· {b.total_rows} rows · {fmtDateTime(b.created_at)}</span>{b.error && <span className="block text-xs text-burgundy">{b.error}</span>}</span>
                <Badge tone={b.status === "committed" ? "good" : b.status === "failed" ? "bad" : b.status === "draft" ? "warn" : "neutral"}>{b.status === "draft" ? "awaiting review" : b.status.replace("_", " ")}</Badge>
              </Link></li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
