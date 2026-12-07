import type { MetadataRoute } from "next";
import { isLaunched } from "@/lib/settings";
import { absUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  if (!(await isLaunched())) return { rules: { userAgent: "*", disallow: "/" } }; // development: keep out of search engines
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/saved"] },
    sitemap: absUrl("/sitemap.xml"),
  };
}
