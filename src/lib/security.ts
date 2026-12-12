import { sessionSecret } from "./env";
import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { db } from "./db";

export async function clientIp(): Promise<string> {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] || h.get("x-real-ip") || "unknown").trim();
}

/** One-way hash of the visitor IP — lets us rate-limit/spot abuse without storing raw IPs. */
export function hashIp(ip: string) {
  return createHash("sha256").update(`${sessionSecret() ?? ""}|${ip}`).digest("hex").slice(0, 32);
}

/**
 * Fixed-window rate limiter backed by Postgres (works across serverless instances).
 * Returns true when the request is allowed.
 */
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const sql = db();
  const windowStart = new Date(Math.floor(Date.now() / (windowSeconds * 1000)) * windowSeconds * 1000);
  const [row] = await sql<{ count: number }[]>`
    insert into rate_limits (key, window_start, count) values (${key}, ${windowStart}, 1)
    on conflict (key, window_start) do update set count = rate_limits.count + 1
    returning count`;
  if (Math.random() < 0.02) await sql`delete from rate_limits where window_start < now() - interval '1 day'`;
  return row.count <= limit;
}

export async function audit(actor: string | null, action: string, entity?: string, entityId?: string | null, details?: unknown) {
  await db()`insert into audit_log (actor, action, entity, entity_id, details)
             values (${actor}, ${action}, ${entity ?? null}, ${entityId ?? null}, ${details === undefined ? null : db().json(details as never)})`;
}
