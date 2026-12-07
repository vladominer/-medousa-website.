import Link from "next/link";
import { getLaunchChecklist } from "@/lib/compliance";
import { isLaunched } from "@/lib/settings";
import { AdminTitle, Card } from "@/components/admin/ui";
import { setLaunch } from "../../actions";

export const metadata = { title: "Launch checklist" };

export default async function Checklist({ searchParams }: { searchParams: Promise<{ blocked?: string }> }) {
  const [items, launched, { blocked }] = await Promise.all([getLaunchChecklist(), isLaunched(), searchParams]);
  const groups = [...new Set(items.map((i) => i.group))];
  const done = items.filter((i) => i.ok).length;
  const ready = done === items.length;
  return (
    <>
      <AdminTitle title="Production Readiness Checklist">
        The website stays in development mode — hidden from search engines and showing a development notice — until every item below passes and you switch it live.
      </AdminTitle>
      {blocked && <p role="alert" className="mb-4 bg-burgundy-soft px-4 py-3 text-sm text-burgundy-dark">Launch blocked: complete every checklist item first.</p>}
      <Card className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="font-serif text-4xl">{done} / {items.length} complete</p>
            <p className="text-sm text-ash">Site status: <strong className={launched ? "text-[#1d5a2b]" : "text-burgundy"}>{launched ? "LIVE (launched)" : "Development mode"}</strong></p>
          </div>
          <form action={setLaunch}>
            <input type="hidden" name="launch" value={launched ? "0" : "1"} />
            <button className={launched ? "btn-outline" : "btn-primary"} disabled={!launched && !ready}>{launched ? "Return to development mode" : "Launch website"}</button>
          </form>
        </div>
      </Card>
      <div className="space-y-6">
        {groups.map((g) => (
          <Card key={g} title={g}>
            <ul className="divide-y divide-line">
              {items.filter((i) => i.group === g).map((i) => (
                <li key={i.id} className="flex items-start justify-between gap-4 py-3">
                  <div className="flex gap-3">
                    <span aria-hidden className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] text-white ${i.ok ? "bg-[#2e7d43]" : "bg-burgundy"}`}>{i.ok ? "✓" : "!"}</span>
                    <div><p className="text-sm">{i.label}<span className="sr-only">{i.ok ? " — complete" : " — incomplete"}</span></p>{i.detail && <p className="text-xs text-ash">{i.detail}</p>}</div>
                  </div>
                  {i.href && !i.ok && <Link href={i.href} className="shrink-0 text-xs underline">Fix</Link>}
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
    </>
  );
}
