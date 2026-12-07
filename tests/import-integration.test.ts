import { afterAll, beforeAll, describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { db } from "@/lib/db";
import { commitBatch, createBatch, getBatch, getBatchRows, reportCsv, rollbackBatch, saveMapping, updateRow } from "@/lib/import/service";

const sql = db();
const ADMIN = "test@example.com";

const HEADER = "MLS ID,Status,List Price,Address,City,State,Zip,Beds,Baths,Sq Ft,Featured,Photos,Description";
const csv = (...lines: string[]) => Buffer.from([HEADER, ...lines].join("\n"));

async function xlsx(rows: (string | number | Date)[][]) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Listings");
  rows.forEach((r) => ws.addRow(r));
  return Buffer.from(await wb.xlsx.writeBuffer());
}

async function importFile(name: string, buf: Buffer) {
  const r = await createBatch(name, buf, ADMIN);
  if ("error" in r) throw new Error(r.error);
  return r.id;
}

const count = async () => (await sql<{ n: number }[]>`select count(*)::int as n from listings`)[0].n;

beforeAll(async () => {
  await sql`truncate listings, listing_images, import_batches, import_column_memory, audit_log, email_log cascade`;
});
afterAll(async () => {
  await sql.end();
});

describe("weekly import lifecycle", () => {
  let week1: string;

  it("week 1: CSV import creates listings with images", async () => {
    week1 = await importFile(
      "week1.csv",
      csv(
        `M100,Active,"$850,000",12 Oak Lane,Troy,MI,48098,4,3.5,"3,100",,https://img.example.com/a.jpg|https://img.example.com/b.jpg,Bright home`,
        `M200,Active,1200000,9 Lake Rd,Birmingham,MI,48009,5,4,4200,yes,,Lake views`,
        `M300,Bogus,100,,Troy,MI,4809,,,,,,`,
        `M100,Active,1,dup,Troy,MI,48098,,,,,,`,
      ),
    );
    const b = await getBatch(week1);
    expect(b!.summary).toMatchObject({ total: 4, new: 2, invalid: 1, duplicate: 1 });
    const res = await commitBatch(week1, ADMIN);
    expect(res).toMatchObject({ ok: true, report: { created: 2, failed: 1, skipped: 1 } });
    expect(await count()).toBe(2);
    const imgs = await sql`select url from listing_images i join listings l on l.id = i.listing_id where l.mls_number = 'M100' order by position`;
    expect(imgs.map((r) => r.url)).toEqual(["https://img.example.com/a.jpg", "https://img.example.com/b.jpg"]);
    const [l] = await sql`select slug, is_featured from listings where mls_number = 'M100'`;
    expect(l.slug).toBe("12-oak-lane-troy-mi");
    expect((await sql`select count(*)::int as n from import_errors where batch_id = ${week1}`)[0].n).toBeGreaterThan(0);
  });

  it("re-importing the same file creates no duplicates", async () => {
    // admin manually features M100 and edits description between imports
    await sql`update listings set is_featured = true, neighborhood = 'Manual hood' where mls_number = 'M100'`;
    const again = await importFile(
      "week1-again.csv",
      csv(
        `M100,Active,"$850,000",12 Oak Lane,Troy,MI,48098,4,3.5,"3,100",,https://img.example.com/a.jpg|https://img.example.com/b.jpg,Bright home`,
        `M200,Active,1200000,9 Lake Rd,Birmingham,MI,48009,5,4,4200,yes,,Lake views`,
      ),
    );
    expect((await getBatch(again))!.summary).toMatchObject({ new: 0, update: 0, unchanged: 2 });
    await commitBatch(again, ADMIN);
    expect(await count()).toBe(2);
    const [l] = await sql`select is_featured, neighborhood from listings where mls_number = 'M100'`;
    expect(l).toMatchObject({ is_featured: true, neighborhood: "Manual hood" }); // preserved
  });

  let week2: string;
  it("week 2 (XLSX): updates, blank cells preserve data, missing listings flagged not deleted", async () => {
    week2 = await importFile(
      "week2.xlsx",
      await xlsx([
        HEADER.split(","),
        ["M100", "Pending", 829000, "12 Oak Lane", "Troy", "MI", 48098, "", "", "", "", "", ""],
        ["M400", "Active", 640000, "4 Elm Ct", "Royal Oak", "MI", "48067", 3, 2, 1800, "", "", "New one"],
      ]),
    );
    const s = (await getBatch(week2))!.summary!;
    expect(s).toMatchObject({ new: 1, update: 1 });
    expect(s.potentiallyInactive.map((p) => p.key)).toEqual(["M200"]);
    const res = await commitBatch(week2, ADMIN);
    expect(res).toMatchObject({ ok: true, report: { created: 1, updated: 1, flaggedMissing: 1 } });
    const [m100] = await sql`select status, price, bedrooms, description, is_featured from listings where mls_number = 'M100'`;
    expect(m100).toMatchObject({ status: "pending", price: 829000, bedrooms: 4, description: "Bright home", is_featured: true });
    const [m200] = await sql`select status, review_flag, is_published from listings where mls_number = 'M200'`;
    expect(m200).toMatchObject({ status: "active", review_flag: "missing_from_import", is_published: true });
    expect(await reportCsv(week2)).toMatch(/Listings missing from this spreadsheet/);
  });

  it("only the newest import can be rolled back, and rollback restores prior state", async () => {
    expect(await rollbackBatch(week1, ADMIN)).toMatchObject({ error: expect.stringMatching(/newer import/) });
    expect(await rollbackBatch(week2, ADMIN)).toEqual({ ok: true });
    expect(await count()).toBe(2); // M400 removed
    const [m100] = await sql`select status, price from listings where mls_number = 'M100'`;
    expect(m100).toMatchObject({ status: "active", price: 850000 });
    const [m200] = await sql`select review_flag from listings where mls_number = 'M200'`;
    expect(m200.review_flag).toBeNull();
  });

  it("remembers mappings, supports inline corrections and exclusion", async () => {
    const id = await importFile("custom.csv", Buffer.from("Ref,Asking,Where,Town,ST,Postal,State of listing\nX1,500000,1 A St,Troy,MI,48098,Active\n"));
    let b = await getBatch(id);
    expect(b!.mapping).toMatchObject({ Ref: "", Asking: "price" });
    expect(await saveMapping(id, { Ref: "mls_number", Asking: "price", Where: "street_address", Town: "city", ST: "state", Postal: "zip_code", "State of listing": "status" }, ADMIN)).toEqual({ ok: true });
    b = await getBatch(id);
    expect(b!.summary).toMatchObject({ new: 1 });
    const [row] = await getBatchRows(id);
    await updateRow(id, row.id, { edited: { zip_code: "bad" } }, ADMIN);
    expect((await getBatch(id))!.summary).toMatchObject({ invalid: 1 });
    await updateRow(id, row.id, { excluded: true }, ADMIN);
    expect((await getBatch(id))!.summary).toMatchObject({ excluded: 1 });
    // next upload with same headers reuses the remembered mapping
    const id2 = await importFile("custom2.csv", Buffer.from("Ref,Asking,Where,Town,ST,Postal,State of listing\nX2,1,1 B St,Troy,MI,48098,Active\n"));
    expect((await getBatch(id2))!.mapping).toMatchObject({ Ref: "mls_number", "State of listing": "status" });
  });

  it("rejects bad files", async () => {
    expect(await createBatch("x.csv", Buffer.from([0x50, 0x4b, 3, 4, 0, 0]), ADMIN)).toMatchObject({ error: expect.any(String) });
    expect(await createBatch("x.xls", Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0]), ADMIN)).toMatchObject({ error: expect.stringMatching(/xlsx/) });
    expect(await createBatch("x.exe", Buffer.from("MZ"), ADMIN)).toMatchObject({ error: expect.any(String) });
  });
});
