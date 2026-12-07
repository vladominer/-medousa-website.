// Shared constants — safe to import from client components (no server dependencies).
export type ListingStatus = "active" | "coming_soon" | "pending" | "sold" | "withdrawn" | "inactive";

export const STATUS_LABEL: Record<ListingStatus, string> = {
  active: "Active",
  coming_soon: "Coming Soon",
  pending: "Pending",
  sold: "Sold",
  withdrawn: "Withdrawn",
  inactive: "Inactive",
};

/** Statuses a visitor may see on the public site. Withdrawn / inactive listings are never public. */
export const PUBLIC_STATUSES: ListingStatus[] = ["active", "coming_soon", "pending", "sold"];

export const PROPERTY_TYPES = [
  "Single Family",
  "Condominium",
  "Townhouse",
  "Multi-Family",
  "Land",
  "Commercial",
] as const;

export const CATEGORIES = {
  luxury: { label: "Luxury Homes", blurb: "Distinguished residences of exceptional scale and finish." },
  modern: { label: "Modern Homes", blurb: "Clean lines, natural light and contemporary design." },
  waterfront: { label: "Waterfront Properties", blurb: "Lakefront and riverfront living across Michigan." },
  "new-construction": { label: "New Construction", blurb: "Newly built homes, ready for their first chapter." },
  investment: { label: "Investment Properties", blurb: "Multi-family and income-producing opportunities." },
  residential: { label: "Residential Homes", blurb: "Welcoming homes in established neighborhoods." },
} as const;
export type CategoryKey = keyof typeof CATEGORIES;

/** Price at or above which a listing is grouped under "Luxury Homes". */
export const LUXURY_PRICE = 1_000_000;


export const NAV = [
  { href: "/", label: "Home" },
  { href: "/buy", label: "Buy" },
  { href: "/sell", label: "Sell" },
  { href: "/listings", label: "Our Listings" },
  { href: "/about", label: "About Us" },
  { href: "/contact", label: "Contact" },
];

