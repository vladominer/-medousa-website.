import { siteUrl as envSiteUrl } from "./env";
export function siteUrl() {
  return envSiteUrl();
}
export const absUrl = (path: string) => `${siteUrl()}${path.startsWith("/") ? path : `/${path}`}`;
