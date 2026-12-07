import { describe, expect, it } from "vitest";
import {
  analyzeRows, applyMapping, csvSafe, neutralizeFormula, normalizeRow, parseDate, suggestMapping, validateMapping,
  type ExistingListing,
} from "@/lib/import/core";
import { slugify, listingSlugBase } from "@/lib/listings";

describe("column mapping", () => {
  it("maps common alternative header names", () => {
    const m = suggestMapping(["List Price", "Beds", "Baths", "Sq Ft", "Address", "MLS ID", "City", "Zip", "State", "Status", "Photos", "Mystery"]);
    expect(m).toMatchObject({
      "List Price": "price", Beds: "bedrooms", Baths: "bathrooms", "Sq Ft": "square_feet", Address: "street_address",
      "MLS ID": "mls_number", City: "city", Zip: "zip_code", State: "state", Status: "status", Photos: "image_urls", Mystery: "",
    });
  });
  it("maps the template headers exactly", () => {
    const m = suggestMapping(["listing_id", "mls_number", "square_feet", "is_featured", "open_house_time"]);
    expect(Object.values(m)).toEqual(["listing_id", "mls_number", "square_feet", "is_featured", "open_house_time"]);
  });
  it("prefers remembered mappings and never maps one field twice", () => {
    const m = suggestMapping(["Price", "Asking"], { asking: "price" });
    expect(m).toEqual({ Price: "", Asking: "price" });
  });
  it("requires an identifier column", () => {
    expect(validateMapping({ Price: "price" })[0]).toMatch(/identifier/);
    expect(validateMapping({ MLS: "mls_number", A: "price", B: "price" })[0]).toMatch(/mapped to 2/);
  });
});

describe("value normalization", () => {
  const base = { mls_number: "M1", status: "Active", price: "$1,250,000", street_address: "1 Main St", city: "Troy", state: "Michigan", zip_code: "48098" };
  it("normalizes a complete row", () => {
    const r = normalizeRow({ ...base, bedrooms: "4", bathrooms: "3.5", square_feet: "3,200", is_featured: "Yes", listing_date: "12/1/2026", features: "Pool; Dock; Pool", image_urls: "https://a.com/1.jpg | https://a.com/2.jpg, ftp://bad" }, { isNew: true });
    expect(r.errors).toEqual([]);
    expect(r.values).toMatchObject({ price: 1250000, state: "MI", bedrooms: 4, bathrooms: 3.5, square_feet: 3200, is_featured: true, listing_date: "2026-12-01", features: ["Pool", "Dock"] });
    expect(r.values.image_urls).toEqual(["https://a.com/1.jpg", "https://a.com/2.jpg"]);
    expect(r.warnings.some((w) => /invalid image/.test(w.message))).toBe(true);
  });
  it("rejects missing/invalid essential fields for new listings", () => {
    const r = normalizeRow({ mls_number: "M2", status: "Bogus", price: "free", city: "Troy" }, { isNew: true });
    const fields = r.errors.map((e) => e.field).sort();
    expect(fields).toEqual(["price", "state", "status", "street_address", "zip_code"].sort());
  });
  it("allows blank essentials on updates (blank never overwrites)", () => {
    const r = normalizeRow({ mls_number: "M3", price: "900000" }, { isNew: false });
    expect(r.errors).toEqual([]);
    expect(r.provided).toEqual(["mls_number", "price"]);
  });
  it("treats blank is_featured as not provided", () => {
    expect(normalizeRow({ ...base, is_featured: "" }, { isNew: true }).provided).not.toContain("is_featured");
  });
  it("parses dates", () => {
    expect(parseDate("2026-02-30")).toBeNull();
    expect(parseDate("46000")).toBe("2025-12-09");
    expect(parseDate("3/4/26")).toBe("2026-03-04");
  });
});

describe("formula injection", () => {
  it("neutralizes formula-like text on import", () => {
    expect(neutralizeFormula('=HYPERLINK("http://x","y")').value).toBe('HYPERLINK("http://x","y")');
    expect(neutralizeFormula("@SUM(A1)").value).toBe("SUM(A1)");
    expect(neutralizeFormula("-5").changed).toBe(false);
    const r = normalizeRow({ mls_number: "M1", description: "=cmd|' /C calc'!A0" }, { isNew: false });
    expect(r.values.description?.startsWith("=")).toBe(false);
    expect(r.warnings[0].message).toMatch(/formula/);
  });
  it("guards exported CSV cells", () => {
    expect(csvSafe("=1+1")).toBe("'=1+1");
    expect(csvSafe("+1 555")).toBe("'+1 555");
    expect(csvSafe('a,"b"')).toBe('"a,""b"""');
  });
});

describe("classification", () => {
  const existing: ExistingListing[] = [
    { id: "A", listing_id: null, mls_number: "M1", status: "active", is_demo: false, street_address: "1 Main St", city: "Troy",
      values: { mls_number: "M1", status: "active", price: 1250000, street_address: "1 Main St", city: "Troy", state: "MI", zip_code: "48098", is_featured: true } },
    { id: "B", listing_id: null, mls_number: "M9", status: "active", is_demo: false, street_address: "9 Elm", city: "Troy", values: {} },
    { id: "D", listing_id: "DEMO-1", mls_number: null, status: "active", is_demo: true, street_address: "Demo", city: "Troy", values: {} },
  ];
  const mapping = { MLS: "mls_number", Price: "price", Status: "status", Addr: "street_address", City: "city", ST: "state", Zip: "zip_code", Featured: "is_featured" } as const;
  const row = (o: Record<string, string>) => ({ mapped: applyMapping(o, { ...mapping }), excluded: false });

  it("classifies new / update / unchanged / duplicate / invalid and flags missing", () => {
    const { rows, summary } = analyzeRows(
      [
        row({ MLS: "M1", Price: "1250000", Status: "Active", Featured: "" }), // unchanged (blank featured ignored)
        row({ MLS: "m1", Price: "1300000" }), // duplicate of M1 (case-insensitive)
        row({ MLS: "M2", Price: "500000", Status: "Active", Addr: "2 Oak", City: "Troy", ST: "MI", Zip: "48098" }), // new
        row({ MLS: "M3", Price: "500000" }), // invalid new (missing essentials)
      ],
      existing,
    );
    expect(rows.map((r) => r.class)).toEqual(["unchanged", "duplicate", "new", "invalid"]);
    expect(summary.potentiallyInactive.map((p) => p.id)).toEqual(["B"]); // demo listing never flagged
  });
  it("detects updates and only lists provided fields as changes", () => {
    const { rows } = analyzeRows([row({ MLS: "M1", Price: "1200000", Status: "" })], existing);
    expect(rows[0].class).toBe("update");
    expect(rows[0].changes).toEqual([{ field: "price", from: 1250000, to: 1200000 }]);
  });
});

describe("slugs", () => {
  it("builds SEO-friendly property slugs", () => {
    expect(listingSlugBase({ street_address: "123 Main Street", city: "Detroit", state: "MI" })).toBe("123-main-street-detroit-mi");
    expect(slugify("48 Corktown Mews, Unit #3")).toBe("48-corktown-mews-unit-3");
  });
});
