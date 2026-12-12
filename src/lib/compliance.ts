import { db } from "./db";
import { BROKERAGE_FIELDS, NOTIFY_EMAIL, getBrokerage, isPlaceholder, type BrokerageKey } from "./settings";
import { emailConfigured } from "./email";

export interface CheckItem {
  id: string;
  group: string;
  label: string;
  ok: boolean;
  detail?: string;
  href?: string;
}

/** Production-readiness checklist. The site cannot be switched to "launched" until every item passes. */
export async function getLaunchChecklist(): Promise<CheckItem[]> {
  const sql = db();
  const b = await getBrokerage();
  const items: CheckItem[] = [];

  for (const k of Object.keys(BROKERAGE_FIELDS) as BrokerageKey[]) {
    const f = b.fields[k];
    items.push({
      id: `brokerage.${k}`,
      group: "Brokerage information (MCL 339.2512e)",
      label: `${BROKERAGE_FIELDS[k].label} entered and verified`,
      ok: !f.placeholder && f.verified,
      detail: f.placeholder ? "Still a placeholder" : !f.verified ? "Entered but not marked verified" : `Verified by ${f.verified_by ?? "—"}`,
      href: "/admin/brokerage",
    });
  }
  const agentsOk = b.agents.length > 0 && b.agents.every((a) => !isPlaceholder(a.name) && !isPlaceholder(a.license));
  items.push({
    id: "brokerage.agents",
    group: "Brokerage information (MCL 339.2512e)",
    label: "Agent names and salesperson license numbers entered and verified",
    ok: agentsOk && b.agentsVerified,
    detail: !agentsOk ? "Contains placeholders" : !b.agentsVerified ? "Not marked verified" : undefined,
    href: "/admin/brokerage",
  });

  const docs = await sql<{ slug: string; title: string; reviewed_broker: boolean; reviewed_counsel: boolean; body: string; file_id: string | null }[]>`
    select slug, title, reviewed_broker, reviewed_counsel, body, file_id from legal_documents order by sort_order`;
  for (const d of docs) {
    items.push({
      id: `legal.${d.slug}`,
      group: "Legal disclosures (broker + Michigan counsel review)",
      label: `${d.title} reviewed by supervising broker and counsel`,
      ok: d.reviewed_broker && d.reviewed_counsel && !/\[[^\]]*\]/.test(d.body),
      detail: /\[[^\]]*\]/.test(d.body)
        ? "Contains bracketed placeholders"
        : !d.reviewed_broker || !d.reviewed_counsel
          ? "Review not recorded"
          : undefined,
      href: `/admin/legal/${d.slug}`,
    });
  }
  for (const slug of ["agency-disclosure", "seller-disclosure"]) {
    const d = docs.find((x) => x.slug === slug);
    items.push({
      id: `legal.${slug}.file`,
      group: "Legal disclosures (broker + Michigan counsel review)",
      label: `Official ${slug === "agency-disclosure" ? "Agency Disclosure (MCL 339.2517)" : "Seller's Disclosure Statement (MCL 565.957)"} form uploaded`,
      ok: !!d?.file_id,
      href: `/admin/legal/${slug}`,
    });
  }

  const [emailSent] = await sql<{ n: number }[]>`select count(*)::int as n from email_log where status = 'sent'`;
  items.push({
    id: "email.configured",
    group: "Email delivery",
    label: "Resend API key and sending domain configured (RESEND_API_KEY, EMAIL_FROM)",
    ok: emailConfigured(),
    href: "/admin/settings",
  });
  items.push({
    id: "email.tested",
    group: "Email delivery",
    label: `A test email has been delivered successfully to ${NOTIFY_EMAIL}`,
    ok: emailSent.n > 0,
    href: "/admin/settings",
  });

  const [demo] = await sql<{ n: number }[]>`select count(*)::int as n from listings where is_demo and is_published`;
  items.push({
    id: "demo.removed",
    group: "Inventory",
    label: "Demonstration listings removed or unpublished",
    ok: demo.n === 0,
    detail: demo.n ? `${demo.n} demo listing(s) still published` : undefined,
    href: "/admin/settings",
  });

  const [admins] = await sql<{ n: number }[]>`select count(*)::int as n from admins`;
  items.push({
    id: "security.admin",
    group: "Security",
    label: "At least one administrator account exists",
    ok: admins.n > 0,
  });
  const secret = process.env.SESSION_SECRET || "";
  items.push({
    id: "security.secret",
    group: "Security",
    label: "Strong SESSION_SECRET configured (32+ characters, not the development value)",
    ok: secret.length >= 32 && !secret.startsWith("dev-only"),
  });
  items.push({
    id: "seo.url",
    group: "SEO",
    label: "NEXT_PUBLIC_SITE_URL set to the production https:// domain (not the temporary vercel.app address)",
    ok: /^https:\/\//.test(process.env.NEXT_PUBLIC_SITE_URL || "") && !/localhost|vercel\.app/.test(process.env.NEXT_PUBLIC_SITE_URL || ""),
  });
  return items;
}
