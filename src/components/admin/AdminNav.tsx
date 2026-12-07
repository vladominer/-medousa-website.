"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

export const ADMIN_NAV = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/listings", label: "Listings" },
  { href: "/admin/import", label: "Listing Import Center" },
  { href: "/admin/showings", label: "Showing Requests" },
  { href: "/admin/seller-inquiries", label: "Seller Inquiries" },
  { href: "/admin/contacts", label: "Contact Inquiries" },
  { href: "/admin/featured", label: "Featured Properties" },
  { href: "/admin/brokerage", label: "Brokerage Information" },
  { href: "/admin/legal", label: "Legal Disclosures" },
  { href: "/admin/settings", label: "Website Settings" },
  { href: "/admin/checklist", label: "Launch Checklist" },
];

export function AdminNav({ badges }: { badges: Record<string, number> }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const isActive = (h: string) => (h === "/admin" ? path === "/admin" : path.startsWith(h));
  return (
    <>
      <button type="button" className="btn-outline !py-2 lg:hidden" aria-expanded={open} onClick={() => setOpen(!open)}>Menu</button>
      <nav aria-label="Admin" className={`${open ? "block" : "hidden"} lg:block`}>
        <ul className="space-y-0.5">
          {ADMIN_NAV.map((n) => (
            <li key={n.href}>
              <Link href={n.href} onClick={() => setOpen(false)} aria-current={isActive(n.href) ? "page" : undefined}
                className={`flex items-center justify-between px-3 py-2.5 text-sm transition ${isActive(n.href) ? "bg-burgundy text-white" : "text-white/75 hover:bg-white/10 hover:text-white"}`}>
                {n.label}
                {badges[n.href] ? <span className="min-w-5 rounded-full bg-white px-1.5 text-center text-[11px] font-bold text-burgundy">{badges[n.href]}</span> : null}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
