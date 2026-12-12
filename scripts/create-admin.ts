// Usage: ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='...' npm run admin:create
// Creates an administrator, or resets the password of an existing one (signing out their sessions).
import postgres from "postgres";
import { hash } from "@node-rs/argon2";
const DB_URL = process.env.DATABASE_URL || process.env.POSTGRES_URL || "";
if (!DB_URL) throw new Error("DATABASE_URL is not set");
const sslFor = (u: string) => (/@(localhost|127\.0\.0\.1)[:/]/.test(u) || /sslmode=disable/.test(u) ? false : ("require" as const));

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const pw = process.env.ADMIN_PASSWORD ?? "";
if (!email || pw.length < 12 || !/[a-z]/.test(pw) || !/[A-Z]/.test(pw) || !/\d/.test(pw)) {
  console.error("Set ADMIN_EMAIL and ADMIN_PASSWORD (12+ chars, upper, lower and a number).");
  process.exit(1);
}
const sql = postgres(DB_URL, { ssl: sslFor(DB_URL) });
const h = await hash(pw, { memoryCost: 19456, timeCost: 2, parallelism: 1 });
await sql`insert into admins (email, name, password_hash) values (${email}, ${process.env.ADMIN_NAME ?? "Administrator"}, ${h})
          on conflict (email) do update set password_hash = excluded.password_hash, session_version = admins.session_version + 1`;
console.log(`administrator ready: ${email}`);
await sql.end();
