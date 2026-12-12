import ExcelJS from "exceljs";
import { requireAdminApi } from "@/lib/auth";
import { IMPORT_FIELDS, toCsv } from "@/lib/import/core";

const EXAMPLE: Record<string, string | number> = {
  listing_id: "EXAMPLE-ROW", mls_number: "EXAMPLE-DELETE-ME", status: "Active", price: 875000, street_address: "123 Example Street",
  city: "Troy", state: "MI", zip_code: "48098", neighborhood: "Example Neighborhood", property_type: "Single Family",
  bedrooms: 4, bathrooms: 3.5, square_feet: 3200, lot_size: "0.35 acres", year_built: 2015, annual_taxes: 9800,
  description: "EXAMPLE ROW — replace with your listing description.", features: "Finished basement | Three-car garage | Hardwood floors",
  image_urls: "https://example.com/photo1.jpg | https://example.com/photo2.jpg", virtual_tour_url: "https://my.matterport.com/show/?m=EXAMPLE1234", latitude: 42.5803, longitude: -83.1431,
  is_featured: "No", listing_date: "2026-12-01", open_house_date: "2026-12-14", open_house_time: "1:00 PM – 3:00 PM", waterfront: "No", new_construction: "No",
};

const NOTES: Record<string, string> = {
  listing_id: "Unique ID (required if no MLS number)", mls_number: "Preferred unique ID — used to match updates", status: "Active, Coming Soon, Pending, Sold, Withdrawn, Inactive",
  price: "Numbers only or $1,234,567", state: "Two-letter code, e.g. MI", zip_code: "5-digit ZIP", bedrooms: "Number", bathrooms: "Number, e.g. 2.5",
  features: "Separate with | or ;", image_urls: "https:// links separated by |", virtual_tour_url: "Optional: Matterport, Zillow 3D Home, iGUIDE, Kuula, YouTube or Vimeo link", is_featured: "Yes / No — leave blank to keep the website setting",
  listing_date: "YYYY-MM-DD", open_house_date: "YYYY-MM-DD", waterfront: "Yes / No", new_construction: "Yes / No",
};

export async function GET(req: Request) {
  const admin = await requireAdminApi(req);
  if (admin instanceof Response) return admin;
  const format = new URL(req.url).searchParams.get("format") === "xlsx" ? "xlsx" : "csv";
  const headers = IMPORT_FIELDS.map((f) => f.key);
  if (format === "csv") {
    return new Response(toCsv([headers, headers.map((h) => EXAMPLE[h] ?? "")]), {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="medousa-listing-template.csv"' },
    });
  }
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Listings");
  ws.addRow(headers);
  ws.addRow(headers.map((h) => EXAMPLE[h] ?? ""));
  ws.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF840029" } };
  ws.columns.forEach((c, i) => { c.width = Math.max(14, headers[i].length + 4); });
  ws.views = [{ state: "frozen", ySplit: 1 }];
  const help = wb.addWorksheet("Instructions");
  help.addRow(["Column", "Required", "Notes"]).font = { bold: true };
  for (const f of IMPORT_FIELDS) help.addRow([f.key, "essential" in f && f.essential ? "Yes (new listings)" : f.type === "key" ? "One of listing_id / mls_number" : "No", NOTES[f.key] ?? f.label]);
  help.addRow([]);
  help.addRow(["Blank cells never overwrite information already on the website. Delete the example row before uploading."]);
  help.columns = [{ width: 20 }, { width: 30 }, { width: 70 }];
  const buf = await wb.xlsx.writeBuffer();
  return new Response(new Uint8Array(buf as ArrayBuffer), {
    headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": 'attachment; filename="medousa-listing-template.xlsx"' },
  });
}
