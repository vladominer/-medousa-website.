import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { isLaunched } from "@/lib/settings";
import { AdminNav } from "@/components/admin/AdminNav";
import { Logo } from "@/components/Logo";
import { logout } from "../auth-actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { default: "Admin", template: "%s · Admin · Medousa" }, robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const sql = db();
  const [[c], launched] = await Promise.all([
    sql<{ showings: number; sellers: number; contacts: number; failed: number; review: number }[]>`
      select (select count(*)::int from showing_requests where status = 'new') as showings,
             (select count(*)::int from seller_inquiries where status = 'new') as sellers,
             (select count(*)::int from contact_inquiries where status = 'new') as contacts,
             (select (select count(*) from showing_requests where notification_status = 'failed')
                   + (select count(*) from seller_inquiries where notification_status = 'failed')
                   + (select count(*) from contact_inquiries where notification_status = 'failed'))::int as failed,
             (select count(*)::int from listings where review_flag is not null) as review`,
    isLaunched(),
  ]);
  return (
    <div className="min-h-screen bg-stone lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="bg-charcoal p-4 text-white lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto">
        <div className="flex items-center justify-between gap-3 lg:block">
          <div className="flex items-center gap-3">
            <Logo size={44} href="/admin" />
            <div className="text-xs leading-tight"><p className="font-semibold">Medousa Admin</p><p className="text-white/50">{admin.email}</p></div>
          </div>
          <div className="lg:mt-6"><AdminNav badges={{ "/admin/showings": c.showings, "/admin/seller-inquiries": c.sellers, "/admin/contacts": c.contacts, "/admin/listings": c.review }} /></div>
        </div>
        <div className="mt-6 hidden space-y-2 border-t border-white/10 pt-4 text-xs lg:block">
          <Link href="/" target="_blank" className="block text-white/60 hover:text-white">View website ↗</Link>
          <form action={logout}><button className="text-white/60 hover:text-white">Sign out</button></form>
        </div>
      </aside>
      <div className="min-w-0">
        {!launched && (
          <div role="note" className="border-b border-[#e5cf8f] bg-[#fbf1d6] px-6 py-3 text-sm text-[#5b4410]">
            <strong>Development notice:</strong> brokerage name, license numbers, address, phone and agent credentials are placeholders and have
            not been verified. Legal disclosures are drafts. Do not launch until the <Link href="/admin/checklist" className="underline">launch checklist</Link> passes.
          </div>
        )}
        {c.failed > 0 && (
          <div role="alert" className="border-b border-burgundy/20 bg-burgundy-soft px-6 py-3 text-sm text-burgundy-dark">
            <strong>{c.failed} inquiry notification{c.failed === 1 ? "" : "s"} failed to email.</strong> The requests are saved — review them in the
            inboxes (marked “Email failed”) and use “Retry email”, or contact the customer directly.
          </div>
        )}
        <div className="p-5 sm:p-8 lg:p-10">{children}</div>
        <form action={logout} className="px-10 pb-8 lg:hidden"><button className="text-sm underline">Sign out</button></form>
      </div>
    </div>
  );
}
