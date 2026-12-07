import "server-only";
import { db } from "./db";
import { NOTIFY_EMAIL } from "./settings";

export function emailConfigured() {
  return !!process.env.RESEND_API_KEY && !!process.env.EMAIL_FROM;
}

export const esc = (s: unknown) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

/** Header/subject lines must never contain newlines (header injection). */
const oneLine = (s: string) => s.replace(/[\r\n]+/g, " ").trim().slice(0, 250);

export interface SendResult {
  ok: boolean;
  error?: string;
  id?: string;
}

/**
 * Sends one email through Resend's HTTPS API. Credentials are only read server-side.
 * Every attempt is written to email_log.
 */
export async function sendEmail(opts: {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  kind: string;
  refTable?: string;
  refId?: string;
}): Promise<SendResult> {
  const subject = oneLine(opts.subject);
  let result: SendResult;
  if (!emailConfigured()) {
    result = { ok: false, error: "Email provider not configured (RESEND_API_KEY / EMAIL_FROM missing)" };
  } else {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM,
          to: [opts.to],
          subject,
          html: opts.html,
          text: opts.text,
          ...(opts.replyTo ? { reply_to: oneLine(opts.replyTo) } : {}),
        }),
        signal: AbortSignal.timeout(15000),
      });
      const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
      result = res.ok ? { ok: true, id: body.id } : { ok: false, error: `Resend ${res.status}: ${body.message ?? "error"}` };
    } catch (e) {
      result = { ok: false, error: `Email request failed: ${(e as Error).message}` };
    }
  }
  try {
    await db()`
      insert into email_log (kind, recipient, subject, status, error, provider_id, ref_table, ref_id)
      values (${opts.kind}, ${opts.to}, ${subject}, ${result.ok ? "sent" : "failed"}, ${result.error ?? null},
              ${result.id ?? null}, ${opts.refTable ?? null}, ${opts.refId ?? null})`;
  } catch (e) {
    console.error("email_log insert failed", e);
  }
  if (!result.ok) console.warn(`[email] ${opts.kind} to ${opts.to} not delivered: ${result.error}`);
  return result;
}

// ---------------------------------------------------------------- templates

function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
}

function layout(title: string, intro: string, rows: [string, string | null | undefined][], footer?: string) {
  const tr = rows
    .filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== "")
    .map(
      ([k, v]) => `<tr>
        <td style="padding:10px 0;border-bottom:1px solid #F1F0EE;color:#777777;font-size:12px;letter-spacing:.08em;text-transform:uppercase;vertical-align:top;width:38%">${esc(k)}</td>
        <td style="padding:10px 0;border-bottom:1px solid #F1F0EE;color:#242424;font-size:15px;white-space:pre-wrap">${esc(v)}</td>
      </tr>`,
    )
    .join("");
  return `<!doctype html><html><body style="margin:0;background:#FAF9F7;font-family:Helvetica,Arial,sans-serif">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FAF9F7;padding:32px 12px"><tr><td align="center">
    <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#FFFFFF">
      <tr><td style="background:#840029;padding:20px 28px">
        <img src="${siteUrl()}/brand/medousa-logo.png" width="64" height="64" alt="Medousa Developers" style="display:block;border:0">
      </td></tr>
      <tr><td style="padding:32px 28px 8px">
        <h1 style="margin:0 0 12px;font-family:Georgia,serif;font-weight:normal;font-size:26px;color:#242424">${esc(title)}</h1>
        <p style="margin:0 0 20px;color:#555;font-size:15px;line-height:1.6">${esc(intro)}</p>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${tr}</table>
      </td></tr>
      <tr><td style="padding:20px 28px 32px;color:#777777;font-size:12px;line-height:1.6">${footer ? esc(footer) : "Sent automatically by the Medousa Developers Realty website."}</td></tr>
    </table>
  </td></tr></table></body></html>`;
}

function text(title: string, rows: [string, string | null | undefined][]) {
  return [title, "", ...rows.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`)].join("\n");
}

function fmtTs(d: Date) {
  return d.toLocaleString("en-US", { timeZone: "America/Detroit", dateStyle: "full", timeStyle: "short" }) + " (Eastern)";
}

export interface ShowingEmailData {
  id: string;
  property_address: string;
  listing_ref: string | null;
  mls_number: string | null;
  slug: string | null;
  full_name: string;
  email: string;
  phone: string;
  preferred_date: string;
  preferred_time: string;
  alt_date: string;
  alt_time: string;
  comments: string;
  created_at: Date;
}

export async function sendShowingNotification(d: ShowingEmailData) {
  const subject = `NEW SHOWING REQUEST – ${d.property_address}`;
  const rows: [string, string | null][] = [
    ["Property", d.property_address],
    ["Listing ID", d.listing_ref],
    ["MLS number", d.mls_number],
    ["Property page", d.slug ? `${siteUrl()}/property/${d.slug}` : null],
    ["Name", d.full_name],
    ["Email", d.email],
    ["Phone", d.phone],
    ["Preferred showing", `${d.preferred_date} at ${d.preferred_time}`],
    ["Alternative showing", `${d.alt_date} at ${d.alt_time}`],
    ["Comments", d.comments],
    ["Submitted", fmtTs(d.created_at)],
  ];
  const intro = "A visitor has requested a private showing. This is a request only — no appointment has been confirmed.";
  return sendEmail({
    to: NOTIFY_EMAIL,
    subject,
    html: layout("New showing request", intro, rows),
    text: text(subject, rows),
    replyTo: d.email,
    kind: "showing_request",
    refTable: "showing_requests",
    refId: d.id,
  });
}

export const SHOWING_CONFIRMATION =
  "Thank you for your interest in this property. Your showing request has been received. Our team will contact you to confirm availability.";

export async function sendShowingConfirmation(d: ShowingEmailData) {
  const rows: [string, string | null][] = [
    ["Property", d.property_address],
    ["Preferred time requested", `${d.preferred_date} at ${d.preferred_time}`],
    ["Alternative time requested", `${d.alt_date} at ${d.alt_time}`],
  ];
  return sendEmail({
    to: d.email,
    subject: `Your showing request – ${d.property_address}`,
    html: layout(
      "We received your request",
      SHOWING_CONFIRMATION,
      rows,
      "This message confirms receipt of your request only. It is not a confirmed appointment.",
    ),
    text: `${SHOWING_CONFIRMATION}\n\n${text("", rows)}\n\nThis message confirms receipt of your request only. It is not a confirmed appointment.`,
    replyTo: NOTIFY_EMAIL,
    kind: "showing_confirmation",
    refTable: "showing_requests",
    refId: d.id,
  });
}

export async function sendSellerNotification(d: {
  id: string; kind: string; full_name: string; email: string; phone: string; property_address: string;
  property_type: string | null; timeline: string | null; comments: string | null; created_at: Date;
}) {
  const label = d.kind === "valuation" ? "PROPERTY VALUATION INQUIRY" : "NEW SELLER INQUIRY";
  const subject = `${label} – ${d.property_address}`;
  const rows: [string, string | null][] = [
    ["Inquiry type", d.kind === "valuation" ? "Property valuation inquiry" : "Seller consultation"],
    ["Name", d.full_name],
    ["Email", d.email],
    ["Phone", d.phone],
    ["Property address", d.property_address],
    ["Property type", d.property_type],
    ["Selling timeline", d.timeline],
    ["Comments", d.comments],
    ["Submitted", fmtTs(d.created_at)],
  ];
  return sendEmail({
    to: NOTIFY_EMAIL,
    subject,
    html: layout(d.kind === "valuation" ? "Valuation inquiry" : "New seller inquiry", "A homeowner has contacted Medousa Developers Realty through the Sell page.", rows),
    text: text(subject, rows),
    replyTo: d.email,
    kind: "seller_inquiry",
    refTable: "seller_inquiries",
    refId: d.id,
  });
}

export async function sendContactNotification(d: {
  id: string; kind: string; full_name: string; email: string; phone: string | null; interest: string | null;
  preferred_contact: string | null; message: string; created_at: Date;
}) {
  const label = d.kind === "consultation" ? "NEW CONSULTATION REQUEST" : "NEW CONTACT INQUIRY";
  const subject = `${label} – ${d.full_name}`;
  const rows: [string, string | null][] = [
    ["Request type", d.kind === "consultation" ? "Consultation request" : "General inquiry"],
    ["Name", d.full_name],
    ["Email", d.email],
    ["Phone", d.phone],
    ["Interested in", d.interest],
    ["Preferred contact", d.preferred_contact],
    ["Message", d.message],
    ["Submitted", fmtTs(d.created_at)],
  ];
  return sendEmail({
    to: NOTIFY_EMAIL,
    subject,
    html: layout(d.kind === "consultation" ? "New consultation request" : "New contact inquiry", "A visitor has contacted Medousa Developers Realty through the website.", rows),
    text: text(subject, rows),
    replyTo: d.email,
    kind: "contact_inquiry",
    refTable: "contact_inquiries",
    refId: d.id,
  });
}

export async function sendImportFailureNotification(d: { batchId: string; filename: string; error: string }) {
  const subject = `LISTING IMPORT FAILED – ${d.filename}`;
  const rows: [string, string | null][] = [
    ["File", d.filename],
    ["Error", d.error],
    ["Import", `${siteUrl()}/admin/import/${d.batchId}`],
    ["Time", fmtTs(new Date())],
  ];
  return sendEmail({
    to: NOTIFY_EMAIL,
    subject,
    html: layout("Listing import failed", "The weekly listing import could not be completed. No listings were changed.", rows),
    text: text(subject, rows),
    kind: "import_failure",
  });
}

export async function sendTestEmail(actor: string) {
  const rows: [string, string | null][] = [["Requested by", actor], ["Time", fmtTs(new Date())]];
  return sendEmail({
    to: NOTIFY_EMAIL,
    subject: "Medousa website – email delivery test",
    html: layout("Email delivery test", "If you are reading this, website notifications are reaching this inbox.", rows),
    text: text("Email delivery test", rows),
    kind: "test",
  });
}
