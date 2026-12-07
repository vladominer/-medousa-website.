import { addListingImage, editListingImage } from "@/app/admin/actions";
import type { ListingImage } from "@/lib/listings";
import { ActionForm } from "./ActionForm";
import { Badge } from "./ui";

export function PhotoManager({ listingId, images }: { listingId: string; images: ListingImage[] }) {
  const btn = "border border-line bg-white px-2 py-1 text-xs hover:border-charcoal disabled:opacity-30";
  return (
    <div>
      {images.length === 0 && <p className="mb-4 text-sm text-ash">No photographs yet.</p>}
      <ul className="space-y-3">
        {images.map((img, i) => (
          <li key={img.id} className="flex gap-3 border border-line p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={img.url.includes("unsplash") ? `${img.url}?w=240&q=60` : img.url} alt={img.alt ?? ""} className="h-20 w-28 shrink-0 bg-stone object-cover" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-1">
                {i === 0 && <Badge tone="brand">Cover</Badge>}<Badge>{img.source}</Badge>
              </div>
              <form action={editListingImage} className="flex gap-1">
                <input type="hidden" name="image_id" value={img.id} /><input type="hidden" name="op" value="alt" />
                <input name="alt" defaultValue={img.alt ?? ""} aria-label="Alt text" placeholder="Describe the photo" className="min-w-0 flex-1 border border-line px-2 py-1 text-xs" />
                <button className={btn}>Save</button>
              </form>
              <div className="flex flex-wrap gap-1">
                {(["cover", "up", "down", "delete"] as const).map((op) => (
                  <form key={op} action={editListingImage}>
                    <input type="hidden" name="image_id" value={img.id} /><input type="hidden" name="op" value={op} />
                    <button className={btn} disabled={(op === "up" || op === "cover") && i === 0 || op === "down" && i === images.length - 1}>
                      {op === "cover" ? "Make cover" : op === "up" ? "↑" : op === "down" ? "↓" : "Remove"}
                    </button>
                  </form>
                ))}
              </div>
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-6 border-t border-line pt-5">
        <ActionForm action={addListingImage} submit="Add photos">
          <input type="hidden" name="listing_id" value={listingId} />
          <label className="block"><span className="field-label">Upload photos (JPG, PNG, WebP · 8 MB each)</span>
            <input type="file" name="files" accept="image/jpeg,image/png,image/webp" multiple className="field" /></label>
          <label className="mt-3 block"><span className="field-label">…or add an image link (https://)</span>
            <input name="url" type="url" className="field" placeholder="https://" /></label>
          <p className="mt-2 text-xs text-ash">Photos imported from the spreadsheet are replaced when a later spreadsheet provides new image links. Manually added photos are kept.</p>
        </ActionForm>
      </div>
    </div>
  );
}
