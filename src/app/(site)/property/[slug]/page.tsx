import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getListingBySlug, fullAddress, citySlug, PUBLIC_STATUSES, STATUS_LABEL, type Listing } from "@/lib/listings";
import { getBrokerage, isLaunched } from "@/lib/settings";
import { currentAdmin } from "@/lib/auth";
import { fmtBaths, fmtDate, fmtNum, fmtPrice } from "@/lib/format";
import { absUrl } from "@/lib/seo";
import { Gallery } from "@/components/site/Gallery";
import { ShowingRequest } from "@/components/site/ShowingRequest";
import { StatusPill } from "@/components/PropertyCard";
import { FavoriteButton } from "@/components/FavoriteButton";
import { JsonLd } from "@/components/JsonLd";
import { VirtualTour } from "@/components/site/VirtualTour";
import { parseTour } from "@/lib/tours";

type Params = Promise<{ slug: string }>;
const load = cache(async (slug: string) => getListingBySlug(slug));

async function visible(l: Listing | null) {
  if (!l) return { ok: false, preview: false };
  const isPublic = l.is_published && (PUBLIC_STATUSES as string[]).includes(l.status);
  if (isPublic) return { ok: true, preview: false };
  return (await currentAdmin()) ? { ok: true, preview: true } : { ok: false, preview: false };
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const l = await load(slug);
  if (!l || !(await visible(l)).ok) return { title: "Property not found", robots: { index: false } };
  const facts = [l.bedrooms && `${fmtBaths(l.bedrooms)} bed`, l.bathrooms && `${fmtBaths(l.bathrooms)} bath`, l.square_feet && `${fmtNum(l.square_feet)} sq ft`].filter(Boolean).join(", ");
  const title = `${l.street_address}, ${l.city}, ${l.state} ${l.zip_code} — ${fmtPrice(l.price)}`;
  const description = `${STATUS_LABEL[l.status]}: ${facts ? `${facts} ` : ""}${l.property_type?.toLowerCase() ?? "property"} for sale at ${fullAddress(l)}. ${l.description?.slice(0, 120) ?? ""}`.trim();
  return {
    title,
    description,
    alternates: { canonical: `/property/${l.slug}` },
    openGraph: { title, description, url: `/property/${l.slug}`, images: l.images.slice(0, 4).map((i) => ({ url: i.url, alt: i.alt ?? title })) },
    twitter: { card: "summary_large_image", title, description },
    robots: l.is_demo || !l.is_published ? { index: false, follow: true } : undefined,
  };
}

function Detail({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="border-b border-line py-3.5">
      <dt className="eyebrow !tracking-[0.18em]">{label}</dt>
      <dd className={`mt-1 text-[15px] ${value ? "text-charcoal" : "text-ash italic"}`}>{value || "Not provided"}</dd>
    </div>
  );
}

export default async function PropertyPage({ params }: { params: Params }) {
  const { slug } = await params;
  const l = await load(slug);
  const vis = await visible(l);
  if (!l || !vis.ok) notFound();
  const [b, launched] = await Promise.all([getBrokerage(), isLaunched()]);
  const address = fullAddress(l);
  const images = l.images.map((i, n) => ({ url: i.url, alt: i.alt || `${l.street_address}, ${l.city} — photo ${n + 1}` }));
  const canShow = ["active", "coming_soon", "pending"].includes(l.status) && l.is_published;

  const ld = {
    "@context": "https://schema.org",
    "@type": "RealEstateListing",
    name: address,
    url: absUrl(`/property/${l.slug}`),
    ...(l.description ? { description: l.description } : {}),
    ...(l.listing_date ? { datePosted: l.listing_date } : {}),
    image: images.slice(0, 8).map((i) => i.url),
    offers: {
      "@type": "Offer",
      ...(l.price ? { price: l.price, priceCurrency: "USD" } : {}),
      availability: l.status === "sold" ? "https://schema.org/SoldOut" : l.status === "pending" ? "https://schema.org/LimitedAvailability" : "https://schema.org/InStock",
      offeredBy: { "@type": "RealEstateAgent", name: b.name },
    },
    about: {
      "@type": l.property_type?.match(/condo|townhouse/i) ? "Apartment" : "SingleFamilyResidence",
      address: { "@type": "PostalAddress", streetAddress: l.street_address, addressLocality: l.city, addressRegion: l.state, postalCode: l.zip_code, addressCountry: "US" },
      ...(l.bedrooms !== null ? { numberOfRooms: l.bedrooms } : {}),
      ...(l.square_feet ? { floorSize: { "@type": "QuantitativeValue", value: l.square_feet, unitCode: "FTK" } } : {}),
      ...(l.latitude !== null && l.longitude !== null ? { geo: { "@type": "GeoCoordinates", latitude: l.latitude, longitude: l.longitude } } : {}),
    },
  };

  return (
    <article className="pt-[76px] lg:pt-[88px]">
      {!l.is_demo && <JsonLd data={ld} />}
      {vis.preview && (
        <div className="bg-[#f3e6c8] px-4 py-2 text-center text-sm text-[#5b4410]">
          Admin preview — this listing is {l.is_published ? STATUS_LABEL[l.status].toLowerCase() : "unpublished"} and not visible to the public.
        </div>
      )}
      {l.is_demo && (
        <div className="bg-charcoal px-4 py-2 text-center text-xs tracking-wide text-white">
          Demonstration listing — fictional property shown for website preview purposes only. Not actual brokerage inventory.
        </div>
      )}
      <div className="container-x pt-6">
        <nav aria-label="Breadcrumb" className="mb-5 text-xs text-ash">
          <Link href="/listings" className="hover:text-charcoal">Our Listings</Link>
          <span className="mx-2">/</span>
          <Link href={`/homes-for-sale/${citySlug(l.city)}`} className="hover:text-charcoal">{l.city}</Link>
          <span className="mx-2">/</span>
          <span className="text-charcoal">{l.street_address}</span>
        </nav>
        <Gallery images={images} title={address} />
      </div>

      <div className="container-x grid gap-14 py-12 lg:grid-cols-[1fr_380px] lg:py-16">
        <div>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <StatusPill status={l.status} className="border border-line" />
              <h1 className="mt-4 text-[40px] leading-[1.02] sm:text-[54px]">{l.street_address}</h1>
              <p className="mt-2 text-lg text-charcoal/70">{l.city}, {l.state} {l.zip_code}{l.neighborhood ? ` · ${l.neighborhood}` : ""}</p>
            </div>
            <div className="flex items-center gap-3">
              {parseTour(l.virtual_tour_url) && (
                <a href="#tour" className="inline-flex h-12 items-center gap-2 border border-charcoal px-4 text-[12px] font-semibold uppercase tracking-[0.14em] transition hover:bg-charcoal hover:text-white">
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M12 2.8 20 7.4v9.2L12 21.2 4 16.6V7.4L12 2.8Z" /><path d="M4 7.4 12 12l8-4.6M12 12v9.2" /></svg>
                  {parseTour(l.virtual_tour_url)!.is3d ? "3D tour" : "Video tour"}
                </a>
              )}
              <FavoriteButton id={l.id} label={address} className="!h-12 !w-12 border border-line" />
            </div>
          </div>
          <div className="mt-8 flex flex-wrap items-end gap-x-10 gap-y-4 border-y border-line py-6">
            <p className="font-serif text-[44px] leading-none">{fmtPrice(l.price)}</p>
            {[["Beds", fmtBaths(l.bedrooms)], ["Baths", fmtBaths(l.bathrooms)], ["Sq Ft", fmtNum(l.square_feet)]].map(([k, v]) => (
              <div key={k}><p className="text-2xl font-semibold">{v ?? "—"}</p><p className="eyebrow mt-1">{k}</p></div>
            ))}
          </div>

          {l.open_house_date && (
            <div className="mt-8 flex items-center gap-4 border border-line bg-white px-5 py-4">
              <span className="eyebrow !text-burgundy">Open house</span>
              <span className="text-[15px]">{fmtDate(l.open_house_date, { weekday: "long", month: "long", day: "numeric" })}{l.open_house_time ? ` · ${l.open_house_time}` : ""}</span>
            </div>
          )}

          {l.virtual_tour_url && <VirtualTour url={l.virtual_tour_url} poster={images[0]?.url} title={address} />}

          <section className="mt-12" aria-labelledby="about-heading">
            <h2 id="about-heading" className="text-4xl">About this property</h2>
            {l.description
              ? <div className="mt-5 space-y-4 text-[17px] leading-relaxed text-charcoal/80">{l.description.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}</div>
              : <p className="mt-5 italic text-ash">A description has not been provided for this property.</p>}
          </section>

          {l.features.length > 0 && (
            <section className="mt-12" aria-labelledby="features-heading">
              <h2 id="features-heading" className="text-4xl">Features</h2>
              <ul className="mt-5 grid gap-x-8 gap-y-2.5 sm:grid-cols-2">
                {l.features.map((f) => <li key={f} className="flex gap-3 text-[15px]"><span className="mt-2 h-1 w-1 shrink-0 bg-burgundy" />{f}</li>)}
              </ul>
            </section>
          )}

          <section className="mt-12" aria-labelledby="details-heading">
            <h2 id="details-heading" className="text-4xl">Property details</h2>
            <dl className="mt-4 grid gap-x-10 sm:grid-cols-2">
              <Detail label="Price" value={l.price !== null ? fmtPrice(l.price) : null} />
              <Detail label="Status" value={STATUS_LABEL[l.status]} />
              <Detail label="Address" value={l.street_address} />
              <Detail label="City" value={l.city} />
              <Detail label="State" value={l.state} />
              <Detail label="ZIP code" value={l.zip_code} />
              <Detail label="Property type" value={l.property_type} />
              <Detail label="Bedrooms" value={fmtBaths(l.bedrooms)} />
              <Detail label="Bathrooms" value={fmtBaths(l.bathrooms)} />
              <Detail label="Square footage" value={l.square_feet ? `${fmtNum(l.square_feet)} sq ft` : null} />
              <Detail label="Lot size" value={l.lot_size} />
              <Detail label="Year built" value={l.year_built} />
              {l.annual_taxes !== null && <Detail label="Annual property taxes" value={fmtPrice(l.annual_taxes)} />}
              {l.mls_number && <Detail label="MLS number" value={l.mls_number} />}
              {l.listing_date && <Detail label="Listed" value={fmtDate(l.listing_date)} />}
            </dl>
          </section>

          <p className="mt-12 text-xs leading-relaxed text-ash">
            Information is believed to be reliable but is not guaranteed and should be independently verified. Square footage, lot size and
            taxes are approximate. Listing subject to prior sale, change or withdrawal without notice.{" "}
            <Link href="/legal/listing-accuracy" className="underline">Listing accuracy</Link>
          </p>
        </div>

        <aside className="lg:sticky lg:top-[120px] lg:self-start">
          <div className="border border-line bg-white p-7">
            <p className="eyebrow">Interested in this home?</p>
            <p className="mt-2 font-serif text-3xl leading-tight">See it in person.</p>
            <p className="mt-3 text-sm leading-relaxed text-charcoal/70">Request a private showing and a member of our team will contact you to confirm availability.</p>
            <div className="mt-6">
              {canShow ? <ShowingRequest listingId={l.id} address={address} />
                : <p className="border border-line bg-stone px-4 py-3 text-sm">This property is {STATUS_LABEL[l.status].toLowerCase()} and is not available for showings.</p>}
            </div>
            <Link href="/contact" className="btn-outline mt-3 w-full">Ask a Question</Link>
            <div className="mt-7 border-t border-line pt-5 text-sm">
              {/* Brokerage identification (MCL 339.2512e) */}
              <p className="font-semibold">Listed by {b.name}</p>
              <p className="text-ash">Real Estate Broker · {b.fields.phone.value}</p>
              <p className="mt-3 text-xs text-ash">Read the <Link href="/legal/agency-disclosure" className="underline">Michigan agency relationship disclosure</Link> before sharing confidential information.</p>
            </div>
          </div>
        </aside>
      </div>

      {/* Mobile: keep the showing request one tap away */}
      {canShow && (
        <div className={`sticky ${launched ? "bottom-0" : "bottom-8"} z-40 border-t border-line bg-ivory/95 px-5 py-3 backdrop-blur lg:hidden`}>
          <div className="flex items-center gap-4">
            <p className="shrink-0 font-serif text-2xl leading-none">{fmtPrice(l.price)}</p>
            <ShowingRequest listingId={l.id} address={address} className="!px-3" />
          </div>
        </div>
      )}
    </article>
  );
}
