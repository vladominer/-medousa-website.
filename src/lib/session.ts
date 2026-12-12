// Edge-safe session token helpers (used by middleware and server code).
import { SignJWT, jwtVerify } from "jose";
import { sessionSecret } from "./env";

export const SESSION_COOKIE = "medousa_admin";
export const SESSION_TTL_SECONDS = 60 * 60 * 12;

function key() {
  const s = sessionSecret();
  if (!s) throw new Error("SESSION_SECRET must be set to at least 32 characters");
  return new TextEncoder().encode(s);
}

export interface SessionPayload {
  sub: string; // admin id
  email: string;
  v: number; // session version (bumped on password change / sign-out-everywhere)
}

export async function signSession(p: SessionPayload) {
  return new SignJWT({ email: p.email, v: p.v })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(p.sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(key());
}

export async function verifySession(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ["HS256"] });
    if (!payload.sub) return null;
    return { sub: payload.sub, email: String(payload.email), v: Number(payload.v) };
  } catch {
    return null;
  }
}
