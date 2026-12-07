import { AdminTitle, Badge, Card } from "@/components/admin/ui";
import { ActionForm } from "@/components/admin/ActionForm";
import { AgentRows } from "@/components/admin/AgentRows";
import { saveBrokerage } from "../../actions";
import { BROKERAGE_FIELDS, getBrokerage, type BrokerageKey } from "@/lib/settings";
import { fmtDateTime } from "@/lib/format";

export const metadata = { title: "Brokerage information" };

export default async function BrokeragePage() {
  const b = await getBrokerage();
  const verifier = Object.values(b.fields).find((f) => f.verified_by)?.verified_by ?? "";
  return (
    <>
      <AdminTitle title="Brokerage Information">
        These fields power the brokerage identification required in Michigan real estate advertising (MCL 339.2512e): the website footer,
        contact page, listing pages and About page. Never enter a license number that has not been verified with LARA.
      </AdminTitle>
      <Card>
        <ActionForm action={saveBrokerage} submit="Save brokerage information">
          <div className="grid gap-x-8 gap-y-6 lg:grid-cols-2">
            {(Object.keys(BROKERAGE_FIELDS) as BrokerageKey[]).map((k) => {
              const f = b.fields[k];
              return (
                <div key={k}>
                  <label className="block"><span className="field-label">{BROKERAGE_FIELDS[k].label}</span>
                    <input name={k} defaultValue={f.value} className="field" /></label>
                  <div className="mt-2 flex items-center justify-between gap-3">
                    <label className="flex items-center gap-2 text-sm"><input type="checkbox" name={`${k}_verified`} defaultChecked={f.verified} className="h-4 w-4 accent-burgundy" /> Verified</label>
                    <span>{f.placeholder ? <Badge tone="bad">Placeholder</Badge> : f.verified ? <Badge tone="good">Verified {f.verified_at ? fmtDateTime(f.verified_at) : ""}</Badge> : <Badge tone="warn">Not verified</Badge>}</span>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-10 border-t border-line pt-8">
            <h2 className="font-sans text-sm font-semibold uppercase tracking-[0.14em]">Affiliated agents (salespersons / associate brokers)</h2>
            <p className="mt-1 text-sm text-ash">Agents always appear together with, and no more prominently than, the employing broker’s name.</p>
            <AgentRows agents={b.agents} />
            <label className="mt-4 flex items-center gap-2 text-sm"><input type="checkbox" name="agents_verified" defaultChecked={b.agentsVerified} className="h-4 w-4 accent-burgundy" /> Agent names and license numbers verified</label>
          </div>
          <label className="mt-8 block max-w-md"><span className="field-label">Verified by (name of supervising broker or authorized person)</span>
            <input name="verified_by" defaultValue={verifier} className="field" /></label>
        </ActionForm>
      </Card>
    </>
  );
}
