import Link from "next/link";

export function AdminTitle({ title, children, actions }: { title: string; children?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        <h1 className="text-[40px] leading-none">{title}</h1>
        {children && <div className="mt-2 max-w-3xl text-sm text-charcoal/70">{children}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ title, children, className = "", actions }: { title?: string; children: React.ReactNode; className?: string; actions?: React.ReactNode }) {
  return (
    <section className={`bg-white p-6 shadow-[0_1px_0_0_var(--color-line)] ${className}`}>
      {(title || actions) && <div className="mb-4 flex items-center justify-between gap-4">{title && <h2 className="font-sans text-sm font-semibold uppercase tracking-[0.14em]">{title}</h2>}{actions}</div>}
      {children}
    </section>
  );
}

export function Stat({ label, value, href, tone }: { label: string; value: number | string; href?: string; tone?: "alert" }) {
  const inner = (
    <div className={`h-full bg-white p-5 transition ${href ? "hover:shadow-md" : ""}`}>
      <p className="eyebrow">{label}</p>
      <p className={`mt-2 font-serif text-5xl leading-none ${tone === "alert" && Number(value) > 0 ? "text-burgundy" : ""}`}>{value}</p>
    </div>
  );
  return href ? <Link href={href}>{inner}</Link> : inner;
}

export function Badge({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "good" | "warn" | "bad" | "brand" | "dark" }) {
  const t = { neutral: "bg-stone text-charcoal", good: "bg-[#e3f1e6] text-[#1d5a2b]", warn: "bg-[#fbf1d6] text-[#5b4410]", bad: "bg-burgundy-soft text-burgundy-dark", brand: "bg-burgundy text-white", dark: "bg-charcoal text-white" }[tone];
  return <span className={`inline-block whitespace-nowrap px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] ${t}`}>{children}</span>;
}

export function Table({ head, children, empty }: { head: React.ReactNode[]; children: React.ReactNode; empty?: string }) {
  const rows = Array.isArray(children) ? children.filter(Boolean) : children;
  const isEmpty = Array.isArray(rows) && rows.length === 0;
  return (
    <div className="overflow-x-auto bg-white">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead className="border-b border-line bg-ivory text-[11px] uppercase tracking-[0.12em] text-ash">
          <tr>{head.map((h, i) => <th key={i} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-line">{rows}</tbody>
      </table>
      {isEmpty && <p className="px-4 py-10 text-center text-ash">{empty ?? "Nothing here yet."}</p>}
    </div>
  );
}

export const td = "px-4 py-3 align-top";
