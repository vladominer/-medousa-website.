import { db } from "./db";

export * from "./constants";
import { LUXURY_PRICE, PUBLIC_STATUSES, type ListingStatus } from "./constants";

export interface ListingImage {
  id: string;
  url: string;
  alt: string | null;
  position: number;
  source: string;
}

export interface Listing {
  id: string;
  listing_id: string | null;
  mls_number: string | null;
  slug: string;
  status: ListingStatus;
  price: number | null;
  street_address: string;
  city: string;
  state: string;
  zip_code: string;
  neighborhood: string | null;
  property_type: string | null;
  bedrooms: number | null;
  bathrooms: number | null;
  square_feet: number | null;
  lot_size: string | null;
  year_built: number | null;
  annual_taxes: number | null;
  description: string | null;
  features: string[];
  virtual_tour_url: string | null;
  latitude: number | null;
  longitude: number | null;
  waterfront: boolean | null;
  new_construction: boolean | null;
  is_featured: boolean;
  is_published: boolean;
  is_demo: boolean;
  listing_date: string | null;
  open_house_date: string | null;
  open_house_time: string | null;
  review_flag: string | null;
  review_batch_id: string | null;
  last_imported_at: Date | null;
  created_at: Date;
  updated_at: Date;
  cover_url?: string | null;
  image_count?: number;
}

export interface SearchParams {
  q?: string;
  minPrice?: number;
  maxPrice?: number;
  type?: string;
  beds?: number;
  baths?: number;
  minSqft?: number;
  maxSqft?: number;
  status?: string;
  waterfront?: boolean;
  newConstruction?: boolean;
  openHouse?: boolean;
  category?: string;
  city?: string;
  ids?: string[];
  sort?: "newest" | "price_asc" | "price_desc" | "largest";
  page?: number;
  perPage?: number;
}

function num(v: unknown): number | undefined {
  if (v === undefined || v === null || v === "") return undefined;
  const n = Number(String(v).replace(/[$,\s]/g, ""));
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

/** Parse URL search params into a validated SearchParams object. */
export function parseSearchParams(sp: Record<string, string | string[] | undefined>): SearchParams {
  const g = (k: string) => {
    const v = sp[k];
    return Array.isArray(v) ? v[0] : v;
  };
  const sort = g("sort");
  return {
    q: g("q")?.trim().slice(0, 120) || undefined,
    minPrice: num(g("minPrice")),
    maxPrice: num(g("maxPrice")),
    type: g("type") || undefined,
    beds: num(g("beds")),
    baths: num(g("baths")),
    minSqft: num(g("minSqft")),
    maxSqft: num(g("maxSqft")),
    status: g("status") || undefined,
    waterfront: g("waterfront") === "1",
    newConstruction: g("newConstruction") === "1",
    openHouse: g("openHouse") === "1",
    category: g("category") || undefined,
    sort: sort === "price_asc" || sort === "price_desc" || sort === "largest" ? sort : "newest",
    page: Math.max(1, Math.floor(num(g("page")) || 1)),
  };
}

const LISTING_COLUMNS = `l.*,
  (select url from listing_images i where i.listing_id = l.id order by position, created_at limit 1) as cover_url,
  (select count(*)::int from listing_images i where i.listing_id = l.id) as image_count`;

const WATERFRONT_SQL = `(coalesce(l.waterfront,false) or exists (select 1 from unnest(l.features) f where f ilike '%waterfront%' or f ilike '%lakefront%' or f ilike '%riverfront%'))`;
const NEW_CONSTRUCTION_SQL = `(coalesce(l.new_construction,false) or l.property_type ilike '%new construction%' or exists (select 1 from unnest(l.features) f where f ilike '%new construction%'))`;

export async function searchListings(p: SearchParams): Promise<{ items: Listing[]; total: number; page: number; pages: number; perPage: number }> {
  const sql = db();
  const perPage = p.perPage ?? 12;
  const where: string[] = ["l.is_published"];
  const params: unknown[] = [];
  const add = (v: unknown) => {
    params.push(v);
    return `$${params.length}`;
  };

  // Status — active only by default. Withdrawn / inactive are never public.
  const statuses =
    p.status === "any"
      ? ["active", "coming_soon", "pending"]
      : p.status && (PUBLIC_STATUSES as string[]).includes(p.status)
        ? [p.status]
        : ["active"];
  where.push(`l.status = any(${add(statuses)}::text[])`);

  if (p.q) {
    const like = `%${p.q.replace(/[%_\\]/g, (m) => "\\" + m)}%`;
    const ph = add(like);
    where.push(
      `(l.street_address ilike ${ph} or l.city ilike ${ph} or l.zip_code ilike ${ph} or l.neighborhood ilike ${ph} or (l.street_address || ', ' || l.city || ', ' || l.state || ' ' || l.zip_code) ilike ${ph} or l.mls_number = ${add(p.q)})`,
    );
  }
  if (p.city) where.push(`lower(l.city) = lower(${add(p.city)})`);
  if (p.minPrice !== undefined) where.push(`l.price >= ${add(p.minPrice)}`);
  if (p.maxPrice !== undefined) where.push(`l.price <= ${add(p.maxPrice)}`);
  if (p.type) where.push(`l.property_type ilike ${add(p.type)}`);
  if (p.beds !== undefined) where.push(`l.bedrooms >= ${add(p.beds)}`);
  if (p.baths !== undefined) where.push(`l.bathrooms >= ${add(p.baths)}`);
  if (p.minSqft !== undefined) where.push(`l.square_feet >= ${add(p.minSqft)}`);
  if (p.maxSqft !== undefined) where.push(`l.square_feet <= ${add(p.maxSqft)}`);
  if (p.waterfront) where.push(WATERFRONT_SQL);
  if (p.newConstruction) where.push(NEW_CONSTRUCTION_SQL);
  if (p.openHouse) where.push(`l.open_house_date is not null and l.open_house_date >= current_date`);
  if (p.ids) where.push(`l.id = any(${add(p.ids.filter((i) => /^[0-9a-f-]{36}$/i.test(i)))}::uuid[])`);

  switch (p.category) {
    case "luxury":
      where.push(`l.price >= ${LUXURY_PRICE}`);
      break;
    case "modern":
      where.push(
        `(l.description ilike '%modern%' or l.description ilike '%contemporary%' or exists (select 1 from unnest(l.features) f where f ilike '%modern%' or f ilike '%contemporary%'))`,
      );
      break;
    case "waterfront":
      where.push(WATERFRONT_SQL);
      break;
    case "new-construction":
      where.push(NEW_CONSTRUCTION_SQL);
      break;
    case "investment":
      where.push(
        `(l.property_type ilike any(array['%multi%','%duplex%','%income%','%investment%','%commercial%']) or exists (select 1 from unnest(l.features) f where f ilike '%investment%' or f ilike '%income%'))`,
      );
      break;
    case "residential":
      where.push(`(l.property_type ilike any(array['%single%','%condo%','%townhouse%','%residential%']))`);
      break;
  }

  const order =
    p.sort === "price_asc"
      ? "l.price asc nulls last, l.created_at desc"
      : p.sort === "price_desc"
        ? "l.price desc nulls last, l.created_at desc"
        : p.sort === "largest"
          ? "l.square_feet desc nulls last, l.price desc nulls last"
          : "coalesce(l.listing_date, l.created_at::date) desc, l.created_at desc";

  const whereSql = where.join(" and ");
  const [{ count }] = await sql.unsafe<{ count: number }[]>(
    `select count(*)::int as count from listings l where ${whereSql}`,
    params as never[],
  );
  const pages = Math.max(1, Math.ceil(count / perPage));
  const page = Math.min(p.page ?? 1, pages);
  const items = await sql.unsafe<Listing[]>(
    `select ${LISTING_COLUMNS} from listings l where ${whereSql} order by ${order} limit ${perPage} offset ${(page - 1) * perPage}`,
    params as never[],
  );
  return { items: items as unknown as Listing[], total: count, page, pages, perPage };
}

export async function getFeaturedListings(limit = 6): Promise<Listing[]> {
  const sql = db();
  const rows = await sql.unsafe<Listing[]>(
    `select ${LISTING_COLUMNS} from listings l
     where l.is_published and l.is_featured and l.status in ('active','coming_soon','pending')
     order by l.updated_at desc limit ${Number(limit)}`,
  );
  return rows as unknown as Listing[];
}

export async function getLatestListings(limit = 6): Promise<Listing[]> {
  return (await searchListings({ perPage: limit, sort: "newest" })).items;
}

export async function getListingBySlug(slug: string): Promise<(Listing & { images: ListingImage[] }) | null> {
  const sql = db();
  const [row] = await sql.unsafe<Listing[]>(`select ${LISTING_COLUMNS} from listings l where l.slug = $1`, [slug]);
  if (!row) return null;
  const images = await sql<ListingImage[]>`
    select id, url, alt, position, source from listing_images where listing_id = ${row.id} order by position, created_at`;
  return { ...(row as unknown as Listing), images: [...images] };
}

export async function getListingById(id: string): Promise<(Listing & { images: ListingImage[] }) | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const sql = db();
  const [row] = await sql.unsafe<Listing[]>(`select ${LISTING_COLUMNS} from listings l where l.id = $1`, [id]);
  if (!row) return null;
  const images = await sql<ListingImage[]>`
    select id, url, alt, position, source from listing_images where listing_id = ${row.id} order by position, created_at`;
  return { ...(row as unknown as Listing), images: [...images] };
}

/** Cities that genuinely have public, active inventory — used for location pages and the sitemap. */
export async function getInventoryCities(): Promise<{ city: string; slug: string; count: number }[]> {
  const sql = db();
  const rows = await sql<{ city: string; count: number }[]>`
    select initcap(lower(city)) as city, count(*)::int as count from listings
    where is_published and status in ('active','coming_soon','pending')
    group by initcap(lower(city)) order by count desc, city`;
  return rows.map((r) => ({ ...r, slug: citySlug(r.city) }));
}

export function citySlug(city: string) {
  return `${slugify(city)}-mi`;
}

export function slugify(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 90);
}

export function listingSlugBase(l: { street_address: string; city: string; state: string }) {
  return slugify(`${l.street_address} ${l.city} ${l.state}`) || "property";
}

export function fullAddress(l: Pick<Listing, "street_address" | "city" | "state" | "zip_code">) {
  return `${l.street_address}, ${l.city}, ${l.state} ${l.zip_code}`;
}
