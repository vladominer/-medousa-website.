export const fmtPrice = (n: number | null | undefined) =>
  n === null || n === undefined ? "Price not provided" : n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export const fmtNum = (n: number | null | undefined) => (n === null || n === undefined ? null : n.toLocaleString("en-US"));

export function fmtBaths(n: number | null | undefined) {
  if (n === null || n === undefined) return null;
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

export function fmtDate(d: string | Date | null | undefined, opts: Intl.DateTimeFormatOptions = { month: "long", day: "numeric", year: "numeric" }) {
  if (!d) return null;
  const date = typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(`${d}T12:00:00`) : new Date(d);
  return date.toLocaleDateString("en-US", { timeZone: "America/Detroit", ...opts });
}

export function fmtDateTime(d: Date | string | null | undefined) {
  if (!d) return "—";
  return new Date(d).toLocaleString("en-US", { timeZone: "America/Detroit", dateStyle: "medium", timeStyle: "short" });
}

/** Responsive Unsplash URL helper — other hosts are returned unchanged. */
export function imgSrc(url: string, width: number) {
  if (/^https:\/\/images\.unsplash\.com\//.test(url)) {
    const u = new URL(url);
    u.searchParams.set("w", String(width));
    u.searchParams.set("q", "78");
    u.searchParams.set("auto", "format");
    u.searchParams.set("fit", "crop");
    return u.toString();
  }
  return url;
}

export function imgSrcSet(url: string, widths = [480, 800, 1200, 1600, 2200]) {
  if (!/^https:\/\/images\.unsplash\.com\//.test(url)) return undefined;
  return widths.map((w) => `${imgSrc(url, w)} ${w}w`).join(", ");
}
