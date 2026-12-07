"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import type { AnalysisSummary, RowAnalysis } from "@/lib/import/core";

interface Field { key: string; label: string; essential: boolean; type: string }
interface Row {
  id: string; row_number: number; raw: Record<string, string>; edited: Record<string, string>; excluded: boolean;
  analysis: RowAnalysis | null; outcome: string | null; listing_uuid: string | null;
}
interface Batch {
  id: string; filename: string; status: string; headers: string[]; mapping: Record<string, string>; total_rows: number;
  summary: AnalysisSummary | null; report: { created: number; updated: number; unchanged: number; failed: number; skipped: number; flaggedMissing: number; completedAt: string; durationMs: number } | null;
  error: string | null; committed_at: string | null; rolled_back_at: string | null; canRollback: boolean;
}

const CLASS_STYLE: Record<string, string> = {
  new: "bg-[#e3f1e6] text-[#1d5a2b]", update: "bg-[#e6eef8] text-[#1c4473]", unchanged: "bg-stone text-charcoal",
  duplicate: "bg-[#fbf1d6] text-[#5b4410]", invalid: "bg-burgundy-soft text-burgundy-dark", excluded: "bg-stone text-ash line-through",
};
const CLASS_LABEL: Record<string, string> = { new: "New", update: "Update", unchanged: "Unchanged", duplicate: "Duplicate", invalid: "Invalid", excluded: "Excluded" };

async function call(url: string, method: string, body?: unknown) {
  const r = await fetch(url, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error(j.error ?? `Request failed (${r.status})`);
  return j;
}

function Tile({ label, value, tone, active, onClick }: { label: string; value: number; tone?: string; active?: boolean; onClick?: () => void }) {
  return (
    <button type="button" onClick={onClick} disabled={!onClick}
      className={`bg-white p-4 text-left transition ${active ? "ring-2 ring-charcoal" : onClick ? "hover:shadow-md" : ""}`}>
      <p className="eyebrow">{label}</p>
      <p className={`mt-1 font-serif text-4xl leading-none ${tone ?? ""}`}>{value}</p>
    </button>
  );
}

export function ImportWizard({ batch, rows, fields }: { batch: Batch; rows: Row[]; fields: Field[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [mapping, setMapping] = useState<Record<string, string>>(batch.mapping);
  const [editingMap, setEditingMap] = useState(false);
  const [filter, setFilter] = useState<string>("attention");
  const [page, setPage] = useState(0);
  const [editRow, setEditRow] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const isDraft = batch.status === "draft";
  const s = batch.summary;

  const run = (fn: () => Promise<unknown>) => {
    setError(null);
    start(async () => {
      try {
        await fn();
        router.refresh();
      } catch (e) {
        setError((e as Error).message);
      }
    });
  };

  const fieldLabel = (k: string) => fields.find((f) => f.key === k)?.label ?? k;
  const mappedFields = new Set(Object.values(mapping).filter(Boolean));
  const unmappedEssentials = fields.filter((f) => f.essential && !mappedFields.has(f.key));
  const hasKey = mappedFields.has("mls_number") || mappedFields.has("listing_id");
  const mappingDirty = JSON.stringify(mapping) !== JSON.stringify(batch.mapping);
  const samples = useMemo(() => {
    const out: Record<string, string[]> = {};
    for (const h of batch.headers) out[h] = rows.map((r) => r.raw[h]).filter((v) => v && v.trim()).slice(0, 3);
    return out;
  }, [rows, batch.headers]);

  const filtered = rows.filter((r) => {
    const c = r.analysis?.class;
    if (filter === "all") return true;
    if (filter === "attention") return c === "invalid" || c === "duplicate" || (r.analysis?.warnings.length ?? 0) > 0;
    if (filter === "missingInfo") return r.analysis?.warnings.some((w) => /not provided/.test(w.message));
    return c === filter;
  });
  const PER = 50;
  const pageRows = filtered.slice(page * PER, page * PER + PER);
  const actionable = (s?.new ?? 0) + (s?.update ?? 0);

  // ------------------------------------------------------------------ committed / failed / rolled back
  if (!isDraft) {
    const r = batch.report;
    return (
      <div className="space-y-6">
        {error && <p role="alert" className="bg-burgundy-soft px-4 py-3 text-sm text-burgundy-dark">{error}</p>}
        {batch.status === "failed" && <p className="bg-burgundy-soft px-4 py-3 text-sm text-burgundy-dark"><strong>Import failed.</strong> {batch.error} No listings were changed.</p>}
        {batch.status === "rolled_back" && <p className="bg-[#fbf1d6] px-4 py-3 text-sm text-[#5b4410]">This import was rolled back on {new Date(batch.rolled_back_at!).toLocaleString()}. All listings it changed were restored.</p>}
        {batch.status === "discarded" && <p className="bg-stone px-4 py-3 text-sm">This upload was discarded without importing.</p>}
        {r && (
          <section className="bg-white p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="eyebrow">Step 8 — Import report</p>
                <h2 className="mt-1 text-4xl">Import {batch.status === "rolled_back" ? "rolled back" : "complete"}</h2>
                <p className="mt-1 text-sm text-ash">Completed {new Date(r.completedAt).toLocaleString()} · {(r.durationMs / 1000).toFixed(1)}s</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <a href={`/api/admin/import/${batch.id}/report`} className="btn-primary !py-2.5">Download report (CSV)</a>
                {batch.canRollback && (
                  <button type="button" className="btn-outline !py-2.5" disabled={pending}
                    onClick={() => confirm("Roll back this import? Every listing it created will be removed and every listing it changed restored to its previous values.") && run(() => call(`/api/admin/import/${batch.id}/rollback`, "POST"))}>
                    Roll back this import
                  </button>
                )}
              </div>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-px bg-line sm:grid-cols-3 lg:grid-cols-6">
              <Tile label="New imported" value={r.created} tone="text-[#1d5a2b]" />
              <Tile label="Updated" value={r.updated} tone="text-[#1c4473]" />
              <Tile label="Unchanged" value={r.unchanged} />
              <Tile label="Failed records" value={r.failed} tone={r.failed ? "text-burgundy" : ""} />
              <Tile label="Skipped" value={r.skipped} />
              <Tile label="Flagged inactive" value={r.flaggedMissing} tone={r.flaggedMissing ? "text-burgundy" : ""} />
            </div>
          </section>
        )}
        {r && r.flaggedMissing > 0 && batch.status === "committed" && (
          <section className="border-l-4 border-burgundy bg-white p-6">
            <p className="eyebrow">Step 7 — Missing properties</p>
            <p className="mt-2 text-sm">{r.flaggedMissing} previously active listing{r.flaggedMissing === 1 ? " was" : "s were"} not in this spreadsheet. They remain published and unchanged until you decide.</p>
            <ul className="mt-3 text-sm">{s?.potentiallyInactive.map((m) => <li key={m.id}>· {m.label} <span className="text-ash">({m.key})</span></li>)}</ul>
            <Link href="/admin/listings?review=1" className="btn-primary mt-4 !py-2.5">Review missing listings</Link>
          </section>
        )}
        <RowTable rows={rows} fields={fields} committed />
      </div>
    );
  }

  // ------------------------------------------------------------------ draft: mapping + preview
  return (
    <div className="space-y-6">
      {error && <p role="alert" className="sticky top-0 z-10 bg-burgundy-soft px-4 py-3 text-sm text-burgundy-dark">{error}</p>}

      {/* STEP 2–3: analysis + mapping */}
      <section className="bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="eyebrow">Steps 2–3 — Spreadsheet analysis & column mapping</p>
            <h2 className="mt-1 text-3xl">{batch.headers.length} columns detected · {mappedFields.size} mapped</h2>
            {!hasKey && <p className="mt-2 text-sm text-burgundy">Map an identifier column (MLS Number preferred, or Listing ID) so listings can be matched each week.</p>}
            {unmappedEssentials.length > 0 && <p className="mt-1 text-sm text-[#5b4410]">Not mapped: {unmappedEssentials.map((f) => f.label).join(", ")} — new listings need these.</p>}
          </div>
          {!editingMap && <button type="button" className="btn-outline !py-2.5" onClick={() => setEditingMap(true)}>Review / change mapping</button>}
        </div>
        {editingMap && (
          <div className="mt-6">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead className="border-b border-line text-left text-[11px] uppercase tracking-[0.12em] text-ash">
                  <tr><th className="py-2 pr-4">Spreadsheet column</th><th className="py-2 pr-4">Sample values</th><th className="py-2">Website field</th></tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {batch.headers.map((h) => (
                    <tr key={h}>
                      <td className="py-2.5 pr-4 font-semibold">{h}</td>
                      <td className="max-w-xs truncate py-2.5 pr-4 text-xs text-ash">{samples[h].join(" · ") || "—"}</td>
                      <td className="py-2.5">
                        <select aria-label={`Field for ${h}`} value={mapping[h] ?? ""} onChange={(e) => setMapping({ ...mapping, [h]: e.target.value })}
                          className={`border px-2 py-1.5 text-sm ${mapping[h] ? "border-charcoal" : "border-line text-ash"}`}>
                          <option value="">— Ignore this column —</option>
                          {fields.map((f) => (
                            <option key={f.key} value={f.key} disabled={mappedFields.has(f.key) && mapping[h] !== f.key}>
                              {f.label}{f.essential ? " *" : ""}{mappedFields.has(f.key) && mapping[h] !== f.key ? " (already mapped)" : ""}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              <button type="button" className="btn-primary !py-2.5" disabled={pending || !mappingDirty}
                onClick={() => run(async () => { await call(`/api/admin/import/${batch.id}/mapping`, "POST", { mapping }); setEditingMap(false); })}>
                {pending ? "Re-analyzing…" : "Save mapping & re-analyze"}
              </button>
              <button type="button" className="btn-outline !py-2.5" onClick={() => { setMapping(batch.mapping); setEditingMap(false); }}>Cancel</button>
              <p className="self-center text-xs text-ash">Your choices are remembered for future uploads with the same column names.</p>
            </div>
          </div>
        )}
      </section>

      {/* STEP 4–5: preview + validation */}
      {s && (
        <section className="space-y-4">
          <div>
            <p className="eyebrow">Steps 4–5 — Preview & validation</p>
            <p className="mt-1 text-sm text-ash">Click a total to filter. Invalid records are never published — correct them inline or exclude them.</p>
          </div>
          <div className="grid grid-cols-2 gap-px bg-line sm:grid-cols-4 xl:grid-cols-8">
            <Tile label="Total records" value={s.total} active={filter === "all"} onClick={() => { setFilter("all"); setPage(0); }} />
            <Tile label="New listings" value={s.new} tone="text-[#1d5a2b]" active={filter === "new"} onClick={() => { setFilter("new"); setPage(0); }} />
            <Tile label="To update" value={s.update} tone="text-[#1c4473]" active={filter === "update"} onClick={() => { setFilter("update"); setPage(0); }} />
            <Tile label="Unchanged" value={s.unchanged} active={filter === "unchanged"} onClick={() => { setFilter("unchanged"); setPage(0); }} />
            <Tile label="Duplicates" value={s.duplicate} tone={s.duplicate ? "text-[#8a6410]" : ""} active={filter === "duplicate"} onClick={() => { setFilter("duplicate"); setPage(0); }} />
            <Tile label="Missing info" value={s.missingInfo} active={filter === "missingInfo"} onClick={() => { setFilter("missingInfo"); setPage(0); }} />
            <Tile label="Invalid" value={s.invalid} tone={s.invalid ? "text-burgundy" : ""} active={filter === "invalid"} onClick={() => { setFilter("invalid"); setPage(0); }} />
            <Tile label="Possibly inactive" value={s.potentiallyInactive.length} tone={s.potentiallyInactive.length ? "text-burgundy" : ""} />
          </div>

          {s.potentiallyInactive.length > 0 && (
            <div className="border-l-4 border-[#c9a13b] bg-white px-5 py-4 text-sm">
              <p className="font-semibold">{s.potentiallyInactive.length} active listing{s.potentiallyInactive.length === 1 ? " is" : "s are"} not in this spreadsheet</p>
              <p className="text-ash">They will be flagged for your review after import — not deleted, unpublished or changed.</p>
              <ul className="mt-2 columns-1 text-xs sm:columns-2">{s.potentiallyInactive.slice(0, 20).map((m) => <li key={m.id}>· {m.label} ({m.key})</li>)}</ul>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-ash">Showing:</span>
            {[["attention", "Needs attention"], ["all", "All rows"]].map(([k, l]) => (
              <button key={k} type="button" onClick={() => { setFilter(k); setPage(0); }} className={`px-3 py-1 ${filter === k ? "bg-charcoal text-white" : "bg-white"}`}>{l}</button>
            ))}
            <span className="ml-auto text-xs text-ash">{filtered.length} row(s)</span>
          </div>

          <RowTable rows={pageRows} fields={fields} editRow={editRow} setEditRow={setEditRow} pending={pending}
            onExclude={(r) => run(() => call(`/api/admin/import/${batch.id}/rows/${r.id}`, "PATCH", { excluded: !r.excluded }))}
            onSave={(r, edited) => run(async () => { await call(`/api/admin/import/${batch.id}/rows/${r.id}`, "PATCH", { edited }); setEditRow(null); })} />
          {filtered.length > PER && (
            <div className="flex items-center justify-center gap-3 text-sm">
              <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)} className="btn-outline !px-3 !py-1.5">Previous</button>
              <span>Page {page + 1} of {Math.ceil(filtered.length / PER)}</span>
              <button type="button" disabled={(page + 1) * PER >= filtered.length} onClick={() => setPage(page + 1)} className="btn-outline !px-3 !py-1.5">Next</button>
            </div>
          )}
        </section>
      )}

      {/* STEP 6: import */}
      <section className="sticky bottom-0 z-10 border-t-4 border-burgundy bg-white p-6 shadow-[0_-12px_30px_-20px_rgba(0,0,0,0.3)]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="eyebrow">Step 6 — Import</p>
            <p className="mt-1 text-sm">
              Will create <strong>{s?.new ?? 0}</strong> and update <strong>{s?.update ?? 0}</strong> listing(s).
              {(s?.invalid ?? 0) > 0 && <> <strong className="text-burgundy">{s?.invalid}</strong> invalid row(s) will be skipped and reported.</>}
              {" "}Featured status and blank cells are preserved. The whole import can be rolled back.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-outline" disabled={pending}
              onClick={() => confirm("Discard this upload? Nothing will be imported.") && run(async () => { await call(`/api/admin/import/${batch.id}/discard`, "POST"); router.push("/admin/import"); })}>Discard</button>
            {!confirming ? (
              <button type="button" className="btn-primary" disabled={pending || !hasKey || mappingDirty || actionable === 0} onClick={() => setConfirming(true)}>
                IMPORT AND UPDATE LISTINGS
              </button>
            ) : (
              <button type="button" className="btn-primary animate-pulse" disabled={pending}
                onClick={() => run(async () => { await call(`/api/admin/import/${batch.id}/commit`, "POST"); setConfirming(false); })}>
                {pending ? "Importing…" : `Confirm: import ${actionable} listing change(s)`}
              </button>
            )}
          </div>
        </div>
        {mappingDirty && <p className="mt-2 text-xs text-burgundy">Save your mapping changes before importing.</p>}
        {actionable === 0 && s && <p className="mt-2 text-xs text-ash">There are no new or changed listings to import.</p>}
      </section>
    </div>
  );

  void fieldLabel;
}

function RowTable({
  rows, fields, committed, editRow, setEditRow, onExclude, onSave, pending,
}: {
  rows: Row[]; fields: Field[]; committed?: boolean; editRow?: string | null; setEditRow?: (id: string | null) => void;
  onExclude?: (r: Row) => void; onSave?: (r: Row, edited: Record<string, string>) => void; pending?: boolean;
}) {
  const label = (k: string) => fields.find((f) => f.key === k)?.label ?? k;
  if (!rows.length) return <p className="bg-white px-4 py-10 text-center text-sm text-ash">No rows in this view.</p>;
  return (
    <div className="overflow-x-auto bg-white">
      <table className="w-full min-w-[860px] text-sm">
        <thead className="border-b border-line bg-ivory text-left text-[11px] uppercase tracking-[0.12em] text-ash">
          <tr><th className="px-3 py-2.5">Row</th><th className="px-3 py-2.5">Result</th><th className="px-3 py-2.5">Property</th><th className="px-3 py-2.5">Details</th>{!committed && <th className="px-3 py-2.5" />}</tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r) => {
            const a = r.analysis;
            const cls = a?.class ?? "new";
            const problemFields = [...new Set((a?.errors ?? []).map((e) => e.field).filter((f) => f !== "row"))];
            const editFields = [...new Set([...problemFields, "mls_number", "status", "price", "street_address", "city", "state", "zip_code"])];
            return (
              <tr key={r.id} className="align-top">
                <td className="px-3 py-3 text-ash">{r.row_number}</td>
                <td className="px-3 py-3">
                  <span className={`inline-block px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] ${CLASS_STYLE[cls]}`}>{CLASS_LABEL[cls]}</span>
                  {committed && r.outcome && <span className="mt-1 block text-[11px] text-ash">{r.outcome.replace(/_/g, " ")}</span>}
                </td>
                <td className="px-3 py-3">
                  <p className="font-semibold">{a?.label}</p>
                  <p className="text-xs text-ash">{a?.key?.replace(/^(mls|id):/, (m) => (m === "mls:" ? "MLS " : "ID ")) ?? "no identifier"}</p>
                  {committed && r.listing_uuid && <Link href={`/admin/listings/${r.listing_uuid}`} className="text-xs underline">Open listing</Link>}
                </td>
                <td className="px-3 py-3 text-xs">
                  {a?.errors.map((e, i) => <p key={`e${i}`} className="text-burgundy">✕ {e.field !== "row" && <strong>{label(e.field)}: </strong>}{e.message}</p>)}
                  {a?.changes.length ? <p className="text-[#1c4473]">Changes: {a.changes.map((c) => label(c.field)).join(", ")}</p> : null}
                  {a?.warnings.map((w, i) => <p key={`w${i}`} className="text-[#8a6410]">! {w.field !== "row" && <strong>{label(w.field)}: </strong>}{w.message}</p>)}
                  {editRow === r.id && onSave && (
                    <form className="mt-3 grid gap-2 border border-line bg-ivory p-3 sm:grid-cols-2" onSubmit={(e) => {
                      e.preventDefault();
                      const fd = new FormData(e.currentTarget);
                      const edited: Record<string, string> = {};
                      for (const [k, v] of fd.entries()) edited[k] = String(v);
                      onSave(r, edited);
                    }}>
                      {editFields.map((f) => (
                        <label key={f} className="block"><span className="field-label">{label(f)}</span>
                          <input name={f} defaultValue={r.edited[f] ?? (a?.values as Record<string, unknown> | undefined)?.[f]?.toString() ?? ""} className="field !py-1.5 !text-sm" /></label>
                      ))}
                      <div className="flex gap-2 sm:col-span-2">
                        <button className="btn-primary !px-3 !py-1.5" disabled={pending}>Apply correction</button>
                        <button type="button" className="btn-outline !px-3 !py-1.5" onClick={() => setEditRow?.(null)}>Cancel</button>
                      </div>
                      <p className="text-[11px] text-ash sm:col-span-2">Corrections apply to this import only. Fix the source spreadsheet too so next week’s file is correct.</p>
                    </form>
                  )}
                </td>
                {!committed && (
                  <td className="whitespace-nowrap px-3 py-3 text-xs">
                    {cls !== "duplicate" && <button type="button" className="underline" onClick={() => setEditRow?.(editRow === r.id ? null : r.id)}>Correct</button>}
                    {" · "}
                    <button type="button" className="underline" disabled={pending} onClick={() => onExclude?.(r)}>{r.excluded ? "Include" : "Exclude"}</button>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
