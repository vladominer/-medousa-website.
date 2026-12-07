import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { getInventoryCities } from "@/lib/listings";
import { absUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const sql = db();
  const listings = await sql<{ slug: string; updated_at: Date }[]>`
    select slug, updated_at from listings where is_published and not is_demo and status in ('active','coming_soon','pending','sold')`;
  const docs = await sql<{ slug: string; updated_at: Date }[]>`select slug, updated_at from legal_documents`;
  const cities = await getInventoryCities();
  const now = new Date();
  return [
    ...["/", "/buy", "/sell", "/listings", "/about", "/contact", "/legal"].map((p) => ({ url: absUrl(p), lastModified: now, changeFrequency: "weekly" as const, priority: p === "/" ? 1 : 0.8 })),
    ...cities.map((c) => ({ url: absUrl(`/homes-for-sale/${c.slug}`), lastModified: now, changeFrequency: "weekly" as const, priority: 0.7 })),
    ...listings.map((l) => ({ url: absUrl(`/property/${l.slug}`), lastModified: l.updated_at, changeFrequency: "weekly" as const, priority: 0.6 })),
    ...docs.map((d) => ({ url: absUrl(`/legal/${d.slug}`), lastModified: d.updated_at, changeFrequency: "yearly" as const, priority: 0.3 })),
  ];
}
