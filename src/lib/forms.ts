import { z } from "zod";

export type FormState = { ok: boolean; message: string; errors?: Record<string, string> } | null;

const phoneRe = /^[+()\d\s.\-x]{7,25}$/;
const trim = (max: number) => z.string().trim().max(max);

export const zName = trim(120).min(2, "Please enter your full name.");
export const zEmail = trim(200).email("Please enter a valid email address.");
export const zPhone = trim(25).regex(phoneRe, "Please enter a valid phone number.");
export const zOptionalPhone = trim(25).refine((v) => !v || phoneRe.test(v), "Please enter a valid phone number.");

export function fieldErrors(e: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of e.issues) {
    const k = String(i.path[0] ?? "form");
    if (!out[k]) out[k] = i.message;
  }
  return out;
}

/** Basic bot checks: hidden honeypot field must be empty, and the form must not be submitted instantly. */
export function looksLikeSpam(fd: FormData): boolean {
  if (String(fd.get("website") ?? "").trim()) return true;
  const t = Number(fd.get("_t"));
  if (!t || Date.now() - t < 2500 || Date.now() - t > 1000 * 60 * 60 * 24) return true;
  return false;
}
