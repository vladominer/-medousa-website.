import postgres from "postgres";
import { databaseUrl } from "./env";

declare global {
  // eslint-disable-next-line no-var
  var __medousaSql: postgres.Sql | undefined;
}

function create() {
  const url = databaseUrl();
  if (!url) throw new Error("DATABASE_URL is not set");
  return postgres(url, {
    max: Number(process.env.DATABASE_POOL_SIZE || 10),
    idle_timeout: 20,
    // Supabase and other hosted databases require TLS; local development does not
    ssl: /@(localhost|127\.0\.0\.1)[:/]/.test(url) || /sslmode=disable/.test(url) ? false : "require",
    prepare: !/pooler\.supabase\.com:6543|-pooler\./.test(url), // transaction poolers (Supabase 6543, Neon -pooler) can't use prepared statements
    types: {
      numeric: { to: 1700, from: [1700], serialize: (v: unknown) => String(v), parse: (v: string) => Number(v) },
      // keep SQL dates as plain YYYY-MM-DD strings (no timezone shifting)
      date: { to: 1082, from: [1082], serialize: (v: unknown) => String(v), parse: (v: string) => v },
    },
    onnotice: () => {},
  });
}

/** Shared connection pool (re-used across hot reloads in dev). Created on first use. */
export function db(): postgres.Sql {
  if (!globalThis.__medousaSql) globalThis.__medousaSql = create();
  return globalThis.__medousaSql;
}
