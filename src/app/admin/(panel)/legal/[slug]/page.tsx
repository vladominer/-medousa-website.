import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { AdminTitle, Card } from "@/components/admin/ui";
import { ActionForm } from "@/components/admin/ActionForm";
import { saveLegalDoc } from "../../../actions";
import { fmtDateTime } from "@/lib/format";

export const metadata = { title: "Edit disclosure" };

export default async function EditLegal({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [d] = await db()<{ slug: string; title: string; summary: string | null; body: string; file_id: string | null; filename: string | null; reviewed_broker: boolean; reviewed_counsel: boolean; reviewed_by: string | null; reviewed_at: Date | null }[]>`
    select d.*, f.filename from legal_documents d left join files f on f.id = d.file_id where d.slug = ${slug}`;
  if (!d) notFound();
  return (
    <>
      <AdminTitle title={d.title} actions={<Link href={`/legal/${d.slug}`} target="_blank" className="btn-outline">View public page ↗</Link>}>
        Formatting: blank line between paragraphs · <code>## Heading</code> · <code>- list item</code> · <code>**bold**</code> · <code>[link](https://…)</code> · <code>&gt; note</code>.
        Bracketed text like <code>[Insert …]</code> marks content that must be completed before launch.
      </AdminTitle>
      <Card>
        <ActionForm action={saveLegalDoc} submit="Save document">
          <input type="hidden" name="slug" value={d.slug} />
          <div className="grid gap-5">
            <label><span className="field-label">Title</span><input name="title" defaultValue={d.title} className="field" /></label>
            <label><span className="field-label">Summary</span><input name="summary" defaultValue={d.summary ?? ""} className="field" /></label>
            <label><span className="field-label">Body</span><textarea name="body" rows={24} defaultValue={d.body} className="field font-mono !text-[13px]" /></label>
            <div className="border border-line p-4">
              <p className="field-label">Official form (PDF, 10 MB max)</p>
              {d.file_id ? <p className="mb-2 text-sm">Current file: <a className="underline" href={`/files/${d.file_id}`}>{d.filename}</a> <label className="ml-4 text-xs"><input type="checkbox" name="remove_file" /> Remove</label></p> : <p className="mb-2 text-sm text-ash">No file uploaded.</p>}
              <input type="file" name="file" accept="application/pdf" className="field" />
            </div>
            <fieldset className="border border-line p-4">
              <legend className="field-label px-1">Legal review</legend>
              <div className="flex flex-wrap gap-6">
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="reviewed_broker" defaultChecked={d.reviewed_broker} className="h-4 w-4 accent-burgundy" />Reviewed by supervising Michigan broker</label>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="reviewed_counsel" defaultChecked={d.reviewed_counsel} className="h-4 w-4 accent-burgundy" />Reviewed by Michigan real estate counsel</label>
              </div>
              <label className="mt-4 block max-w-md"><span className="field-label">Reviewed by</span><input name="reviewed_by" defaultValue={d.reviewed_by ?? ""} className="field" /></label>
              {d.reviewed_at && <p className="mt-2 text-xs text-ash">Last review recorded {fmtDateTime(d.reviewed_at)}</p>}
            </fieldset>
          </div>
        </ActionForm>
      </Card>
    </>
  );
}
