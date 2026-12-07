import { searchListings, STATUS_LABEL } from "@/lib/listings";
import { fmtPrice } from "@/lib/format";

export async function GET(req: Request) {
  const ids = (new URL(req.url).searchParams.get("ids") ?? "").split(",").filter((x) => /^[0-9a-f-]{36}$/i.test(x)).slice(0, 100);
  if (!ids.length) return Response.json({ items: [] });
  const res = await searchListings({ ids, status: "any", perPage: 100 });
  const sold = await searchListings({ ids, status: "sold", perPage: 100 });
  const items = [...res.items, ...sold.items].map((l) => ({
    id: l.id, slug: l.slug, price: fmtPrice(l.price), address: l.street_address, city: `${l.city}, ${l.state}`, cover: l.cover_url ?? null, status: STATUS_LABEL[l.status],
  }));
  return Response.json({ items }, { headers: { "Cache-Control": "no-store" } });
}
