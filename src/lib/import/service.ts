import "server-only";
import type postgres from "postgres";
import { db } from "../db";
import { audit } from "../security";
import { sendImportFailureNotification } from "../email";
import { listingSlugBase } from "../listings";
import {
  analyzeRows, applyMapping, suggestMapping, toCsv, validateMapping,
  type AnalysisSummary, type ExistingListing, type ImportField, type ListingValues, type Mapping, type RowAnalysis,
} from "./core";
import { ImportFileError, parseSpreadsheet } from "./parse";

/** Listing columns restored by rollback (everything except id / created_at). */
const RESTORABLE_COLUMNS = [
  "listing_id", "mls_number", "slug", "status", "price", "street_address", "city", "state", "zip_code", "neighborhood",
  "property_type", "bedrooms", "bathrooms", "square_feet", "lot_size", "year_built", "annual_taxes", "description",
  "features", "virtual_tour_url", "latitude", "longitude", "waterfront", "new_construction", "is_featured", "is_published", "is_demo",
  "listing_date", "open_house_date", "open_house_time", "review_flag", "review_batch_id", "last_import_batch_id",
  "last_imported_at", "updated_at",
];

/** Spreadsheet fields that map 1:1 onto listing columns (image_urls is handled separately). */
const DIRECT_FIELDS: ImportField[] = [
  "listing_id", "mls_number", "status", "price", "street_address", "city", "state", "zip_code", "neighborhood",
  "property_type", "bedrooms", "bathrooms", "square_feet", "lot_size", "year_built", "annual_taxes", "description",
  "features", "virtual_tour_url", "latitude", "longitude", "is_featured", "listing_date", "open_house_date", "open_house_time",
  "waterfront", "new_construction",
];

type Sql = postgres.Sql | postgres.TransactionSql;

export interface BatchRow {
  id: string;
  filename: string;
  file_type: string;
  file_size: number;
  status: string;
  headers: string[];
  mapping: Mapping;
  total_rows: number;
  summary: AnalysisSummary | null;
  report: ImportReport | null;
  error: string | null;
  created_by: string | null;
  created_at: Date;
  committed_at: Date | null;
  rolled_back_at: Date | null;
}

export interface ImportReport {
  created: number;
  updated: number;
  unchanged: number;
  failed: number;
  skipped: number;
  flaggedMissing: number;
  completedAt: string;
  durationMs: number;
}

async function loadExisting(sql: Sql): Promise<ExistingListing[]> {
  const rows = await sql<
    (Omit<ExistingListing, "values"> & Record<string, unknown> & { import_images: string[] | null })[]
  >`
    select l.*, (select array_agg(url order by position, created_at) from listing_images i
                 where i.listing_id = l.id and i.source = 'import') as import_images
    from listings l`;
  return rows.map((r) => {
    const values: Partial<ListingValues> = {};
    for (const f of DIRECT_FIELDS) {
      const v = r[f];
      if (v !== null && v !== undefined) (values as Record<string, unknown>)[f] = v;
    }
    if (r.import_images?.length) values.image_urls = r.import_images;
    return {
      id: r.id as string,
      listing_id: r.listing_id as string | null,
      mls_number: r.mls_number as string | null,
      status: r.status as string,
      is_demo: r.is_demo as boolean,
      street_address: r.street_address as string,
      city: r.city as string,
      values,
    };
  });
}

export async function getColumnMemory(): Promise<Record<string, string>> {
  const rows = await db()<{ header_norm: string; field: string }[]>`select header_norm, field from import_column_memory`;
  return Object.fromEntries(rows.map((r) => [r.header_norm, r.field]));
}

/** STEP 1+2: store an uploaded spreadsheet as a draft batch and suggest a column mapping. */
export async function createBatch(filename: string, buf: Buffer, actor: string): Promise<{ id: string } | { error: string }> {
  const sql = db();
  const safeName = filename.replace(/[^\w.\- ()]/g, "_").slice(0, 120) || "upload";
  let parsed;
  try {
    parsed = await parseSpreadsheet(safeName, buf);
  } catch (e) {
    const message = e instanceof ImportFileError ? e.message : `Unexpected error reading file: ${(e as Error).message}`;
    const [b] = await sql<{ id: string }[]>`
      insert into import_batches (filename, file_type, file_size, status, error, created_by)
      values (${safeName}, ${safeName.split(".").pop() ?? "?"}, ${buf.length}, 'failed', ${message}, ${actor}) returning id`;
    await sql`insert into import_errors (batch_id, message) values (${b.id}, ${message})`;
    await audit(actor, "import.upload_failed", "import_batch", b.id, { filename: safeName, message });
    return { error: message };
  }
  const memory = await getColumnMemory();
  const mapping = suggestMapping(parsed.headers, memory);
  const id = await sql.begin(async (tx) => {
    const [b] = await tx<{ id: string }[]>`
      insert into import_batches (filename, file_type, file_size, headers, mapping, total_rows, created_by)
      values (${safeName}, ${parsed.fileType}, ${buf.length}, ${tx.json(parsed.headers)}, ${tx.json(mapping)}, ${parsed.rows.length}, ${actor})
      returning id`;
    const CHUNK = 500;
    for (let i = 0; i < parsed.rows.length; i += CHUNK) {
      const chunk = parsed.rows.slice(i, i + CHUNK).map((raw, j) => ({ batch_id: b.id, row_number: i + j + 2, raw: tx.json(raw) }));
      await tx`insert into import_rows ${tx(chunk, "batch_id", "row_number", "raw")}`;
    }
    return b.id;
  });
  await audit(actor, "import.uploaded", "import_batch", id, { filename: safeName, rows: parsed.rows.length, type: parsed.fileType });
  await analyzeBatch(id);
  return { id };
}

export async function getBatch(id: string): Promise<BatchRow | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [b] = await db()<BatchRow[]>`select * from import_batches where id = ${id}`;
  return b ?? null;
}

interface StoredRow {
  id: string;
  row_number: number;
  raw: Record<string, string>;
  edited: Record<string, string>;
  excluded: boolean;
  analysis: RowAnalysis | null;
  outcome: string | null;
  listing_uuid: string | null;
}

export async function getBatchRows(id: string): Promise<StoredRow[]> {
  return [...(await db()<StoredRow[]>`select * from import_rows where batch_id = ${id} order by row_number`)];
}

async function runAnalysis(sql: Sql, batch: BatchRow) {
  const rows = await sql<StoredRow[]>`select * from import_rows where batch_id = ${batch.id} order by row_number`;
  const existing = await loadExisting(sql);
  const result = analyzeRows(
    rows.map((r) => ({ mapped: applyMapping(r.raw, batch.mapping, r.edited), excluded: r.excluded })),
    existing,
  );
  return { stored: [...rows], analyses: result.rows, summary: result.summary };
}

/** STEP 4+5: analyze/validate a draft batch and persist the preview. */
export async function analyzeBatch(id: string) {
  const sql = db();
  const batch = await getBatch(id);
  if (!batch) throw new Error("Import not found");
  const { stored, analyses, summary } = await runAnalysis(sql, batch);
  return persistAnalysis(sql, batch.id, stored, analyses, summary);
}

async function persistAnalysis(sql: Sql, batchId: string, rows: StoredRow[], analyses: RowAnalysis[], summary: AnalysisSummary) {
  const payload = rows.map((r, i) => ({ id: r.id, analysis: analyses[i] }));
  const CHUNK = 500;
  for (let i = 0; i < payload.length; i += CHUNK) {
    const chunk = payload.slice(i, i + CHUNK);
    await sql`
      update import_rows r set analysis = x.analysis
      from jsonb_to_recordset(${sql.json(chunk as never)}) as x(id uuid, analysis jsonb)
      where r.id = x.id`;
  }
  await sql`update import_batches set summary = ${sql.json(summary as never)} where id = ${batchId}`;
  return summary;
}

/** STEP 3: save column mapping (and remember it for future uploads), then re-analyze. */
export async function saveMapping(id: string, mapping: Mapping, actor: string): Promise<{ ok: true } | { error: string }> {
  const sql = db();
  const batch = await getBatch(id);
  if (!batch || batch.status !== "draft") return { error: "This import can no longer be changed." };
  const clean: Mapping = {};
  for (const h of batch.headers) clean[h] = mapping[h] ?? "";
  const problems = validateMapping(clean);
  if (problems.length) return { error: problems.join(" ") };
  await sql`update import_batches set mapping = ${sql.json(clean)} where id = ${id}`;
  const { normalizeHeader } = await import("./core");
  for (const [h, f] of Object.entries(clean)) {
    await sql`insert into import_column_memory (header_norm, field) values (${normalizeHeader(h)}, ${f})
              on conflict (header_norm) do update set field = excluded.field, updated_at = now()`;
  }
  await audit(actor, "import.mapping_saved", "import_batch", id, clean);
  await analyzeBatch(id);
  return { ok: true };
}

/** Correct or exclude a single row from the preview. */
export async function updateRow(batchId: string, rowId: string, patch: { edited?: Record<string, string>; excluded?: boolean }, actor: string) {
  const sql = db();
  const batch = await getBatch(batchId);
  if (!batch || batch.status !== "draft") return { error: "This import can no longer be changed." };
  const [row] = await sql<StoredRow[]>`select * from import_rows where id = ${rowId} and batch_id = ${batchId}`;
  if (!row) return { error: "Row not found" };
  const edited = { ...row.edited };
  if (patch.edited) for (const [k, v] of Object.entries(patch.edited)) edited[k] = String(v).slice(0, 20000);
  await sql`update import_rows set edited = ${sql.json(edited)}, excluded = ${patch.excluded ?? row.excluded} where id = ${rowId}`;
  await audit(actor, "import.row_updated", "import_batch", batchId, { row: row.row_number, ...patch });
  await analyzeBatch(batchId);
  return { ok: true as const };
}

async function uniqueSlug(tx: Sql, base: string): Promise<string> {
  const rows = await tx<{ slug: string }[]>`select slug from listings where slug = ${base} or slug like ${base + "-%"}`;
  const taken = new Set(rows.map((r) => r.slug));
  if (!taken.has(base)) return base;
  for (let i = 2; ; i++) if (!taken.has(`${base}-${i}`)) return `${base}-${i}`;
}

async function snapshot(tx: Sql, batchId: string, listingId: string) {
  await tx`
    insert into listing_snapshots (batch_id, listing_uuid, existed, data, images)
    select ${batchId}, l.id, true, to_jsonb(l),
      coalesce((select jsonb_agg(to_jsonb(i)) from listing_images i where i.listing_id = l.id), '[]'::jsonb)
    from listings l where l.id = ${listingId}`;
}

async function replaceImportImages(tx: Sql, listingId: string, urls: string[], alt: string) {
  await tx`delete from listing_images where listing_id = ${listingId} and source = 'import'`;
  if (!urls.length) return;
  // imported photos lead; manually-added photos keep their order after them
  await tx`update listing_images set position = position + ${urls.length} where listing_id = ${listingId}`;
  const rows = urls.map((url, i) => ({ listing_id: listingId, url, alt: `${alt} — photo ${i + 1}`, position: i, source: "import" }));
  await tx`insert into listing_images ${tx(rows, "listing_id", "url", "alt", "position", "source")}`;
}

/** STEP 6–8: commit a draft batch in a single transaction. */
export async function commitBatch(id: string, actor: string): Promise<{ ok: true; report: ImportReport } | { error: string }> {
  const sql = db();
  const started = Date.now();
  try {
    const report = await sql.begin(async (tx) => {
      const [batch] = await tx<BatchRow[]>`select * from import_batches where id = ${id} for update`;
      if (!batch) throw new ImportFileError("Import not found.");
      if (batch.status !== "draft") throw new ImportFileError(`This import is already ${batch.status.replace("_", " ")}.`);
      const problems = validateMapping(batch.mapping);
      if (problems.length) throw new ImportFileError(problems.join(" "));
      // serialize imports
      await tx`select pg_advisory_xact_lock(724001)`;

      // re-analyze inside the transaction against the current inventory
      const { stored: rows, analyses, summary } = await runAnalysis(tx, batch);
      const result = { rows: analyses, summary };
      const now = new Date();
      let created = 0, updated = 0, unchanged = 0, failed = 0, skipped = 0;

      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const a = result.rows[i];
        let outcome: string = a.class;
        let listingUuid: string | null = a.matchId;
        const v = a.values as Record<string, unknown>;

        if (a.class === "new") {
          const cols: Record<string, unknown> = {};
          for (const f of a.provided) if (f !== "image_urls") cols[f] = v[f];
          cols.slug = await uniqueSlug(tx, listingSlugBase(cols as { street_address: string; city: string; state: string }));
          cols.is_published = true;
          cols.last_import_batch_id = id;
          cols.last_imported_at = now;
          const [ins] = await tx<{ id: string }[]>`insert into listings ${tx(cols as never)} returning id`;
          listingUuid = ins.id;
          await tx`insert into listing_snapshots (batch_id, listing_uuid, existed) values (${id}, ${ins.id}, false)`;
          if (a.values.image_urls?.length) await replaceImportImages(tx, ins.id, a.values.image_urls, `${a.values.street_address}, ${a.values.city}`);
          outcome = "created";
          created++;
        } else if (a.class === "update" && a.matchId) {
          await snapshot(tx, id, a.matchId);
          const cols: Record<string, unknown> = {};
          // only fields with a non-blank cell are written; is_featured only when the column has a value
          for (const c of a.changes) if (c.field !== "image_urls") cols[c.field] = v[c.field];
          cols.last_import_batch_id = id;
          cols.last_imported_at = now;
          cols.updated_at = now;
          cols.is_demo = false;
          cols.review_flag = null;
          cols.review_batch_id = null;
          await tx`update listings set ${tx(cols as never)} where id = ${a.matchId}`;
          if (a.changes.some((c) => c.field === "image_urls"))
            await replaceImportImages(tx, a.matchId, a.values.image_urls ?? [], a.label);
          outcome = "updated";
          updated++;
        } else if (a.class === "unchanged" && a.matchId) {
          const [flag] = await tx<{ review_flag: string | null }[]>`select review_flag from listings where id = ${a.matchId}`;
          if (flag?.review_flag === "missing_from_import") {
            await snapshot(tx, id, a.matchId);
            await tx`update listings set review_flag = null, review_batch_id = null where id = ${a.matchId}`;
          }
          unchanged++;
        } else if (a.class === "invalid") {
          outcome = "failed";
          failed++;
          for (const e of a.errors)
            await tx`insert into import_errors (batch_id, row_number, field, message) values (${id}, ${row.row_number}, ${e.field}, ${e.message})`;
        } else {
          outcome = a.class === "duplicate" ? "skipped_duplicate" : "skipped_excluded";
          skipped++;
        }
        await tx`update import_rows set analysis = ${tx.json(a as never)}, outcome = ${outcome}, listing_uuid = ${listingUuid} where id = ${row.id}`;
      }

      // STEP 7: flag (never delete / deactivate) listings missing from this spreadsheet
      for (const m of result.summary.potentiallyInactive) {
        await snapshot(tx, id, m.id);
        await tx`update listings set review_flag = 'missing_from_import', review_batch_id = ${id} where id = ${m.id}`;
      }

      const report: ImportReport = {
        created, updated, unchanged, failed, skipped,
        flaggedMissing: result.summary.potentiallyInactive.length,
        completedAt: new Date().toISOString(),
        durationMs: Date.now() - started,
      };
      await tx`update import_batches set status = 'committed', committed_at = now(), report = ${tx.json(report as never)},
               summary = ${tx.json(result.summary as never)} where id = ${id}`;
      return report;
    });
    await audit(actor, "import.committed", "import_batch", id, report);
    return { ok: true, report };
  } catch (e) {
    const message = e instanceof ImportFileError ? e.message : `Import failed and was fully reversed: ${(e as Error).message}`;
    if (!(e instanceof ImportFileError)) {
      console.error("import commit failed", e);
      await sql`update import_batches set status = 'failed', error = ${message} where id = ${id} and status = 'draft'`;
      await sql`insert into import_errors (batch_id, message) values (${id}, ${message})`;
      const b = await getBatch(id);
      await sendImportFailureNotification({ batchId: id, filename: b?.filename ?? "?", error: message });
    }
    await audit(actor, "import.commit_failed", "import_batch", id, { message });
    return { error: message };
  }
}

/** Roll back the most recent committed import, restoring every listing it touched. */
export async function rollbackBatch(id: string, actor: string): Promise<{ ok: true } | { error: string }> {
  const sql = db();
  try {
    await sql.begin(async (tx) => {
      await tx`select pg_advisory_xact_lock(724001)`;
      const [batch] = await tx<BatchRow[]>`select * from import_batches where id = ${id} for update`;
      if (!batch || batch.status !== "committed") throw new ImportFileError("Only a committed import can be rolled back.");
      const [later] = await tx<{ n: number }[]>`
        select count(*)::int as n from import_batches where status = 'committed' and id <> ${id}
          and committed_at > (select committed_at from import_batches where id = ${id})`;
      if (later.n) throw new ImportFileError("A newer import has been committed since. Roll back the newest import first.");

      const snaps = await tx<{ id: string; listing_uuid: string; existed: boolean; has_images: boolean }[]>`
        select id, listing_uuid, existed, coalesce(jsonb_array_length(images), 0) > 0 as has_images from listing_snapshots where batch_id = ${id} order by created_at desc`;
      const cols = RESTORABLE_COLUMNS.map((c) => `"${c}"`).join(", ");
      const rcols = RESTORABLE_COLUMNS.map((c) => `r."${c}"`).join(", ");
      for (const s of snaps) {
        if (!s.existed) {
          // listing was created by this import — remove it (and its photos) to restore the prior state
          await tx`delete from listings where id = ${s.listing_uuid}`;
          continue;
        }
        await tx.unsafe(
          `update listings set (${cols}) = (select ${rcols} from listing_snapshots s, jsonb_populate_record(null::listings, s.data) r
             where s.id = $1) where id = $2`,
          [s.id, s.listing_uuid] as never[],
        );
        await tx`delete from listing_images where listing_id = ${s.listing_uuid}`;
        if (s.has_images)
          await tx`
            insert into listing_images (id, listing_id, url, alt, position, source, created_at)
            select r.id, r.listing_id, r.url, r.alt, r.position, r.source, r.created_at
            from listing_snapshots s, jsonb_populate_recordset(null::listing_images, s.images) r where s.id = ${s.id}`;
      }
      await tx`update import_batches set status = 'rolled_back', rolled_back_at = now() where id = ${id}`;
    });
    await audit(actor, "import.rolled_back", "import_batch", id);
    return { ok: true };
  } catch (e) {
    return { error: e instanceof ImportFileError ? e.message : `Rollback failed: ${(e as Error).message}` };
  }
}

export async function discardBatch(id: string, actor: string) {
  await db()`update import_batches set status = 'discarded' where id = ${id} and status = 'draft'`;
  await audit(actor, "import.discarded", "import_batch", id);
}

export async function reportCsv(id: string): Promise<string | null> {
  const batch = await getBatch(id);
  if (!batch) return null;
  const rows = await getBatchRows(id);
  const r = batch.report;
  const s = batch.summary;
  const lines: (string | number | null)[][] = [
    ["Medousa Developers Realty — Listing Import Report"],
    ["File", batch.filename],
    ["Status", batch.status],
    ["Uploaded", batch.created_at.toISOString()],
    ["Completed", r?.completedAt ?? ""],
    ["Uploaded by", batch.created_by],
    [],
    ["New properties imported", r?.created ?? s?.new ?? 0],
    ["Existing properties updated", r?.updated ?? s?.update ?? 0],
    ["Unchanged properties", r?.unchanged ?? s?.unchanged ?? 0],
    ["Failed records", r?.failed ?? s?.invalid ?? 0],
    ["Skipped (duplicate / excluded)", r?.skipped ?? (s ? s.duplicate + s.excluded : 0)],
    ["Flagged as possibly inactive (missing from file)", r?.flaggedMissing ?? s?.potentiallyInactive.length ?? 0],
    [],
    ["Spreadsheet row", "Outcome", "Identifier", "Property", "Changed fields", "Errors", "Warnings"],
    ...rows.map((row) => [
      row.row_number,
      row.outcome ?? row.analysis?.class ?? "",
      row.analysis?.key?.replace(/^(mls|id):/, "") ?? "",
      row.analysis?.label ?? "",
      row.analysis?.changes.map((c) => c.field).join("; ") ?? "",
      row.analysis?.errors.map((e) => `${e.field}: ${e.message}`).join("; ") ?? "",
      row.analysis?.warnings.map((w) => `${w.field}: ${w.message}`).join("; ") ?? "",
    ]),
  ];
  if (s?.potentiallyInactive.length) {
    lines.push([], ["Listings missing from this spreadsheet (flagged for review — not changed)"]);
    for (const m of s.potentiallyInactive) lines.push(["", m.status, m.key, m.label]);
  }
  return toCsv(lines);
}
