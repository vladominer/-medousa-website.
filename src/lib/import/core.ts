/**
 * Listing import engine — pure functions (no I/O) so they can be unit-tested.
 * Responsibilities: header → field mapping, cell normalization & validation,
 * formula-injection neutralization, and classification against existing inventory.
 */

import { parseTour, TOUR_PROVIDERS } from "../tours";

export type FieldType =
  | "key" | "text" | "longtext" | "money" | "int" | "decimal" | "status" | "state" | "zip"
  | "list" | "urls" | "lat" | "lng" | "bool" | "date" | "year" | "tour";

export interface FieldDef {
  key: ImportField;
  label: string;
  type: FieldType;
  essential?: boolean;
  aliases: string[];
}

export const IMPORT_FIELDS = [
  { key: "listing_id", label: "Listing ID", type: "key", aliases: ["listingid", "id", "propertyid", "uniqueid", "listingnumber", "listingno", "listingkey", "listingref"] },
  { key: "mls_number", label: "MLS Number", type: "key", aliases: ["mlsnumber", "mls", "mlsid", "mlsno", "mlsnum", "mlslistingnumber", "mlslistingid"] },
  { key: "status", label: "Listing Status", type: "status", essential: true, aliases: ["status", "listingstatus", "mlsstatus", "standardstatus"] },
  { key: "price", label: "Asking Price", type: "money", essential: true, aliases: ["price", "listprice", "askingprice", "asking", "listingprice", "currentprice", "saleprice"] },
  { key: "street_address", label: "Street Address", type: "text", essential: true, aliases: ["streetaddress", "address", "street", "propertyaddress", "address1", "addressline1", "fulladdress"] },
  { key: "city", label: "City", type: "text", essential: true, aliases: ["city", "town", "municipality"] },
  { key: "state", label: "State", type: "state", essential: true, aliases: ["state", "st", "stateorprovince"] },
  { key: "zip_code", label: "ZIP Code", type: "zip", essential: true, aliases: ["zipcode", "zip", "postalcode", "postal", "zip5"] },
  { key: "neighborhood", label: "Neighborhood", type: "text", aliases: ["neighborhood", "neighbourhood", "subdivision", "community", "area"] },
  { key: "property_type", label: "Property Type", type: "text", aliases: ["propertytype", "type", "proptype", "propertysubtype", "hometype"] },
  { key: "bedrooms", label: "Bedrooms", type: "decimal", aliases: ["bedrooms", "beds", "br", "bd", "bedroomstotal", "totalbedrooms"] },
  { key: "bathrooms", label: "Bathrooms", type: "decimal", aliases: ["bathrooms", "baths", "ba", "bathroomstotal", "totalbaths", "bathstotal", "totalbathrooms"] },
  { key: "square_feet", label: "Square Footage", type: "int", aliases: ["squarefeet", "sqft", "squarefootage", "sqfeet", "livingarea", "sf", "totalsqft", "livingsqft", "approxsqft", "squarefootagetotal"] },
  { key: "lot_size", label: "Lot Size", type: "text", aliases: ["lotsize", "lot", "lotacres", "acreage", "lotsizeacres", "lotsqft", "lotsizesqft"] },
  { key: "year_built", label: "Year Built", type: "year", aliases: ["yearbuilt", "built", "yrbuilt"] },
  { key: "annual_taxes", label: "Annual Property Taxes", type: "money", aliases: ["annualtaxes", "taxes", "propertytaxes", "taxamount", "annualtax", "taxannual", "taxannualamount"] },
  { key: "description", label: "Description", type: "longtext", aliases: ["description", "remarks", "publicremarks", "propertydescription", "listingdescription"] },
  { key: "features", label: "Features", type: "list", aliases: ["features", "amenities", "propertyfeatures", "highlights"] },
  { key: "image_urls", label: "Image URLs", type: "urls", aliases: ["imageurls", "images", "photos", "photourls", "imageurl", "photo", "photourl", "pictures", "media"] },
  { key: "virtual_tour_url", label: "3D / Virtual Tour URL", type: "tour", aliases: ["virtualtoururl", "virtualtour", "3dtour", "3dtoururl", "tour", "toururl", "matterport", "matterporturl", "virtualtourlink", "virtualtoururlunbranded", "unbrandedvirtualtour", "videotour"] },
  { key: "latitude", label: "Latitude", type: "lat", aliases: ["latitude", "lat"] },
  { key: "longitude", label: "Longitude", type: "lng", aliases: ["longitude", "lng", "lon", "long"] },
  { key: "is_featured", label: "Featured", type: "bool", aliases: ["isfeatured", "featured"] },
  { key: "listing_date", label: "Listing Date", type: "date", aliases: ["listingdate", "listdate", "datelisted", "onmarketdate", "listeddate"] },
  { key: "open_house_date", label: "Open House Date", type: "date", aliases: ["openhousedate", "openhouse", "ohdate"] },
  { key: "open_house_time", label: "Open House Time", type: "text", aliases: ["openhousetime", "ohtime"] },
  { key: "waterfront", label: "Waterfront", type: "bool", aliases: ["waterfront", "iswaterfront", "waterfrontyn"] },
  { key: "new_construction", label: "New Construction", type: "bool", aliases: ["newconstruction", "isnewconstruction", "newconstructionyn"] },
] as const;

export type ImportField = (typeof IMPORT_FIELDS)[number]["key"];
export const FIELD_BY_KEY = Object.fromEntries(IMPORT_FIELDS.map((f) => [f.key, f])) as unknown as Record<ImportField, FieldDef>;
export const FIELD_KEYS = IMPORT_FIELDS.map((f) => f.key) as ImportField[];
export const ESSENTIAL_FIELDS: ImportField[] = ["status", "price", "street_address", "city", "state", "zip_code"];
/** Non-essential fields we warn about when absent, so the preview can show "missing information". */
export const RECOMMENDED_FIELDS: ImportField[] = ["property_type", "bedrooms", "bathrooms", "square_feet", "description", "image_urls"];

export const normalizeHeader = (h: string) => h.toLowerCase().replace(/#/g, "number").replace(/[^a-z0-9]/g, "");

const ALIAS_INDEX: Map<string, ImportField> = (() => {
  const m = new Map<string, ImportField>();
  for (const f of IMPORT_FIELDS) {
    m.set(normalizeHeader(f.key), f.key);
    for (const a of f.aliases) if (!m.has(a)) m.set(a, f.key);
  }
  m.set("mlsnumber", "mls_number"); // "MLS #" normalizes to "mlsnumber"
  return m;
})();

export type Mapping = Record<string, ImportField | "">;

/**
 * Suggest a mapping for spreadsheet headers. Remembered choices from earlier imports win over
 * built-in aliases. Each website field is assigned to at most one column.
 */
export function suggestMapping(headers: string[], memory: Record<string, string> = {}): Mapping {
  const used = new Set<string>();
  const out: Mapping = {};
  const pick = (h: string, f: string | undefined) => {
    if (f && (FIELD_KEYS as string[]).includes(f) && !used.has(f)) {
      used.add(f);
      out[h] = f as ImportField;
      return true;
    }
    return false;
  };
  for (const h of headers) out[h] = "";
  for (const h of headers) {
    const n = normalizeHeader(h);
    if (n in memory) {
      if (memory[n] === "") used.add(`__skip_${h}`);
      else pick(h, memory[n]);
    }
  }
  for (const h of headers) {
    if (out[h] || used.has(`__skip_${h}`)) continue;
    pick(h, ALIAS_INDEX.get(normalizeHeader(h)));
  }
  return out;
}

export function validateMapping(mapping: Mapping): string[] {
  const problems: string[] = [];
  const counts = new Map<string, number>();
  for (const f of Object.values(mapping)) if (f) counts.set(f, (counts.get(f) || 0) + 1);
  for (const [f, c] of counts) if (c > 1) problems.push(`"${FIELD_BY_KEY[f as ImportField]?.label ?? f}" is mapped to ${c} columns.`);
  for (const f of Object.values(mapping)) if (f && !(FIELD_KEYS as string[]).includes(f)) problems.push(`Unknown field "${f}".`);
  if (!counts.has("mls_number") && !counts.has("listing_id"))
    problems.push("Map a unique identifier column: MLS Number (preferred) or Listing ID.");
  return problems;
}

/** Apply mapping (+ inline corrections) to a raw spreadsheet row. */
export function applyMapping(raw: Record<string, string>, mapping: Mapping, edited: Record<string, string> = {}) {
  const out: Partial<Record<ImportField, string>> = {};
  for (const [header, field] of Object.entries(mapping)) if (field) out[field] = raw[header] ?? "";
  for (const [field, v] of Object.entries(edited)) if ((FIELD_KEYS as string[]).includes(field)) out[field as ImportField] = v;
  return out;
}

// ---------------------------------------------------------------- value normalization

export interface ListingValues {
  listing_id: string;
  mls_number: string;
  status: string;
  price: number;
  street_address: string;
  city: string;
  state: string;
  zip_code: string;
  neighborhood: string;
  property_type: string;
  bedrooms: number;
  bathrooms: number;
  square_feet: number;
  lot_size: string;
  year_built: number;
  annual_taxes: number;
  description: string;
  features: string[];
  image_urls: string[];
  virtual_tour_url: string;
  latitude: number;
  longitude: number;
  is_featured: boolean;
  listing_date: string;
  open_house_date: string;
  open_house_time: string;
  waterfront: boolean;
  new_construction: boolean;
}

export interface Issue {
  field: ImportField | "row";
  message: string;
}

export interface NormalizedRow {
  values: Partial<ListingValues>;
  /** Fields that had a non-blank cell (only these are written — blanks never overwrite). */
  provided: ImportField[];
  errors: Issue[];
  warnings: Issue[];
}

const STATUS_MAP: Record<string, string> = {
  active: "active", forsale: "active", new: "active", available: "active", activeundercontract: "pending",
  comingsoon: "coming_soon",
  pending: "pending", undercontract: "pending", contingent: "pending", activecontingent: "pending", pendingcontingent: "pending",
  sold: "sold", closed: "sold",
  withdrawn: "withdrawn", cancelled: "withdrawn", canceled: "withdrawn", expired: "withdrawn",
  inactive: "inactive", offmarket: "inactive", temporarilyoffmarket: "inactive", hold: "inactive",
};

const STATE_NAMES: Record<string, string> = { michigan: "MI", ohio: "OH", indiana: "IN", wisconsin: "WI", illinois: "IL" };
const US_STATES = new Set(
  "AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split(" "),
);

/** Characters that make spreadsheet apps evaluate a cell as a formula. */
const FORMULA_START = /^[=+\-@\t\r]/;

/**
 * Neutralize spreadsheet formula injection in free-text values.
 * Leading "=", "@", tab/CR, or "+"/"-" followed by a non-numeric character are stripped.
 */
export function neutralizeFormula(v: string): { value: string; changed: boolean } {
  let s = v;
  let changed = false;
  for (let i = 0; i < 5; i++) {
    if (/^[=@\t\r]/.test(s) || /^[+\-](?![\d.\s]|$)/.test(s)) {
      s = s.slice(1).trimStart();
      changed = true;
    } else break;
  }
  return { value: s, changed };
}

/** For CSV exports: prefix risky cells with an apostrophe so spreadsheet apps treat them as text. */
export function csvSafe(v: unknown): string {
  const s = v === null || v === undefined ? "" : v instanceof Date ? v.toISOString() : String(v);
  const guarded = FORMULA_START.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(guarded) ? `"${guarded.replace(/"/g, '""')}"` : guarded;
}

export function toCsv(rows: (string | number | boolean | Date | null | undefined)[][]): string {
  return rows.map((r) => r.map(csvSafe).join(",")).join("\r\n") + "\r\n";
}

function parseMoney(s: string): number | null {
  const t = s.replace(/[$,\s]/g, "").toLowerCase();
  const m = t.match(/^(\d+(?:\.\d+)?)(k|m|mm)?$/);
  if (!m) return null;
  const n = Number(m[1]) * (m[2] === "k" ? 1e3 : m[2] ? 1e6 : 1);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}

function parseNumber(s: string): number | null {
  const t = s.replace(/[,\s]/g, "");
  if (!/^-?\d+(\.\d+)?$/.test(t)) return null;
  return Number(t);
}

const pad = (n: number) => String(n).padStart(2, "0");

export function parseDate(s: string): string | null {
  const t = s.trim();
  let y: number, m: number, d: number;
  let match: RegExpMatchArray | null;
  if ((match = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ].*)?$/))) [y, m, d] = [+match[1], +match[2], +match[3]];
  else if ((match = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/))) {
    [m, d, y] = [+match[1], +match[2], +match[3]];
    if (y < 100) y += 2000;
  } else if (/^\d{5}(\.\d+)?$/.test(t)) {
    // Excel serial date
    const ms = Math.round((Number(t) - 25569) * 86400 * 1000);
    const dt = new Date(ms);
    [y, m, d] = [dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate()];
  } else return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  if (y < 1900 || y > 2100) return null;
  return `${y}-${pad(m)}-${pad(d)}`;
}

function parseBool(s: string): boolean | null {
  const t = s.trim().toLowerCase();
  if (["y", "yes", "true", "1", "x", "featured"].includes(t)) return true;
  if (["n", "no", "false", "0"].includes(t)) return false;
  return null;
}

function splitList(s: string): string[] {
  const sep = /[|;\n]/.test(s) ? /[|;\n]+/ : /,/;
  return [...new Set(s.split(sep).map((x) => x.trim()).filter(Boolean))];
}

export function splitUrls(s: string): { urls: string[]; rejected: string[] } {
  const parts = s.split(/[\s|;,]+/).map((x) => x.trim()).filter(Boolean);
  const urls: string[] = [];
  const rejected: string[] = [];
  for (const p of parts) {
    try {
      const u = new URL(p);
      if (u.protocol === "https:" || u.protocol === "http:") {
        if (!urls.includes(u.toString())) urls.push(u.toString());
      } else rejected.push(p);
    } catch {
      rejected.push(p);
    }
  }
  return { urls, rejected };
}

/** Normalize and validate one mapped row. `isNew` controls whether essential fields are required. */
export function normalizeRow(mapped: Partial<Record<ImportField, string>>, opts: { isNew: boolean }): NormalizedRow {
  const values: Partial<ListingValues> = {};
  const provided: ImportField[] = [];
  const errors: Issue[] = [];
  const warnings: Issue[] = [];
  const v = values as Record<string, unknown>;

  for (const f of FIELD_KEYS) {
    const def = FIELD_BY_KEY[f];
    let cell = (mapped[f] ?? "").toString().replace(/ /g, " ").trim();
    if (!cell) continue;

    const fail = (msg: string) =>
      (def.essential || def.type === "key" ? errors : warnings).push({ field: f, message: def.essential || def.type === "key" ? msg : `${msg} — value ignored` });

    switch (def.type) {
      case "key":
      case "text":
      case "longtext": {
        const n = neutralizeFormula(cell);
        if (n.changed) warnings.push({ field: f, message: "Possible spreadsheet formula was neutralized" });
        cell = n.value;
        if (!cell) continue;
        if (def.type === "key" && /^example/i.test(cell)) {
          errors.push({ field: f, message: "This is the example row from the template — delete it from the spreadsheet or exclude it" });
          continue;
        }
        if (def.type === "key" && !/^[A-Za-z0-9][A-Za-z0-9._\-/]{0,63}$/.test(cell)) {
          fail(`"${cell}" is not a valid identifier (letters, numbers, . _ - / only)`);
          continue;
        }
        const max = def.type === "longtext" ? 20000 : 300;
        if (cell.length > max) {
          warnings.push({ field: f, message: `Truncated to ${max} characters` });
          cell = cell.slice(0, max);
        }
        v[f] = def.type === "text" ? cell.replace(/\s+/g, " ") : cell;
        break;
      }
      case "money": {
        const n = parseMoney(cell);
        if (n === null || n <= 0) fail(`"${cell}" is not a valid amount`);
        else v[f] = n;
        break;
      }
      case "int": {
        const n = parseNumber(cell);
        if (n === null || n <= 0 || n > 10_000_000) fail(`"${cell}" is not a valid number`);
        else v[f] = Math.round(n);
        break;
      }
      case "decimal": {
        const n = parseNumber(cell);
        if (n === null || n < 0 || n > 100) fail(`"${cell}" is not a valid number`);
        else v[f] = Math.round(n * 10) / 10;
        break;
      }
      case "year": {
        const n = parseNumber(cell);
        if (n === null || !Number.isInteger(n) || n < 1700 || n > new Date().getFullYear() + 3) fail(`"${cell}" is not a valid year`);
        else v[f] = n;
        break;
      }
      case "status": {
        const s = STATUS_MAP[cell.toLowerCase().replace(/[^a-z]/g, "")];
        if (!s) fail(`Unrecognized status "${cell}" (use Active, Coming Soon, Pending, Sold, Withdrawn or Inactive)`);
        else v[f] = s;
        break;
      }
      case "state": {
        const s = STATE_NAMES[cell.toLowerCase()] ?? cell.toUpperCase();
        if (!US_STATES.has(s)) fail(`"${cell}" is not a valid US state`);
        else {
          v[f] = s;
          if (s !== "MI") warnings.push({ field: f, message: `Property is outside Michigan (${s})` });
        }
        break;
      }
      case "zip": {
        const s = cell.replace(/\.0$/, "");
        if (!/^\d{5}(-\d{4})?$/.test(s)) fail(`"${cell}" is not a valid ZIP code`);
        else v[f] = s;
        break;
      }
      case "lat":
      case "lng": {
        const n = parseNumber(cell);
        const lim = def.type === "lat" ? 90 : 180;
        if (n === null || Math.abs(n) > lim) fail(`"${cell}" is not a valid ${def.type === "lat" ? "latitude" : "longitude"}`);
        else v[f] = n;
        break;
      }
      case "bool": {
        const b = parseBool(cell);
        if (b === null) fail(`"${cell}" is not yes/no`);
        else v[f] = b;
        break;
      }
      case "date": {
        const d = parseDate(cell);
        if (!d) fail(`"${cell}" is not a recognizable date (use YYYY-MM-DD)`);
        else v[f] = d;
        break;
      }
      case "list": {
        const n = neutralizeFormula(cell);
        if (n.changed) warnings.push({ field: f, message: "Possible spreadsheet formula was neutralized" });
        const items = splitList(n.value).map((x) => neutralizeFormula(x).value).filter(Boolean).slice(0, 60);
        if (items.length) v[f] = items;
        break;
      }
      case "tour": {
        const t = parseTour(cell);
        if (!t) fail(`Not a supported 3D tour link (${TOUR_PROVIDERS})`);
        else v[f] = t.url;
        break;
      }
      case "urls": {
        const { urls, rejected } = splitUrls(cell);
        if (rejected.length) warnings.push({ field: f, message: `${rejected.length} invalid image link(s) skipped` });
        if (urls.length) v[f] = urls.slice(0, 60);
        break;
      }
    }
    if (f in v) provided.push(f);
  }

  if (!values.mls_number && !values.listing_id && !errors.some((e) => e.field === "mls_number" || e.field === "listing_id"))
    errors.push({ field: "mls_number", message: "Missing unique identifier (MLS Number or Listing ID)" });

  if (opts.isNew) {
    for (const f of ESSENTIAL_FIELDS) {
      if (!(f in values) && !errors.some((e) => e.field === f))
        errors.push({ field: f, message: `${FIELD_BY_KEY[f].label} is required for a new listing` });
    }
  }
  for (const f of RECOMMENDED_FIELDS) {
    if (!(f in values) && opts.isNew) warnings.push({ field: f, message: `${FIELD_BY_KEY[f].label} not provided` });
  }
  if ((values.latitude === undefined) !== (values.longitude === undefined) && (values.latitude !== undefined || values.longitude !== undefined))
    warnings.push({ field: "latitude", message: "Latitude and longitude should be provided together" });

  return { values, provided, errors, warnings };
}

// ---------------------------------------------------------------- classification

export interface ExistingListing {
  id: string;
  listing_id: string | null;
  mls_number: string | null;
  status: string;
  is_demo: boolean;
  street_address: string;
  city: string;
  /** current values for diffing; image_urls = current import-sourced images */
  values: Partial<ListingValues>;
}

export type RowClass = "new" | "update" | "unchanged" | "duplicate" | "invalid" | "excluded";

export interface RowAnalysis {
  class: RowClass;
  matchId: string | null;
  matchedBy: "mls_number" | "listing_id" | null;
  key: string | null;
  errors: Issue[];
  warnings: Issue[];
  changes: { field: ImportField; from: unknown; to: unknown }[];
  values: Partial<ListingValues>;
  provided: ImportField[];
  label: string;
}

export interface AnalysisSummary {
  total: number;
  new: number;
  update: number;
  unchanged: number;
  duplicate: number;
  invalid: number;
  excluded: number;
  missingInfo: number;
  potentiallyInactive: { id: string; label: string; key: string; status: string }[];
}

const keyNorm = (s: string | null | undefined) => (s ? s.trim().toLowerCase() : "");

function same(a: unknown, b: unknown): boolean {
  if (Array.isArray(a) || Array.isArray(b)) return JSON.stringify(a ?? []) === JSON.stringify(b ?? []);
  if (typeof a === "number" || typeof b === "number") return Number(a) === Number(b) && a !== null && b !== null && a !== undefined && b !== undefined;
  return (a ?? null) === (b ?? null);
}

export function analyzeRows(
  rows: { mapped: Partial<Record<ImportField, string>>; excluded: boolean }[],
  existing: ExistingListing[],
): { rows: RowAnalysis[]; summary: AnalysisSummary } {
  const byMls = new Map<string, ExistingListing>();
  const byId = new Map<string, ExistingListing>();
  for (const e of existing) {
    if (e.mls_number) byMls.set(keyNorm(e.mls_number), e);
    if (e.listing_id) byId.set(keyNorm(e.listing_id), e);
  }
  const seen = new Set<string>();
  const presentIds = new Set<string>();
  const out: RowAnalysis[] = [];

  for (const r of rows) {
    const mlsRaw = keyNorm(neutralizeFormula(r.mapped.mls_number ?? "").value);
    const idRaw = keyNorm(neutralizeFormula(r.mapped.listing_id ?? "").value);
    const mMls = mlsRaw ? byMls.get(mlsRaw) : undefined;
    const mId = idRaw ? byId.get(idRaw) : undefined;
    const match = mMls ?? mId ?? null;
    if (mMls) presentIds.add(mMls.id);
    if (mId) presentIds.add(mId.id);

    const norm = normalizeRow(r.mapped, { isNew: !match });
    const key = mlsRaw ? `mls:${mlsRaw}` : idRaw ? `id:${idRaw}` : null;
    const label = [norm.values.street_address ?? match?.street_address, norm.values.city ?? match?.city].filter(Boolean).join(", ") || "(no address)";
    const a: RowAnalysis = {
      class: "new",
      matchId: match?.id ?? null,
      matchedBy: mMls ? "mls_number" : mId ? "listing_id" : null,
      key,
      errors: [...norm.errors],
      warnings: [...norm.warnings],
      changes: [],
      values: norm.values,
      provided: norm.provided,
      label,
    };

    if (mMls && mId && mMls.id !== mId.id)
      a.errors.push({ field: "row", message: "MLS Number and Listing ID match two different existing listings" });
    if (match?.is_demo) a.warnings.push({ field: "row", message: "Matches a DEMO listing — it will become a real listing" });

    // keys claimed by a different listing (e.g. new MLS number already used elsewhere)
    if (match) {
      const otherMls = norm.values.mls_number ? byMls.get(keyNorm(norm.values.mls_number)) : undefined;
      const otherId = norm.values.listing_id ? byId.get(keyNorm(norm.values.listing_id)) : undefined;
      if ((otherMls && otherMls.id !== match.id) || (otherId && otherId.id !== match.id))
        a.errors.push({ field: "row", message: "Identifier already belongs to another listing" });
    }

    const dupKeys = [mlsRaw && `mls:${mlsRaw}`, idRaw && `id:${idRaw}`].filter(Boolean) as string[];
    const isDup = dupKeys.some((k) => seen.has(k));

    if (r.excluded) a.class = "excluded";
    else if (isDup) {
      a.class = "duplicate";
      a.warnings.push({ field: "row", message: "Same identifier appears earlier in this file — this row will be skipped" });
    } else if (a.errors.length) a.class = "invalid";
    else if (match) {
      for (const f of norm.provided) {
        const to = (norm.values as Record<string, unknown>)[f];
        const from = (match.values as Record<string, unknown>)[f];
        if (!same(from, to)) a.changes.push({ field: f, from: from ?? null, to });
      }
      a.class = a.changes.length ? "update" : "unchanged";
    } else a.class = "new";

    if (!r.excluded && !isDup) dupKeys.forEach((k) => seen.add(k));
    out.push(a);
  }

  const summary: AnalysisSummary = {
    total: out.length,
    new: out.filter((r) => r.class === "new").length,
    update: out.filter((r) => r.class === "update").length,
    unchanged: out.filter((r) => r.class === "unchanged").length,
    duplicate: out.filter((r) => r.class === "duplicate").length,
    invalid: out.filter((r) => r.class === "invalid").length,
    excluded: out.filter((r) => r.class === "excluded").length,
    missingInfo: out.filter((r) => r.class !== "excluded" && r.warnings.some((w) => /not provided/.test(w.message))).length,
    potentiallyInactive: existing
      .filter((e) => !e.is_demo && ["active", "coming_soon", "pending"].includes(e.status) && !presentIds.has(e.id))
      .map((e) => ({ id: e.id, label: `${e.street_address}, ${e.city}`, key: e.mls_number ?? e.listing_id ?? "", status: e.status })),
  };
  return { rows: out, summary };
}
