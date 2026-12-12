import { cache } from "react";
import { db } from "./db";

/** The brokerage email shown to visitors on the website. */
export const PUBLIC_EMAIL = "info@medousadevelopers.com";
/**
 * Where inquiry notifications are delivered. Set NOTIFY_EMAIL in the hosting environment to send
 * them to another inbox (kept out of the code so a personal address is never published).
 */
export const NOTIFY_EMAIL = process.env.NOTIFY_EMAIL?.trim() || PUBLIC_EMAIL;

/**
 * Brokerage fields. Defaults are the clearly-labelled development placeholders required by the
 * build specification — they are NOT real credentials and the launch checklist blocks go-live
 * until every one is replaced and marked verified.
 */
export const BROKERAGE_FIELDS = {
  legal_name: { label: "Legal brokerage name", placeholder: "[DEVELOPMENT PLACEHOLDER – VERIFY BEFORE LAUNCH]", required: true },
  business_name: { label: "Public-facing / authorized business name", placeholder: "Medousa Developers Realty", required: true },
  license_number: { label: "Michigan brokerage license number", placeholder: "[NOT VERIFIED]", required: true },
  address: { label: "Brokerage street address", placeholder: "[INSERT VERIFIED BUSINESS ADDRESS]", required: true },
  phone: { label: "Brokerage telephone number", placeholder: "[INSERT VERIFIED BUSINESS PHONE]", required: true },
  supervising_broker: { label: "Supervising broker", placeholder: "[INSERT VERIFIED NAME]", required: true },
} as const;
export type BrokerageKey = keyof typeof BROKERAGE_FIELDS;

export interface Agent {
  name: string;
  license: string;
  title?: string;
}
export const AGENT_PLACEHOLDER: Agent = { name: "[INSERT VERIFIED NAME]", license: "[NOT VERIFIED]", title: "Real Estate Salesperson" };

export interface SiteContent {
  hero_image: string;
  about_image: string;
  company_story: string;
  leadership: string;
  philosophy: string;
  service_areas: string;
  credentials: string;
}

export const DEFAULT_CONTENT: SiteContent = {
  hero_image: "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9",
  about_image: "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c",
  company_story:
    "Medousa Developers Realty is a modern real estate brokerage focused on helping clients discover properties and real estate opportunities across Michigan.\n\n[Company story — to be written by Medousa Developers Realty. Please replace this text in Admin → Website Settings.]",
  leadership: "[Leadership profiles — to be added in Admin → Website Settings.]",
  philosophy:
    "We believe real estate is personal. Every client deserves clear communication, careful guidance and an advisor who listens before recommending.",
  service_areas:
    "Oakland County\nWayne County\nWashtenaw County\nKent County\n[Confirm service areas in Admin → Website Settings.]",
  credentials: "[Professional credentials — add only verified credentials in Admin → Website Settings.]",
};

export const isPlaceholder = (v: string | null | undefined) => !v || !v.trim() || /\[[^\]]*\]/.test(v);

type Row = { key: string; value: unknown; verified: boolean; verified_by: string | null; verified_at: Date | null };

export const getAllSettings = cache(async (): Promise<Map<string, Row>> => {
  const rows = await db()<Row[]>`select key, value, verified, verified_by, verified_at from settings`;
  return new Map(rows.map((r) => [r.key, r]));
});

export interface Brokerage {
  fields: Record<BrokerageKey, { value: string; verified: boolean; verified_by: string | null; verified_at: Date | null; placeholder: boolean }>;
  agents: Agent[];
  agentsVerified: boolean;
  name: string; // public business name for display
  legalName: string;
}

export const getBrokerage = cache(async (): Promise<Brokerage> => {
  const s = await getAllSettings();
  const fields = {} as Brokerage["fields"];
  for (const k of Object.keys(BROKERAGE_FIELDS) as BrokerageKey[]) {
    const row = s.get(`brokerage.${k}`);
    const value = typeof row?.value === "string" ? row.value : BROKERAGE_FIELDS[k].placeholder;
    fields[k] = {
      value,
      verified: !!row?.verified,
      verified_by: row?.verified_by ?? null,
      verified_at: row?.verified_at ?? null,
      placeholder: isPlaceholder(value),
    };
  }
  const agentsRow = s.get("brokerage.agents");
  const agents = Array.isArray(agentsRow?.value) ? (agentsRow!.value as Agent[]) : [AGENT_PLACEHOLDER];
  return {
    fields,
    agents,
    agentsVerified: !!agentsRow?.verified,
    name: fields.business_name.value,
    legalName: fields.legal_name.value,
  };
});

export const getSiteContent = cache(async (): Promise<SiteContent> => {
  const s = await getAllSettings();
  const v = s.get("site.content")?.value as Partial<SiteContent> | undefined;
  return { ...DEFAULT_CONTENT, ...(v || {}) };
});

export const isLaunched = cache(async (): Promise<boolean> => {
  const s = await getAllSettings();
  return s.get("site.launched")?.value === true;
});

export async function setSetting(key: string, value: unknown, opts?: { verified?: boolean; verifiedBy?: string | null }) {
  const sql = db();
  const verified = opts?.verified ?? false;
  await sql`
    insert into settings (key, value, verified, verified_by, verified_at, updated_at)
    values (${key}, ${sql.json(value as never)}, ${verified}, ${verified ? (opts?.verifiedBy ?? null) : null}, ${verified ? new Date() : null}, now())
    on conflict (key) do update set value = excluded.value, verified = excluded.verified,
      verified_by = excluded.verified_by,
      verified_at = case when excluded.verified and settings.verified and settings.value = excluded.value then settings.verified_at else excluded.verified_at end,
      updated_at = now()`;
}
