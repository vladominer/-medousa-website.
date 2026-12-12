// Edge-safe access to deployment settings, with sensible fallbacks for one-click hosting.

/** Postgres connection string. Vercel's Neon / Postgres integrations provide DATABASE_URL or POSTGRES_URL. */
export function databaseUrl(): string | undefined {
  return process.env.DATABASE_URL || process.env.POSTGRES_URL || undefined;
}

/**
 * Secret used to sign admin sessions. A dedicated SESSION_SECRET is required before launch (the launch
 * checklist enforces it); until then the private database connection string is used so a fresh
 * deployment works without extra setup.
 */
export function sessionSecret(): string | undefined {
  const s = process.env.SESSION_SECRET;
  if (s && s.length >= 32) return s;
  const db = databaseUrl();
  return db ? `derived-from-database-url:${db}` : undefined;
}

/** Public site address, falling back to the address Vercel assigns. */
export function siteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
  if (vercel) return `https://${vercel}`.replace(/\/$/, "");
  return "http://localhost:3000";
}
