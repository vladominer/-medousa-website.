"use server";
import { z } from "zod";
import { db } from "@/lib/db";
import { clientIp, hashIp, rateLimit } from "@/lib/security";
import { fieldErrors, looksLikeSpam, zEmail, zName, zOptionalPhone, zPhone, type FormState } from "@/lib/forms";
import { SHOWING_CONFIRMATION, sendContactNotification, sendSellerNotification, sendShowingConfirmation, sendShowingNotification } from "@/lib/email";
import { fullAddress, getListingById } from "@/lib/listings";

const RATE_MSG = "You've sent several requests in a short time. Please wait a few minutes or email info@medousadevelopers.com.";
const SPAM_MSG = "We couldn't submit your request. Please try again, or email info@medousadevelopers.com.";

async function guard(fd: FormData, bucket: string): Promise<{ ipHash: string } | FormState> {
  const ipHash = hashIp(await clientIp());
  if (looksLikeSpam(fd)) return { ok: false, message: SPAM_MSG };
  if (!(await rateLimit(`${bucket}:${ipHash}`, 5, 600))) return { ok: false, message: RATE_MSG };
  return { ipHash };
}

const today = () => new Date(new Date().toLocaleString("en-US", { timeZone: "America/Detroit" })).toISOString().slice(0, 10);
const zDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date.").refine((d) => d >= today(), "Choose a future date.");
const zTime = z.string().trim().min(1, "Choose a time.").max(40);

const ShowingSchema = z.object({
  listing: z.string().uuid(),
  full_name: zName,
  email: zEmail,
  phone: zPhone,
  preferred_date: zDate,
  preferred_time: zTime,
  alt_date: zDate,
  alt_time: zTime,
  comments: z.string().trim().min(1, "Please add a comment (for example, questions or who will attend).").max(3000),
});

export async function requestShowing(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = ShowingSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { ok: false, message: "Please correct the highlighted fields.", errors: fieldErrors(parsed.error) };
  const g = await guard(fd, "showing");
  if (!g || !("ipHash" in g)) return g as FormState;
  const d = parsed.data;
  const listing = await getListingById(d.listing);
  if (!listing || !listing.is_published) return { ok: false, message: "This property is no longer available for showings." };

  const address = fullAddress(listing);
  const [row] = await db()<{ id: string; created_at: Date }[]>`
    insert into showing_requests (listing_uuid, property_address, listing_ref, mls_number, full_name, email, phone,
      preferred_date, preferred_time, alt_date, alt_time, comments, ip_hash)
    values (${listing.id}, ${address}, ${listing.listing_id}, ${listing.mls_number}, ${d.full_name}, ${d.email}, ${d.phone},
      ${d.preferred_date}, ${d.preferred_time}, ${d.alt_date}, ${d.alt_time}, ${d.comments}, ${g.ipHash})
    returning id, created_at`;

  const data = { ...d, id: row.id, created_at: row.created_at, property_address: address, listing_ref: listing.listing_id, mls_number: listing.mls_number, slug: listing.slug };
  const sent = await sendShowingNotification(data);
  // The request is preserved either way; a failed notification is flagged for the administrator.
  await db()`update showing_requests set notification_status = ${sent.ok ? "sent" : "failed"}, notification_error = ${sent.error ?? null} where id = ${row.id}`;
  await sendShowingConfirmation(data);
  return { ok: true, message: SHOWING_CONFIRMATION };
}

const SellerSchema = z.object({
  kind: z.enum(["consultation", "valuation"]).default("consultation"),
  full_name: zName,
  email: zEmail,
  phone: zPhone,
  property_address: z.string().trim().min(5, "Please enter the property address.").max(300),
  property_type: z.string().trim().max(60).optional().default(""),
  timeline: z.string().trim().max(60).optional().default(""),
  comments: z.string().trim().max(3000).optional().default(""),
});

export async function submitSellerInquiry(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = SellerSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { ok: false, message: "Please correct the highlighted fields.", errors: fieldErrors(parsed.error) };
  const g = await guard(fd, "seller");
  if (!g || !("ipHash" in g)) return g as FormState;
  const d = parsed.data;
  const [row] = await db()<{ id: string; created_at: Date }[]>`
    insert into seller_inquiries (kind, full_name, email, phone, property_address, property_type, timeline, comments, ip_hash)
    values (${d.kind}, ${d.full_name}, ${d.email}, ${d.phone}, ${d.property_address}, ${d.property_type || null},
            ${d.timeline || null}, ${d.comments || null}, ${g.ipHash})
    returning id, created_at`;
  const sent = await sendSellerNotification({ ...d, property_type: d.property_type || null, timeline: d.timeline || null, comments: d.comments || null, id: row.id, created_at: row.created_at });
  await db()`update seller_inquiries set notification_status = ${sent.ok ? "sent" : "failed"}, notification_error = ${sent.error ?? null} where id = ${row.id}`;
  return {
    ok: true,
    message: "Thank you. Your inquiry has been received and a member of our team will contact you shortly to discuss your property.",
  };
}

const ContactSchema = z.object({
  kind: z.enum(["contact", "consultation"]).default("contact"),
  full_name: zName,
  email: zEmail,
  phone: zOptionalPhone.optional().default(""),
  interest: z.string().trim().max(60).optional().default(""),
  preferred_contact: z.string().trim().max(30).optional().default(""),
  message: z.string().trim().min(5, "Please include a short message.").max(5000),
});

export async function submitContact(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = ContactSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { ok: false, message: "Please correct the highlighted fields.", errors: fieldErrors(parsed.error) };
  const g = await guard(fd, "contact");
  if (!g || !("ipHash" in g)) return g as FormState;
  const d = parsed.data;
  if (d.kind === "consultation" && !d.phone) return { ok: false, message: "Please correct the highlighted fields.", errors: { phone: "Please enter a phone number so we can arrange your consultation." } };
  const [row] = await db()<{ id: string; created_at: Date }[]>`
    insert into contact_inquiries (kind, full_name, email, phone, interest, preferred_contact, message, ip_hash)
    values (${d.kind}, ${d.full_name}, ${d.email}, ${d.phone || null}, ${d.interest || null}, ${d.preferred_contact || null}, ${d.message}, ${g.ipHash})
    returning id, created_at`;
  const sent = await sendContactNotification({ ...d, phone: d.phone || null, interest: d.interest || null, preferred_contact: d.preferred_contact || null, id: row.id, created_at: row.created_at });
  await db()`update contact_inquiries set notification_status = ${sent.ok ? "sent" : "failed"}, notification_error = ${sent.error ?? null} where id = ${row.id}`;
  return {
    ok: true,
    message:
      d.kind === "consultation"
        ? "Thank you. Your consultation request has been received. Our team will contact you to arrange a time."
        : "Thank you for reaching out. Your message has been received and our team will respond shortly.",
  };
}
