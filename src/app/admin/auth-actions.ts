"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { endSession, hashPassword, startSession, verifyPassword } from "@/lib/auth";

let dummyHash: Promise<string> | null = null;
import { audit, clientIp, hashIp, rateLimit } from "@/lib/security";

export async function login(_: { error?: string } | null, fd: FormData): Promise<{ error?: string } | null> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  const password = String(fd.get("password") ?? "").slice(0, 200);
  const ip = hashIp(await clientIp());
  // brute-force protection per IP and per account
  if (!(await rateLimit(`login-ip:${ip}`, 10, 900)) || !(await rateLimit(`login-acct:${email}`, 8, 900)))
    return { error: "Too many sign-in attempts. Please wait 15 minutes and try again." };
  const [a] = await db()<{ id: string; email: string; password_hash: string; session_version: number }[]>`
    select id, email, password_hash, session_version from admins where email = ${email}`;
  // always run a hash verification to keep timing consistent
  dummyHash ??= hashPassword("timing-equalizer-not-a-real-password");
  const ok = await verifyPassword(a?.password_hash ?? (await dummyHash), password);
  if (!a || !ok) {
    await audit(email || null, "admin.login_failed", "admin", null, { ip });
    return { error: "Incorrect email or password." };
  }
  await db()`update admins set last_login_at = now() where id = ${a.id}`;
  await audit(a.email, "admin.login", "admin", a.id);
  await startSession(a);
  redirect("/admin");
}

export async function logout() {
  await endSession();
  redirect("/admin/login");
}
