// Permanently removes all DEMO listings (and their photos). Real inventory is never touched.
import postgres from "postgres";
const sslFor = (u: string) => (/@(localhost|127\.0\.0\.1)[:/]/.test(u) || /sslmode=disable/.test(u) ? false : ("require" as const));
const sql = postgres(process.env.DATABASE_URL!, { ssl: sslFor(process.env.DATABASE_URL!) });
const rows = await sql`delete from listings where is_demo returning listing_id`;
await sql`insert into audit_log (actor, action, entity, details) values ('cli', 'demo.purged', 'listings', ${sql.json({ count: rows.length })})`;
console.log(`removed ${rows.length} demo listing(s)`);
await sql.end();
