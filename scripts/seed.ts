import postgres from "postgres";
import { hash } from "@node-rs/argon2";
import { LEGAL_DOCS } from "./legal-content";
import { DEMO_LISTINGS } from "./demo-data";
const DB_URL = process.env.DATABASE_URL || process.env.POSTGRES_URL || "";
if (!DB_URL) {
  console.log("No database connected yet (DATABASE_URL / POSTGRES_URL) — skipping seed.");
  process.exit(0);
}
const sslFor = (u: string) => (/@(localhost|127\.0\.0\.1)[:/]/.test(u) || /sslmode=disable/.test(u) ? false : ("require" as const));

const sql = postgres(DB_URL, { onnotice: () => {}, ssl: sslFor(DB_URL) });
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

// Legal documents (never overwrite edits)
for (const d of LEGAL_DOCS) {
  await sql`insert into legal_documents (slug, title, summary, body, sort_order)
            values (${d.slug}, ${d.title}, ${d.summary}, ${d.body}, ${d.sort}) on conflict (slug) do nothing`;
}
console.log(`legal documents: ${LEGAL_DOCS.length}`);

// Demo listings (skip with SEED_DEMO=0)
// Seeded once only, so deleting the demo data is never undone by a later deploy.
const [demoDone] = await sql`select 1 from settings where key = 'demo_seeded'`;
if (process.env.SEED_DEMO !== "0" && !demoDone) {
  let n = 0;
  for (const d of DEMO_LISTINGS) {
    const { images, ...rest } = d;
    const slug = slugify(`${d.street_address} ${d.city} MI`);
    const [row] = await sql<{ id: string }[]>`
      insert into listings ${sql({ ...rest, state: "MI", slug, is_demo: true, is_published: true } as never)}
      on conflict (listing_id) do nothing returning id`;
    if (!row) continue;
    n++;
    await sql`insert into listing_images ${sql(
      images.map((url, i) => ({ listing_id: row.id, url, alt: `${d.street_address}, ${d.city} — photo ${i + 1}`, position: i, source: "demo" })),
      "listing_id", "url", "alt", "position", "source",
    )}`;
  }
  console.log(`demo listings inserted: ${n}`);
  await sql`insert into settings (key, value) values ('demo_seeded', 'true'::jsonb) on conflict (key) do nothing`;
}

// First administrator
const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD;
if (email && password) {
  const [exists] = await sql`select 1 from admins where email = ${email}`;
  if (!exists) {
    await sql`insert into admins (email, name, password_hash) values (${email}, 'Administrator',
              ${await hash(password, { memoryCost: 19456, timeCost: 2, parallelism: 1 })})`;
    console.log(`admin created: ${email}`);
  }
} else console.log("ADMIN_EMAIL / ADMIN_PASSWORD not set — no admin created (use npm run admin:create)");

await sql.end();
