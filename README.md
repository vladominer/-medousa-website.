# Medousa Developers Realty — Website

Brokerage website for Medousa Developers Realty, built for the Michigan market. It includes:

- the public site, with property search and a page for each property
- showing, seller, contact and consultation forms, all emailed to **info@medousadevelopers.com**
- a password-protected admin dashboard
- the weekly CSV/Excel **Listing Import Center**

**Stack:** Next.js 15 (App Router), Tailwind CSS 4, PostgreSQL (Supabase in production), Resend for email, ExcelJS / PapaParse for spreadsheets.

---

## 1. What you must provide before launch

| Item | Where it goes | Why |
|---|---|---|
| Supabase project (Postgres) connection string | `DATABASE_URL` | Stores listings, inquiries and settings |
| Resend API key + verified sending domain (`medousadevelopers.com`) | `RESEND_API_KEY`, `EMAIL_FROM` | Delivers inquiry notifications |
| A long random secret (`openssl rand -base64 48`) | `SESSION_SECRET` | Signs administrator sessions |
| Inbox for inquiry alerts, if not info@medousadevelopers.com (optional) | `NOTIFY_EMAIL` | Showing requests and inquiries are delivered here. Visitors still see info@medousadevelopers.com. |
| Production URL, e.g. `https://www.medousadevelopers.com` | `NEXT_PUBLIC_SITE_URL` | Canonical URLs, sitemap, links in emails |
| First admin email + strong password | `ADMIN_EMAIL`, `ADMIN_PASSWORD` (setup only) | Creates the first administrator |
| Verified brokerage details: legal name, MI broker license #, address, phone, supervising broker, agents and their license #s | Admin → Brokerage Information | Michigan advertising disclosure (MCL 339.2512e) |
| Official MCL 339.2517 agency disclosure form and MCL 565.957 Seller's Disclosure Statement (PDF) | Admin → Legal Disclosures | Official forms. The site never invents them. |
| Broker and Michigan counsel review of every legal page | Admin → Legal Disclosures (review checkboxes) | Required before launch |

All secrets are server-side environment variables. They are never sent to the browser.

## 2. Local development

```bash
npm install
cp .env.example .env.local      # fill in values
npm run db:migrate              # creates tables + row-level security
npm run db:seed                 # legal drafts, 10 DEMO listings, first admin
npm run dev                     # http://localhost:3000, admin at /admin
```

## 3. Deploying (Vercel + Supabase recommended)

1. Create a Supabase project. Copy the **Session pooler** connection string into `DATABASE_URL`.
2. Import the repository into Vercel and set the environment variables from section 1.
3. Deploy. Vercel runs `npm run vercel-build`, which creates or updates the database tables, loads the legal drafts and the first admin, and then builds the site. You don't run anything by hand.
   - Demo listings are loaded on the first deploy only, so deleting them is never undone by a later deploy. To skip them entirely, add `SEED_DEMO=0` to the environment variables before the first deploy.
   - Connections to any database other than localhost use TLS.
4. In Resend, add and verify the `medousadevelopers.com` domain (DNS records). Then go to Admin → Website Settings → **Send test email** and confirm it arrives.
5. Work through Admin → **Launch Checklist**. The site shows a development banner and stays hidden from search engines (`noindex`, and `robots.txt` disallows everything) until every item passes and you click **Launch website**.

## 4. Weekly listing import

Go to Admin → **Listing Import Center** and upload a `.csv` or `.xlsx` file. Download the template there for the exact column names. Common alternatives such as *List Price, Beds, Baths, Sq Ft, Address, MLS ID* are recognised automatically.

1. **Upload.** The file type is checked by content as well as extension. Limits are 10 MB and 5,000 rows.
2. **Analysis and mapping.** Columns are matched automatically. You can change any match, and your choices are remembered for next week.
3. **Preview.** Counts of new, to-update, unchanged, duplicate, missing-info, invalid and possibly-inactive listings.
4. **Validation.** Invalid rows are never published. You can correct them inline or exclude them.
5. **IMPORT AND UPDATE LISTINGS.** Everything runs in a single database transaction.
   - Listings are matched by MLS number first, then listing ID.
   - A blank cell never overwrites existing data.
   - Featured status only changes if the `is_featured` cell has a value.
6. **Missing listings.** Listings that are not in the new file are flagged under Listings → "Needs review". You then choose Keep active, Mark inactive or Unpublish. Nothing is deleted or deactivated automatically.
7. **Report.** On screen, downloadable as CSV, and kept permanently in Import history.
   - **Roll back** restores every listing the most recent import touched.

Photos go in `image_urls` as https links separated by `|`. You can also upload photos per listing in Admin → Listings.

**3D tours and 360° photos.**
- Put a tour link in the `virtual_tour_url` column, or in the listing's "3D / virtual tour link" field in the admin. A **Walk through in 3D** section then appears on the property page, and the card gets a "3D tour" badge.
  - Accepted: Matterport, Zillow 3D Home, iGUIDE, Kuula, CloudPano, Giraffe360, RICOH360, YouTube and Vimeo. Any other link is rejected.
  - The tour only loads when a visitor clicks **Start 3D tour**.
- Any photo with an exact 2:1 shape (the format 360° cameras produce) is detected automatically. It gets a "360° view" badge and a **View in 360°** button in the full-screen gallery.

Legacy `.xls` files are not accepted: save them as `.xlsx` first. Formula injection is neutralised on import and on every CSV export.

## 5. Homepage 3D experience

- The homepage hero is an interactive 3D scene. Visitors choose a **Modern Villa**, **Family House** or **City Penthouse**, watch the camera circle it, and click **Step inside** to look around a furnished interior by dragging or with the arrow keys.
  - These are illustrative models, labelled on screen as not actual listings.
  - The code is in `src/components/site/Hero3D.tsx` and `src/components/site/three/homes.ts`.
- The closing banner shows the logo as a slowly turning 3D tile. Both faces use the original logo image unchanged.
- Sections lift into place on scroll, and property cards tilt toward the mouse (`src/components/site/DepthFX.tsx`).
- Visitors who ask their device for reduced motion get a still version. Where 3D graphics are unavailable, the hero photo is shown instead.

## 6. Demo listings

Ten fictional listings (`is_demo`) are labelled DEMO in the admin and "Demonstration listing" on the public site. Remove them with Admin → Website Settings → **Permanently delete demo data**, or `npm run demo:purge`.

## 7. Tests

```bash
npm test             # import engine unit + database integration tests (uses database medousa_test)
npm run build && npm start
npm run test:e2e     # browser end-to-end checks against http://localhost:3000
```

- The integration tests expect a `medousa_test` database. Run migrations against it first.
- The end-to-end test signs in with `ADMIN_EMAIL` / `ADMIN_PASSWORD` and creates test records. Run it against a development database, never production.

## 8. Security notes

- Admin passwords are hashed with Argon2id. Sessions are httpOnly signed cookies, re-checked against the database on every request. Changing a password signs out all sessions.
- Login is rate-limited per IP address and per account. Public forms use a honeypot field, a minimum fill time, per-IP rate limits and server-side validation.
- Every table has row-level security enabled. Supabase's public `anon` role can read only published listing data, and no customer records.
- Uploaded files are checked by magic bytes and size-limited. Admin API routes reject cross-origin requests.
- Admin actions and imports are written to `audit_log`. Every email attempt is written to `email_log`. If an email fails, the inquiry is still saved and flagged in the dashboard with a **Retry email** button.

## 9. Compliance notes

The legal pages are explanatory drafts. They deliberately do not reproduce statutory text, and bracketed placeholders keep the launch checklist blocked. All statutory language, disclosure forms, brokerage advertising and compliance settings must be reviewed by the supervising Michigan broker and qualified Michigan real estate counsel before launch. The website is not a substitute for the written agency disclosure or for informed written consent to dual agency.
