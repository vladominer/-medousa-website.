// End-to-end browser test against a running server (default http://localhost:3000).
// Usage: BASE_URL=http://localhost:3000 ADMIN_EMAIL=... ADMIN_PASSWORD=... node tests/e2e.mjs
import { createRequire } from "node:module";
import { execSync } from "node:child_process";
import { writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require("playwright"); } catch { playwright = require(path.join(execSync("npm root -g").toString().trim(), "playwright")); }
const { chromium } = playwright;

const BASE = process.env.BASE_URL || "http://localhost:3000";
const EMAIL = process.env.ADMIN_EMAIL || "admin@example.com";
const PASSWORD = process.env.ADMIN_PASSWORD || "ChangeMe-Dev-2026!";
const SHOTS = process.env.SHOTS_DIR;
const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok, detail }); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`); };
const shot = async (page, name) => { if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true }); } };
const RUN = Date.now().toString(36).toUpperCase();
const future = (days) => new Date(Date.now() + days * 864e5).toISOString().slice(0, 10);

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const pageErrors = [];
page.on("pageerror", (e) => pageErrors.push(e.message));

try {
  // ---------------------------------------------------------------- search
  await page.goto(`${BASE}/`);
  check("homepage headline", await page.getByRole("heading", { name: "Find a Place That Feels Like Home." }).isVisible());
  check("logo present", (await page.locator('img[alt="Medousa Developers"]').count()) > 0);
  await page.locator('select[name="beds"]').first().selectOption("4");
  await page.locator('select[name="maxPrice"]').first().selectOption("2000000");
  await page.getByRole("button", { name: "Search Properties" }).click();
  await page.waitForURL(/\/listings\?/);
  const prices = await page.locator("article p.font-serif").allTextContents();
  const nums = prices.map((p) => Number(p.replace(/[^\d]/g, "")));
  check("hero search applies multiple filters", nums.length > 0 && nums.every((n) => n <= 2000000), `${nums.length} results`);
  await page.selectOption("#sort", "price_asc");
  await page.waitForURL(/sort=price_asc/);
  await page.waitForTimeout(500);
  const asc = (await page.locator("article p.font-serif").allTextContents()).map((p) => Number(p.replace(/[^\d]/g, "")));
  check("sort price low→high", asc.join() === [...asc].sort((a, b) => a - b).join(), asc.join(","));
  await page.goto(`${BASE}/listings?q=zzzznotacity`);
  check("empty results state", await page.getByText("No properties match your search.").isVisible());
  await page.goto(`${BASE}/listings?status=sold`);
  check("sold filter excludes active", !(await page.locator("article").getByText("Active", { exact: true }).count()));
  await page.goto(`${BASE}/listings`);
  check("default search shows only active", (await page.locator("article").getByText("Pending", { exact: true }).count()) === 0);
  await shot(page, "listings");

  // ---------------------------------------------------------------- property + showing request
  await page.locator("article a").first().click();
  await page.waitForURL(/\/property\//);
  const propUrl = page.url();
  check("property page details", await page.getByRole("heading", { name: "Property details" }).isVisible());
  await page.getByRole("button", { name: "Schedule a Private Showing" }).first().click();
  const dlg = page.getByRole("dialog");
  await dlg.getByRole("button", { name: "Request Showing" }).click();
  check("showing form validates required fields", await dlg.getByText("Please correct the highlighted fields.").waitFor({ timeout: 10000 }).then(() => true, () => false));
  await page.waitForTimeout(2600);
  await dlg.getByLabel("Full name").fill("E2E Test Visitor");
  await dlg.getByLabel("Email address").fill("visitor@example.com");
  await dlg.getByLabel("Phone number").fill("(248) 555-0100");
  await dlg.getByLabel("Preferred date").fill(future(5));
  await dlg.getByLabel("Preferred time").selectOption("10:00 AM");
  await dlg.getByLabel("Alternative date").fill(future(6));
  await dlg.getByLabel("Alternative time").selectOption("2:00 PM");
  await dlg.getByLabel("Additional comments").fill("Two adults attending. Pre-approved.");
  await dlg.getByRole("button", { name: "Request Showing" }).click();
  await dlg.getByText("Your showing request has been received").waitFor({ timeout: 15000 });
  check("showing request submitted with confirmation message", true);
  await shot(page, "showing-confirmation");

  // ---------------------------------------------------------------- seller + contact
  await page.goto(`${BASE}/sell`);
  await page.waitForTimeout(2600);
  await page.getByLabel("Full name").fill("E2E Seller");
  await page.getByLabel("Email").fill("seller@example.com");
  await page.getByLabel("Phone").fill("248-555-0101");
  await page.getByLabel("Property address").fill("1 Test Way, Troy, MI 48098");
  await page.getByRole("button", { name: "Request a Consultation" }).click();
  await page.getByText("Your inquiry has been received").waitFor({ timeout: 15000 });
  check("seller inquiry submitted", true);

  await page.goto(`${BASE}/contact?type=consultation`);
  await page.waitForTimeout(2600);
  await page.getByLabel("Full name").fill("E2E Contact");
  await page.getByLabel("Email").fill("contact@example.com");
  await page.getByLabel(/^Phone/).fill("248-555-0102");
  await page.getByLabel(/What would you like to discuss/).fill("Looking to buy in Birmingham next spring.");
  await page.getByRole("button", { name: "Request Consultation" }).click();
  await page.getByText("consultation request has been received").waitFor({ timeout: 15000 });
  check("consultation request submitted", true);

  // ---------------------------------------------------------------- admin security
  const anon = await browser.newContext();
  const ap = await anon.newPage();
  await ap.goto(`${BASE}/admin/showings`);
  check("admin redirects to login when signed out", ap.url().includes("/admin/login"));
  const apiRes = await ap.request.get(`${BASE}/api/admin/export/showing`);
  check("admin API rejects anonymous requests", apiRes.status() === 401, String(apiRes.status()));
  await ap.goto(`${BASE}/admin/login`);
  await ap.getByLabel("Email").fill(EMAIL);
  await ap.getByLabel("Password").fill("wrong-password");
  await ap.getByRole("button", { name: "Sign in" }).click();
  check("wrong password rejected", await ap.getByText("Incorrect email or password.").waitFor({ timeout: 10000 }).then(() => true, () => false));
  await anon.close();

  // ---------------------------------------------------------------- admin
  await page.goto(`${BASE}/admin/login`);
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(`${BASE}/admin`);
  check("admin sign in", true);
  check("development notice shown", await page.getByText("Development notice:").isVisible());
  await shot(page, "admin-overview");

  await page.goto(`${BASE}/admin/showings`);
  check("showing request stored in database and visible in inbox", await page.getByText("E2E Test Visitor").first().isVisible());
  check("failed email flagged for admin", await page.getByText("Email failed").first().isVisible());
  await page.locator("details").filter({ hasText: "E2E Test Visitor" }).first().locator("label", { hasText: "contacted" }).click();
  await page.locator("details").filter({ hasText: "E2E Test Visitor" }).first().locator('textarea[name="notes"]').fill("Called, left voicemail.");
  await page.locator("details").filter({ hasText: "E2E Test Visitor" }).first().getByRole("button", { name: "Save" }).click();
  await page.waitForTimeout(1200);
  await page.reload();
  check("showing status + notes saved", (await page.locator("details").filter({ hasText: "E2E Test Visitor" }).first().locator('textarea[name="notes"]').inputValue()) === "Called, left voicemail.");
  const exp = await page.request.get(`${BASE}/api/admin/export/showing`);
  check("showing export CSV", exp.ok() && (await exp.text()).includes("E2E Test Visitor"));

  // ---------------------------------------------------------------- import wizard (CSV then XLSX re-import)
  const dir = path.join(process.env.TMPDIR || "/tmp", "medousa-e2e");
  mkdirSync(dir, { recursive: true });
  const csv1 = [ // unique IDs per run
    "MLS ID,Status,List Price,Address,City,State,Zip,Beds,Baths,Sq Ft,Photos,Description,Featured",
    `E2E-${RUN}-100,Active,"$799,000",77 Import Lane,Troy,MI,48098,4,3,2900,https://images.unsplash.com/photo-1600596542815-ffad4c1539a9,Imported via e2e,`,
    `E2E-${RUN}-200,Active,1450000,88 Import Court,Birmingham,MI,48009,5,4.5,4400,,Second listing,yes`,
    `E2E-${RUN}-300,Active,,99 Broken Rd,Troy,MI,ABC,,,,,,`,
  ].join("\n");
  writeFileSync(`${dir}/week1.csv`, csv1);
  await page.goto(`${BASE}/admin/import`);
  await page.setInputFiles('input[type="file"]', `${dir}/week1.csv`);
  await page.waitForURL(/\/admin\/import\/[0-9a-f-]{36}/, { timeout: 20000 });
  check("CSV uploaded & analyzed", await page.getByText("Steps 4–5 — Preview & validation").isVisible());
  await shot(page, "import-preview");
  check("invalid record reported", await page.getByText("ZIP Code").first().isVisible());
  await page.getByRole("button", { name: "IMPORT AND UPDATE LISTINGS" }).click();
  await page.getByRole("button", { name: /Confirm: import 2/ }).click();
  await page.getByText("Import complete").waitFor({ timeout: 20000 });
  check("CSV import committed (2 new, 1 failed)", true);
  await shot(page, "import-report");

  // re-upload the same file → no duplicates
  await page.goto(`${BASE}/admin/import`);
  await page.setInputFiles('input[type="file"]', `${dir}/week1.csv`);
  await page.waitForURL(/\/admin\/import\/[0-9a-f-]{36}/, { timeout: 20000 });
  const importBtn = page.getByRole("button", { name: "IMPORT AND UPDATE LISTINGS" });
  check("re-import of same file creates no duplicates", await importBtn.isDisabled(), "button disabled: nothing new");
  await page.getByRole("button", { name: "Discard" }).click({ trial: true });

  // public site shows imported listing
  await page.goto(`${BASE}/listings?q=Import Lane`);
  check("imported listing searchable on public site", await page.getByText("77 Import Lane").first().isVisible());

  await page.goto(`${BASE}/admin/checklist`);
  check("launch blocked while placeholders remain", await page.getByRole("button", { name: "Launch website" }).isDisabled());

  // mobile layout
  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const mp = await m.newPage();
  await mp.goto(`${BASE}/`);
  await mp.getByRole("button", { name: "Open menu" }).click();
  check("mobile menu opens", await mp.getByRole("navigation", { name: "Mobile" }).isVisible());
  await mp.getByRole("button", { name: "Close menu" }).click();
  const overflow = await mp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check("no horizontal overflow on mobile home", overflow <= 0, `${overflow}px`);
  if (SHOTS) await mp.screenshot({ path: `${SHOTS}/mobile-home.png`, fullPage: true });
  await mp.goto(propUrl);
  const o2 = await mp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check("no horizontal overflow on mobile property page", o2 <= 0, `${o2}px`);
  if (SHOTS) await mp.screenshot({ path: `${SHOTS}/mobile-property.png`, fullPage: true });
  await m.close();
} catch (e) {
  check("unexpected error", false, e.message.split("\n")[0]);
  await shot(page, "failure");
} finally {
  check("no uncaught page errors", pageErrors.length === 0, pageErrors.slice(0, 3).join(" | "));
  await browser.close();
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed`);
  process.exit(failed ? 1 : 0);
}
