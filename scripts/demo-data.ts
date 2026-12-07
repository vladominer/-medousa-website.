/**
 * FICTIONAL demonstration inventory for development. Every record is flagged is_demo = true,
 * labelled DEMO LISTING in the admin and "Demonstration listing" on the public site, and can be
 * removed with `npm run demo:purge` or Admin → Website Settings → Purge demo data.
 * Addresses are invented. Photos are free-to-use Unsplash images.
 */
const U = (id: string) => `https://images.unsplash.com/${id}`;

const EXTERIORS = [
  "photo-1600596542815-ffad4c1539a9",
  "photo-1600585154340-be6161a56a0c",
  "photo-1613490493576-7fde63acd811",
  "photo-1512917774080-9991f1c4c750",
  "photo-1564013799919-ab600027ffc6",
  "photo-1570129477492-45c003edd2be",
  "photo-1568605114967-8130f3a36994",
  "photo-1580587771525-78b9dba3b914",
  "photo-1600047509807-ba8f99d2cdde",
  "photo-1605276374104-dee2a0ed3cd6",
];
const INTERIORS = [
  "photo-1600607687939-ce8a6c25118c",
  "photo-1600566753190-17f0baa2a6c3",
  "photo-1600210492486-724fe5c67fb0",
  "photo-1502672260266-1c1ef2d93688",
  "photo-1484154218962-a197022b5858",
  "photo-1556911220-bff31c812dba",
  "photo-1505691938895-1758d7feb511",
];

export interface DemoListing {
  listing_id: string;
  status: string;
  price: number;
  street_address: string;
  city: string;
  zip_code: string;
  neighborhood: string | null;
  property_type: string;
  bedrooms: number;
  bathrooms: number;
  square_feet: number;
  lot_size: string | null;
  year_built: number | null;
  description: string;
  features: string[];
  waterfront?: boolean;
  new_construction?: boolean;
  is_featured: boolean;
  listing_date: string;
  open_house_date?: string;
  open_house_time?: string;
  images: string[];
}

const imgs = (e: number, ...i: number[]) => [U(EXTERIORS[e]), ...i.map((n) => U(INTERIORS[n]))];

export const DEMO_LISTINGS: DemoListing[] = [
  {
    listing_id: "DEMO-1001", status: "active", price: 2475000, street_address: "1840 Larkspur Hollow Court", city: "Birmingham",
    zip_code: "48009", neighborhood: "Quarton Lake Estates (demo)", property_type: "Single Family", bedrooms: 5, bathrooms: 5.5,
    square_feet: 6120, lot_size: "0.62 acres", year_built: 2019,
    description: "A demonstration listing illustrating how a modern estate is presented. Walls of glass open to a landscaped terrace, a chef's kitchen anchors the main level, and a primary suite occupies its own wing.",
    features: ["Modern architecture", "Chef's kitchen", "Primary suite wing", "Heated three-car garage", "Wine room"],
    is_featured: true, listing_date: "2026-11-28", open_house_date: "2026-12-20", open_house_time: "1:00 PM – 3:00 PM", images: imgs(0, 0, 4, 6),
  },
  {
    listing_id: "DEMO-1002", status: "active", price: 1395000, street_address: "622 Wrenfield Lane", city: "Bloomfield Hills",
    zip_code: "48304", neighborhood: null, property_type: "Single Family", bedrooms: 4, bathrooms: 4.5, square_feet: 4890,
    lot_size: "1.1 acres", year_built: 2008,
    description: "Demonstration listing. A gracious traditional residence set back on a wooded lot, with formal living spaces, a sunlit family room and a finished lower level.",
    features: ["Wooded lot", "Finished lower level", "Two fireplaces", "Covered porch"],
    is_featured: true, listing_date: "2026-11-21", images: imgs(1, 1, 5, 6),
  },
  {
    listing_id: "DEMO-1003", status: "active", price: 3150000, street_address: "4100 Silverbirch Shore Drive", city: "Bloomfield Hills",
    zip_code: "48302", neighborhood: "Lakefront (demo)", property_type: "Single Family", bedrooms: 5, bathrooms: 6, square_feet: 7350,
    lot_size: "0.9 acres", year_built: 2016,
    description: "Demonstration listing. A contemporary lakefront home with a private dock, panoramic water views from every principal room and a lower-level walkout to the shoreline.",
    features: ["Waterfront", "Private dock", "Walkout lower level", "Contemporary design", "Elevator"],
    waterfront: true, is_featured: true, listing_date: "2026-11-30", images: imgs(2, 2, 0, 4),
  },
  {
    listing_id: "DEMO-1004", status: "active", price: 689000, street_address: "915 Amberleigh Avenue", city: "Royal Oak",
    zip_code: "48067", neighborhood: "Downtown Royal Oak (demo)", property_type: "Single Family", bedrooms: 3, bathrooms: 2.5,
    square_feet: 2240, lot_size: "0.16 acres", year_built: 1938,
    description: "Demonstration listing. A thoughtfully updated brick colonial a short walk from downtown, pairing original character with a renovated kitchen and baths.",
    features: ["Renovated kitchen", "Hardwood floors", "Walk to downtown", "Detached garage"],
    is_featured: true, listing_date: "2026-11-18", open_house_date: "2026-12-14", open_house_time: "12:00 PM – 2:00 PM", images: imgs(5, 3, 5),
  },
  {
    listing_id: "DEMO-1005", status: "active", price: 849000, street_address: "2207 Pemberton Ridge Way", city: "Troy",
    zip_code: "48098", neighborhood: null, property_type: "Single Family", bedrooms: 4, bathrooms: 3.5, square_feet: 3480,
    lot_size: "0.34 acres", year_built: 2026,
    description: "Demonstration listing. New construction with an open plan, oversized windows and a covered rear patio, finished with a calm, modern palette.",
    features: ["New construction", "Open floor plan", "Covered patio", "Smart home wiring"],
    new_construction: true, is_featured: true, listing_date: "2026-12-01", images: imgs(9, 1, 4),
  },
  {
    listing_id: "DEMO-1006", status: "active", price: 525000, street_address: "48 Corktown Mews, Unit 3", city: "Detroit",
    zip_code: "48216", neighborhood: "Corktown (demo)", property_type: "Townhouse", bedrooms: 2, bathrooms: 2.5, square_feet: 1780,
    lot_size: null, year_built: 2021,
    description: "Demonstration listing. A modern townhome in a walkable neighborhood with a rooftop terrace, city views and an attached garage.",
    features: ["Rooftop terrace", "City views", "Attached garage", "Modern finishes"],
    is_featured: true, listing_date: "2026-11-25", images: imgs(8, 3, 2),
  },
  {
    listing_id: "DEMO-1007", status: "active", price: 1125000, street_address: "3315 Thornapple Crest", city: "Rochester Hills",
    zip_code: "48306", neighborhood: null, property_type: "Single Family", bedrooms: 5, bathrooms: 4.5, square_feet: 4620,
    lot_size: "0.75 acres", year_built: 2012,
    description: "Demonstration listing. A refined family home backing to mature trees, with a two-story great room, main-floor office and resort-style backyard.",
    features: ["Main-floor office", "Two-story great room", "Backyard patio", "Three-car garage"],
    is_featured: false, listing_date: "2026-11-10", images: imgs(6, 0, 6),
  },
  {
    listing_id: "DEMO-1008", status: "pending", price: 742000, street_address: "1406 Linden Bough Street", city: "Ann Arbor",
    zip_code: "48104", neighborhood: "Burns Park (demo)", property_type: "Single Family", bedrooms: 4, bathrooms: 3, square_feet: 2610,
    lot_size: "0.21 acres", year_built: 1926,
    description: "Demonstration listing. A classic craftsman on a tree-lined street, with a wide front porch, built-ins and a light-filled studio over the garage.",
    features: ["Front porch", "Original built-ins", "Garage studio"],
    is_featured: false, listing_date: "2026-10-30", images: imgs(4, 5, 3),
  },
  {
    listing_id: "DEMO-1009", status: "active", price: 1890000, street_address: "77 Heron Point Lane", city: "Grand Rapids",
    zip_code: "49506", neighborhood: null, property_type: "Single Family", bedrooms: 4, bathrooms: 4, square_feet: 5200,
    lot_size: "1.4 acres", year_built: 2018,
    description: "Demonstration listing. A modern riverfront retreat with expansive glass, a cantilevered deck and a lower level designed for entertaining.",
    features: ["Riverfront", "Modern architecture", "Cantilevered deck", "Home theater"],
    waterfront: true, is_featured: false, listing_date: "2026-11-05", images: imgs(3, 2, 0, 6),
  },
  {
    listing_id: "DEMO-1010", status: "active", price: 615000, street_address: "530 Maple Fold Avenue", city: "Royal Oak",
    zip_code: "48073", neighborhood: null, property_type: "Multi-Family", bedrooms: 6, bathrooms: 4, square_feet: 3100,
    lot_size: "0.19 acres", year_built: 1955,
    description: "Demonstration listing. A well-kept two-unit residence with separate entrances and utilities, offering owner-occupant or investment potential.",
    features: ["Investment opportunity", "Two units", "Separate utilities", "Off-street parking"],
    is_featured: false, listing_date: "2026-11-12", images: imgs(7, 3, 5),
  },
];
