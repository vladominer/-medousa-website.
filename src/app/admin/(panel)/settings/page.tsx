import { db } from "@/lib/db";
import { AdminTitle, Card } from "@/components/admin/ui";
import { ActionForm } from "@/components/admin/ActionForm";
import { TestEmailButton } from "@/components/admin/TestEmailButton";
import { addAdmin, changePassword, demoAction, saveContent } from "../../actions";
import { getSiteContent, NOTIFY_EMAIL } from "@/lib/settings";
import { emailConfigured } from "@/lib/email";
import { fmtDateTime } from "@/lib/format";

export const metadata = { title: "Website settings" };

const CONTENT_FIELDS: [keyof Awaited<ReturnType<typeof getSiteContent>>, string, number][] = [
  ["hero_image", "Homepage hero image (https:// link)", 1],
  ["about_image", "About / introduction image (https:// link)", 1],
  ["company_story", "About Us — company story", 6],
  ["philosophy", "About Us — company philosophy", 4],
  ["leadership", "About Us — leadership", 4],
  ["service_areas", "About Us — service areas (one per line)", 5],
  ["credentials", "About Us — professional credentials (verified only)", 4],
];

export default async function SettingsPage() {
  const sql = db();
  const [content, [demo], emails, admins] = await Promise.all([
    getSiteContent(),
    sql<{ total: number; published: number }[]>`select count(*)::int as total, count(*) filter (where is_published)::int as published from listings where is_demo`,
    sql<{ kind: string; recipient: string; subject: string; status: string; error: string | null; created_at: Date }[]>`select kind, recipient, subject, status, error, created_at from email_log order by created_at desc limit 12`,
    sql<{ email: string; name: string | null; last_login_at: Date | null }[]>`select email, name, last_login_at from admins order by created_at`,
  ]);
  return (
    <>
      <AdminTitle title="Website Settings" />
      <div className="grid gap-6 2xl:grid-cols-2">
        <Card title="Website content">
          <p className="mb-4 text-sm text-ash">Do not add company history, transaction numbers, awards, credentials or testimonials that cannot be verified.</p>
          <ActionForm action={saveContent} submit="Save content">
            <div className="space-y-4">
              {CONTENT_FIELDS.map(([k, label, rows]) => (
                <label key={k} className="block"><span className="field-label">{label}</span>
                  {rows === 1 ? <input name={k} defaultValue={content[k]} className="field" /> : <textarea name={k} rows={rows} defaultValue={content[k]} className="field" />}
                </label>
              ))}
            </div>
          </ActionForm>
        </Card>
        <div className="space-y-6">
          <Card title="Email notifications">
            <p className="text-sm">All inquiries are sent to <strong>{NOTIFY_EMAIL}</strong>.</p>
            <p className="mt-2 text-sm">Provider: Resend · Status: {emailConfigured() ? <strong className="text-[#1d5a2b]">configured</strong> : <strong className="text-burgundy">not configured — set RESEND_API_KEY and EMAIL_FROM on the server</strong>}</p>
            <TestEmailButton />
            <h3 className="mt-6 font-sans text-xs font-semibold uppercase tracking-[0.14em] text-ash">Recent email activity</h3>
            <ul className="mt-2 divide-y divide-line text-sm">
              {emails.length === 0 && <li className="py-3 text-ash">No emails yet.</li>}
              {emails.map((e, i) => (
                <li key={i} className="py-2">
                  <span className={e.status === "sent" ? "text-[#1d5a2b]" : "text-burgundy"}>{e.status}</span> · {e.subject}
                  <span className="block text-xs text-ash">{e.recipient} · {fmtDateTime(e.created_at)}{e.error ? ` · ${e.error}` : ""}</span>
                </li>
              ))}
            </ul>
          </Card>
          <Card title="Demonstration listings">
            <p className="text-sm">{demo.total} fictional demo listing(s), {demo.published} published. Demo listings are labelled on the public site and must be removed before launch.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <form action={demoAction}><input type="hidden" name="op" value="hide" /><button className="btn-outline !py-2.5">Unpublish demo listings</button></form>
              <form action={demoAction}><input type="hidden" name="op" value="show" /><button className="btn-outline !py-2.5">Republish demo listings</button></form>
              <form action={demoAction}><input type="hidden" name="op" value="purge" /><button className="btn-primary !py-2.5">Permanently delete demo data</button></form>
            </div>
          </Card>
          <Card title="Administrators">
            <ul className="mb-4 divide-y divide-line text-sm">{admins.map((a) => <li key={a.email} className="py-2">{a.email}{a.name ? ` · ${a.name}` : ""} <span className="text-xs text-ash">· last sign-in {a.last_login_at ? fmtDateTime(a.last_login_at) : "never"}</span></li>)}</ul>
            <ActionForm action={addAdmin} submit="Add administrator">
              <div className="grid gap-3 sm:grid-cols-3">
                <input name="name" placeholder="Name" aria-label="Name" className="field" />
                <input name="email" type="email" placeholder="Email" aria-label="Email" className="field" required />
                <input name="password" type="password" placeholder="Temporary password" aria-label="Password" className="field" required autoComplete="new-password" />
              </div>
            </ActionForm>
          </Card>
          <Card title="Change your password">
            <ActionForm action={changePassword} submit="Change password">
              <div className="grid gap-3 sm:grid-cols-2">
                <input name="current" type="password" placeholder="Current password" aria-label="Current password" className="field" autoComplete="current-password" required />
                <input name="next" type="password" placeholder="New password (12+ characters)" aria-label="New password" className="field" autoComplete="new-password" required />
              </div>
              <p className="mt-2 text-xs text-ash">Changing your password signs you out everywhere.</p>
            </ActionForm>
          </Card>
        </div>
      </div>
    </>
  );
}
