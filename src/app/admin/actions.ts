"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { hashPassword, passwordProblems, requireAdmin, verifyPassword } from "@/lib/auth";
import { audit } from "@/lib/security";
import { FIELD_KEYS, normalizeRow, type ImportField } from "@/lib/import/core";
import { listingSlugBase } from "@/lib/listings";
import { BROKERAGE_FIELDS, DEFAULT_CONTENT, NOTIFY_EMAIL, setSetting, type Agent, type BrokerageKey, type SiteContent } from "@/lib/settings";
import { getLaunchChecklist } from "@/lib/compliance";
import { sendContactNotification, sendSellerNotification, sendShowingNotification, sendTestEmail } from "@/lib/email";

export type ActionResult = { ok: boolean; message: string } | null;
const uuid = z.string().uuid();
const MAX_IMAGE = 8 * 1024 * 1024;
const MAX_PDF = 10 * 1024 * 1024;

// ------------------------------------------------------------------ listings

const STATUSES = ["active", "coming_soon", "pending", "sold", "withdrawn", "inactive"] as const;

/** Create or edit a listing. Validation reuses the import engine so rules are identical. */
export async function saveListing(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  const sql = db();
  const id = String(fd.get("id") ?? "");
  const isNew = !id;
  const raw: Partial<Record<ImportField, string>> = {};
  for (const f of FIELD_KEYS) if (f !== "image_urls" && fd.has(f)) raw[f] = String(fd.get(f) ?? "");
  // checkboxes
  for (const f of ["is_featured", "waterfront", "new_construction"] as const) raw[f] = fd.get(f) === "on" ? "yes" : "no";
  if (!raw.listing_id?.trim() && !raw.mls_number?.trim()) raw.listing_id = `MDR-${Date.now().toString(36).toUpperCase()}`;

  const n = normalizeRow(raw, { isNew: true }); // admin edits must always satisfy the essential-field rules
  const hard = [...n.errors, ...n.warnings.filter((w) => /value ignored/.test(w.message))];
  if (hard.length) return { ok: false, message: hard.map((e) => `${e.field.replace(/_/g, " ")}: ${e.message.replace(" — value ignored", "")}`).join(" · ") };

  const cols: Record<string, unknown> = {};
  for (const f of FIELD_KEYS) {
    if (f === "image_urls") continue;
    cols[f] = (n.values as Record<string, unknown>)[f] ?? (f === "features" ? [] : null);
  }
  cols.is_published = fd.get("is_published") === "on";
  cols.updated_at = new Date();

  // identifiers must stay unique
  const [clash] = await sql<{ id: string }[]>`
    select id from listings where (mls_number = ${(cols.mls_number as string) ?? null} or listing_id = ${(cols.listing_id as string) ?? null})
    and id <> ${isNew ? "00000000-0000-0000-0000-000000000000" : id} limit 1`;
  if (clash) return { ok: false, message: "Another listing already uses this MLS number or listing ID." };

  let listingId = id;
  if (isNew) {
    const base = listingSlugBase(cols as { street_address: string; city: string; state: string });
    const taken = new Set((await sql<{ slug: string }[]>`select slug from listings where slug = ${base} or slug like ${base + "-%"}`).map((r) => r.slug));
    let slug = base;
    for (let i = 2; taken.has(slug); i++) slug = `${base}-${i}`;
    const [row] = await sql<{ id: string }[]>`insert into listings ${sql({ ...cols, slug } as never)} returning id`;
    listingId = row.id;
  } else {
    if (!uuid.safeParse(id).success) return { ok: false, message: "Invalid listing." };
    await sql`update listings set ${sql(cols as never)} where id = ${id}`;
  }
  await audit(admin.email, isNew ? "listing.created" : "listing.updated", "listing", listingId, { fields: Object.keys(cols) });
  revalidatePath("/", "layout");
  if (isNew) redirect(`/admin/listings/${listingId}?created=1`);
  return { ok: true, message: "Listing saved." };
}

export async function quickUpdateListing(fd: FormData) {
  const admin = await requireAdmin();
  const id = uuid.parse(fd.get("id"));
  const sql = db();
  const op = String(fd.get("op"));
  if (op === "feature") await sql`update listings set is_featured = not is_featured, updated_at = now() where id = ${id}`;
  else if (op === "publish") await sql`update listings set is_published = not is_published, updated_at = now() where id = ${id}`;
  else if (op === "status") {
    const s = z.enum(STATUSES).parse(fd.get("status"));
    await sql`update listings set status = ${s}, updated_at = now() where id = ${id}`;
  } else if (op === "review-inactive") await sql`update listings set status = 'inactive', review_flag = null, review_batch_id = null, updated_at = now() where id = ${id}`;
  else if (op === "review-keep") await sql`update listings set review_flag = null, review_batch_id = null where id = ${id}`;
  else if (op === "review-unpublish") await sql`update listings set is_published = false, review_flag = null, review_batch_id = null, updated_at = now() where id = ${id}`;
  else throw new Error("Unknown operation");
  await audit(admin.email, `listing.${op}`, "listing", id, op === "status" ? { status: fd.get("status") } : undefined);
  revalidatePath("/", "layout");
}

// ------------------------------------------------------------------ photos

async function storeFile(file: File, allowed: RegExp, max: number): Promise<string> {
  if (!file || file.size === 0) throw new Error("Choose a file to upload.");
  if (file.size > max) throw new Error(`File is larger than ${Math.round(max / 1024 / 1024)} MB.`);
  const buf = Buffer.from(await file.arrayBuffer());
  const sniff =
    buf.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) ? "image/jpeg"
      : buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ? "image/png"
        : buf.subarray(0, 4).toString() === "RIFF" && buf.subarray(8, 12).toString() === "WEBP" ? "image/webp"
          : buf.subarray(0, 5).toString() === "%PDF-" ? "application/pdf" : null;
  if (!sniff || !allowed.test(sniff)) throw new Error("Unsupported file type.");
  const name = file.name.replace(/[^\w.\- ]/g, "_").slice(0, 120) || "file";
  const [row] = await db()<{ id: string }[]>`
    insert into files (filename, content_type, size, data) values (${name}, ${sniff}, ${buf.length}, ${buf}) returning id`;
  return row.id;
}

export async function addListingImage(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  const listingId = uuid.parse(fd.get("listing_id"));
  const sql = db();
  try {
    const urls: string[] = [];
    const url = String(fd.get("url") ?? "").trim();
    if (url) {
      const u = new URL(url);
      if (u.protocol !== "https:") return { ok: false, message: "Image links must start with https://" };
      urls.push(u.toString());
    }
    for (const f of fd.getAll("files")) {
      if (f instanceof File && f.size > 0) urls.push(`/files/${await storeFile(f, /^image\//, MAX_IMAGE)}`);
    }
    if (!urls.length) return { ok: false, message: "Add an image link or choose photo files." };
    const [{ max }] = await sql<{ max: number }[]>`select coalesce(max(position), -1)::int as max from listing_images where listing_id = ${listingId}`;
    const [l] = await sql<{ street_address: string; city: string }[]>`select street_address, city from listings where id = ${listingId}`;
    await sql`insert into listing_images ${sql(urls.map((u, i) => ({ listing_id: listingId, url: u, alt: `${l.street_address}, ${l.city} — photo`, position: max + 1 + i, source: "manual" })), "listing_id", "url", "alt", "position", "source")}`;
    await audit(admin.email, "listing.images_added", "listing", listingId, { count: urls.length });
    revalidatePath(`/admin/listings/${listingId}`);
    return { ok: true, message: `${urls.length} photo(s) added.` };
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
}

export async function editListingImage(fd: FormData) {
  const admin = await requireAdmin();
  const sql = db();
  const id = uuid.parse(fd.get("image_id"));
  const op = String(fd.get("op"));
  const [img] = await sql<{ listing_id: string; position: number }[]>`select listing_id, position from listing_images where id = ${id}`;
  if (!img) return;
  if (op === "delete") await sql`delete from listing_images where id = ${id}`;
  else if (op === "alt") await sql`update listing_images set alt = ${String(fd.get("alt") ?? "").slice(0, 200)} where id = ${id}`;
  else if (op === "up" || op === "down" || op === "cover") {
    const imgs = await sql<{ id: string }[]>`select id from listing_images where listing_id = ${img.listing_id} order by position, created_at`;
    const order = imgs.map((r) => r.id);
    const i = order.indexOf(id);
    const j = op === "cover" ? 0 : op === "up" ? i - 1 : i + 1;
    if (j >= 0 && j < order.length) {
      order.splice(i, 1);
      order.splice(j, 0, id);
      for (let k = 0; k < order.length; k++) await sql`update listing_images set position = ${k} where id = ${order[k]}`;
    }
  }
  await audit(admin.email, `listing.image_${op}`, "listing", img.listing_id);
  revalidatePath(`/admin/listings/${img.listing_id}`);
}

// ------------------------------------------------------------------ inquiries

const TABLES = { showing: "showing_requests", seller: "seller_inquiries", contact: "contact_inquiries" } as const;

export async function updateInquiry(fd: FormData) {
  const admin = await requireAdmin();
  const kind = z.enum(["showing", "seller", "contact"]).parse(fd.get("kind"));
  const id = uuid.parse(fd.get("id"));
  const status = z.enum(["new", "contacted", "scheduled", "completed"]).parse(fd.get("status"));
  const notes = String(fd.get("notes") ?? "").slice(0, 5000);
  await db().unsafe(`update ${TABLES[kind]} set status = $1, notes = $2, updated_at = now() where id = $3`, [status, notes, id]);
  await audit(admin.email, "inquiry.updated", TABLES[kind], id, { status });
  revalidatePath("/admin", "layout");
}

export async function retryNotification(fd: FormData) {
  const admin = await requireAdmin();
  const kind = z.enum(["showing", "seller", "contact"]).parse(fd.get("kind"));
  const id = uuid.parse(fd.get("id"));
  const sql = db();
  const [r] = await sql.unsafe(`select * from ${TABLES[kind]} where id = $1`, [id]);
  if (!r) return;
  const res =
    kind === "showing"
      ? await sendShowingNotification({ ...(r as unknown as Parameters<typeof sendShowingNotification>[0]), slug: null })
      : kind === "seller" ? await sendSellerNotification(r as never) : await sendContactNotification(r as never);
  await sql.unsafe(`update ${TABLES[kind]} set notification_status = $1, notification_error = $2 where id = $3`, [res.ok ? "sent" : "failed", res.error ?? null, id]);
  await audit(admin.email, "inquiry.notification_retry", TABLES[kind], id, { ok: res.ok });
  revalidatePath("/admin", "layout");
}

// ------------------------------------------------------------------ brokerage

export async function saveBrokerage(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  const verifier = String(fd.get("verified_by") ?? "").trim().slice(0, 120);
  for (const k of Object.keys(BROKERAGE_FIELDS) as BrokerageKey[]) {
    const value = String(fd.get(k) ?? "").trim().slice(0, 300) || BROKERAGE_FIELDS[k].placeholder;
    const verified = fd.get(`${k}_verified`) === "on";
    if (verified && !verifier) return { ok: false, message: "Enter the name of the person verifying the information." };
    if (verified && /\[[^\]]*\]/.test(value)) return { ok: false, message: `“${BROKERAGE_FIELDS[k].label}” still contains a placeholder and cannot be marked verified.` };
    await setSetting(`brokerage.${k}`, value, { verified, verifiedBy: verifier });
  }
  const names = fd.getAll("agent_name").map(String);
  const licenses = fd.getAll("agent_license").map(String);
  const titles = fd.getAll("agent_title").map(String);
  const agents: Agent[] = names
    .map((name, i) => ({ name: name.trim().slice(0, 120), license: (licenses[i] ?? "").trim().slice(0, 60), title: (titles[i] ?? "").trim().slice(0, 80) }))
    .filter((a) => a.name);
  const agentsVerified = fd.get("agents_verified") === "on";
  if (agentsVerified && agents.some((a) => /\[[^\]]*\]/.test(a.name + a.license) || !a.license))
    return { ok: false, message: "Agent names and license numbers must be complete (no placeholders) before marking them verified." };
  await setSetting("brokerage.agents", agents, { verified: agentsVerified, verifiedBy: verifier });
  await audit(admin.email, "brokerage.updated", "settings", null, { verifier });
  revalidatePath("/", "layout");
  return { ok: true, message: "Brokerage information saved. It now appears in the website footer, contact page, listings and disclosures." };
}

// ------------------------------------------------------------------ website content / settings

export async function saveContent(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  const c = {} as SiteContent;
  for (const k of Object.keys(DEFAULT_CONTENT) as (keyof SiteContent)[]) {
    const v = String(fd.get(k) ?? "").trim().slice(0, 10000);
    if ((k === "hero_image" || k === "about_image") && v && !/^(https:\/\/|\/files\/)/.test(v)) return { ok: false, message: "Image fields must be https:// links." };
    c[k] = v || DEFAULT_CONTENT[k];
  }
  await setSetting("site.content", c);
  await audit(admin.email, "site.content_updated", "settings");
  revalidatePath("/", "layout");
  return { ok: true, message: "Website content saved." };
}

export async function sendTestEmailAction(): Promise<ActionResult> {
  const admin = await requireAdmin();
  const r = await sendTestEmail(admin.email);
  revalidatePath("/admin", "layout");
  return r.ok ? { ok: true, message: `Test email sent to ${NOTIFY_EMAIL}. Check that it arrived.` } : { ok: false, message: r.error ?? "Failed" };
}

export async function demoAction(fd: FormData) {
  const admin = await requireAdmin();
  const op = String(fd.get("op"));
  const sql = db();
  if (op === "purge") await sql`delete from listings where is_demo`;
  else if (op === "hide") await sql`update listings set is_published = false where is_demo`;
  else if (op === "show") await sql`update listings set is_published = true where is_demo`;
  await audit(admin.email, `demo.${op}`, "listings");
  revalidatePath("/", "layout");
}

export async function setLaunch(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const launch = fd.get("launch") === "1";
  if (launch) {
    const items = await getLaunchChecklist();
    if (items.some((i) => !i.ok)) redirect("/admin/checklist?blocked=1");
  }
  await setSetting("site.launched", launch, { verified: launch, verifiedBy: admin.email });
  await audit(admin.email, launch ? "site.launched" : "site.unlaunched", "settings");
  revalidatePath("/", "layout");
  redirect("/admin/checklist");
}

export async function changePassword(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  const sql = db();
  const current = String(fd.get("current") ?? "");
  const next = String(fd.get("next") ?? "");
  const [a] = await sql<{ password_hash: string }[]>`select password_hash from admins where id = ${admin.id}`;
  if (!(await verifyPassword(a.password_hash, current))) return { ok: false, message: "Current password is incorrect." };
  const p = passwordProblems(next);
  if (p) return { ok: false, message: p };
  // bumping session_version signs out every other session
  await sql`update admins set password_hash = ${await hashPassword(next)}, session_version = session_version + 1 where id = ${admin.id}`;
  await audit(admin.email, "admin.password_changed", "admin", admin.id);
  redirect("/admin/login");
}

export async function addAdmin(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  const email = z.string().trim().toLowerCase().email().safeParse(fd.get("email"));
  if (!email.success) return { ok: false, message: "Enter a valid email." };
  const pw = String(fd.get("password") ?? "");
  const p = passwordProblems(pw);
  if (p) return { ok: false, message: p };
  const name = String(fd.get("name") ?? "").trim().slice(0, 120) || null;
  const rows = await db()`insert into admins (email, name, password_hash) values (${email.data}, ${name}, ${await hashPassword(pw)})
                          on conflict (email) do nothing returning id`;
  if (!rows.length) return { ok: false, message: "An administrator with that email already exists." };
  await audit(admin.email, "admin.created", "admin", rows[0].id, { email: email.data });
  revalidatePath("/admin/settings");
  return { ok: true, message: `Administrator ${email.data} added.` };
}

// ------------------------------------------------------------------ legal documents

export async function saveLegalDoc(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  const sql = db();
  const slug = z.string().regex(/^[a-z0-9-]+$/).parse(fd.get("slug"));
  const title = String(fd.get("title") ?? "").trim().slice(0, 200);
  const summary = String(fd.get("summary") ?? "").trim().slice(0, 400);
  const body = String(fd.get("body") ?? "").slice(0, 100000);
  const rb = fd.get("reviewed_broker") === "on";
  const rc = fd.get("reviewed_counsel") === "on";
  const reviewer = String(fd.get("reviewed_by") ?? "").trim().slice(0, 200);
  if ((rb || rc) && !reviewer) return { ok: false, message: "Enter who reviewed the document." };
  try {
    const file = fd.get("file");
    let fileId: string | null = null;
    if (file instanceof File && file.size > 0) fileId = await storeFile(file, /^application\/pdf$/, MAX_PDF);
    await sql`update legal_documents set title = ${title}, summary = ${summary}, body = ${body},
      reviewed_broker = ${rb}, reviewed_counsel = ${rc}, reviewed_by = ${rb || rc ? reviewer : null},
      reviewed_at = ${rb || rc ? new Date() : null}, file_id = coalesce(${fileId}, file_id),
      updated_at = now() where slug = ${slug}`;
    if (fd.get("remove_file") === "on") await sql`update legal_documents set file_id = null where slug = ${slug}`;
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
  await audit(admin.email, "legal.updated", "legal_document", slug, { reviewed_broker: rb, reviewed_counsel: rc });
  revalidatePath("/", "layout");
  return { ok: true, message: "Document saved." };
}
