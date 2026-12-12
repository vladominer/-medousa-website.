import { ActionForm } from "./ActionForm";
import { saveListing } from "@/app/admin/actions";
import { PROPERTY_TYPES, STATUS_LABEL } from "@/lib/constants";
import type { Listing } from "@/lib/listings";

function F({ name, label, def, type = "text", required, wide, step, hint }: { name: string; label: string; def?: unknown; type?: string; required?: boolean; wide?: boolean; step?: string; hint?: string }) {
  return (
    <label className={`block ${wide ? "sm:col-span-2 lg:col-span-3" : ""}`}>
      <span className="field-label">{label}{required && <span className="text-burgundy"> *</span>}</span>
      <input name={name} type={type} step={step} defaultValue={def === null || def === undefined ? "" : String(def)} required={required} className="field" />
      {hint && <span className="mt-1 block text-xs text-ash">{hint}</span>}
    </label>
  );
}

export function ListingForm({ l }: { l?: Listing }) {
  return (
    <ActionForm action={saveListing} submit={l ? "Save changes" : "Create listing"}>
      {l && <input type="hidden" name="id" value={l.id} />}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <F name="mls_number" label="MLS number" def={l?.mls_number} hint="Preferred unique ID used to match weekly imports" />
        <F name="listing_id" label="Listing ID" def={l?.listing_id} hint="Generated automatically if both IDs are blank" />
        <label className="block"><span className="field-label">Status *</span>
          <select name="status" defaultValue={l?.status ?? "active"} className="field">{Object.entries(STATUS_LABEL).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
        <F name="street_address" label="Street address" def={l?.street_address} required />
        <F name="city" label="City" def={l?.city} required />
        <div className="grid grid-cols-2 gap-3"><F name="state" label="State" def={l?.state ?? "MI"} required /><F name="zip_code" label="ZIP" def={l?.zip_code} required /></div>
        <F name="price" label="Asking price ($)" def={l?.price} required />
        <label className="block"><span className="field-label">Property type</span>
          <input name="property_type" list="ptypes" defaultValue={l?.property_type ?? ""} className="field" />
          <datalist id="ptypes">{PROPERTY_TYPES.map((t) => <option key={t} value={t} />)}</datalist></label>
        <F name="neighborhood" label="Neighborhood" def={l?.neighborhood} />
        <F name="bedrooms" label="Bedrooms" def={l?.bedrooms} type="number" step="0.5" />
        <F name="bathrooms" label="Bathrooms" def={l?.bathrooms} type="number" step="0.5" />
        <F name="square_feet" label="Square feet" def={l?.square_feet} type="number" />
        <F name="lot_size" label="Lot size" def={l?.lot_size} />
        <F name="year_built" label="Year built" def={l?.year_built} type="number" />
        <F name="annual_taxes" label="Annual property taxes ($)" def={l?.annual_taxes} />
        <F name="listing_date" label="Listing date" def={l?.listing_date} type="date" />
        <F name="open_house_date" label="Open house date" def={l?.open_house_date} type="date" />
        <F name="open_house_time" label="Open house time" def={l?.open_house_time} />
        <label className="block sm:col-span-2 lg:col-span-3"><span className="field-label">3D / virtual tour link</span>
          <input name="virtual_tour_url" type="url" defaultValue={l?.virtual_tour_url ?? ""} placeholder="https://my.matterport.com/show/?m=…" className="field" />
          <span className="mt-1 block text-xs text-ash">Optional. Matterport, Zillow 3D Home, iGUIDE, Kuula, CloudPano, Giraffe360, RICOH360, YouTube or Vimeo.</span></label>
        <F name="latitude" label="Latitude" def={l?.latitude} />
        <F name="longitude" label="Longitude" def={l?.longitude} />
        <label className="block sm:col-span-2 lg:col-span-3"><span className="field-label">Description</span>
          <textarea name="description" rows={6} defaultValue={l?.description ?? ""} className="field" /></label>
        <label className="block sm:col-span-2 lg:col-span-3"><span className="field-label">Features (one per line)</span>
          <textarea name="features" rows={4} defaultValue={l?.features.join("\n") ?? ""} className="field" /></label>
        <div className="flex flex-wrap gap-6 sm:col-span-2 lg:col-span-3">
          {([["is_published", "Published on website", l ? l.is_published : true], ["is_featured", "Featured on homepage", l?.is_featured], ["waterfront", "Waterfront", l?.waterfront], ["new_construction", "New construction", l?.new_construction]] as const).map(([n, t, d]) => (
            <label key={n} className="flex items-center gap-2 text-sm"><input type="checkbox" name={n} defaultChecked={!!d} className="h-4 w-4 accent-burgundy" />{t}</label>
          ))}
        </div>
      </div>
    </ActionForm>
  );
}
