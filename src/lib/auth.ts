import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { hash, verify } from "@node-rs/argon2";
import { db } from "./db";
import { SESSION_COOKIE, SESSION_TTL_SECONDS, signSession, verifySession } from "./session";

export interface Admin {
  id: string;
  email: string;
  name: string | null;
}

const ARGON = { memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

export const hashPassword = (pw: string) => hash(pw, ARGON);
export const verifyPassword = (h: string, pw: string) => verify(h, pw).catch(() => false);

export function passwordProblems(pw: string): string | null {
  if (pw.length < 12) return "Password must be at least 12 characters.";
  if (!/[a-z]/.test(pw) || !/[A-Z]/.test(pw) || !/[0-9]/.test(pw)) return "Use upper- and lower-case letters and at least one number.";
  return null;
}

/** Returns the signed-in administrator, or null. Re-validates against the database on every call. */
export async function currentAdmin(): Promise<Admin | null> {
  const jar = await cookies();
  const s = await verifySession(jar.get(SESSION_COOKIE)?.value);
  if (!s) return null;
  const [a] = await db()<(Admin & { session_version: number })[]>`
    select id, email, name, session_version from admins where id = ${s.sub}`;
  if (!a || a.session_version !== s.v) return null;
  return { id: a.id, email: a.email, name: a.name };
}

/** Guard for every admin page, server action and API route. */
export async function requireAdmin(): Promise<Admin> {
  const a = await currentAdmin();
  if (!a) redirect("/admin/login");
  return a;
}

/** For JSON API routes: also enforces same-origin to block CSRF. */
export async function requireAdminApi(req: Request): Promise<Admin | Response> {
  const origin = req.headers.get("origin");
  const h = await headers();
  const host = h.get("x-forwarded-host") || h.get("host");
  if (req.method !== "GET" && origin && host && new URL(origin).host !== host) {
    return Response.json({ error: "Cross-origin request blocked" }, { status: 403 });
  }
  const a = await currentAdmin();
  if (!a) return Response.json({ error: "Not authenticated" }, { status: 401 });
  return a;
}

export async function startSession(a: { id: string; email: string; session_version: number }) {
  const token = await signSession({ sub: a.id, email: a.email, v: a.session_version });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function endSession() {
  (await cookies()).delete(SESSION_COOKIE);
}
