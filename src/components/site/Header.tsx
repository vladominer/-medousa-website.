"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "../Logo";
import { NAV } from "@/lib/constants";


export function Header() {
  const path = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const overHero = path === "/" && !scrolled && !open;

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open]);

  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-[background-color,box-shadow,color] duration-500 ${
        overHero ? "bg-transparent text-white" : "bg-ivory/95 text-charcoal shadow-[0_1px_0_0_var(--color-line)] backdrop-blur-md"
      }`}
    >
      <div className="container-x flex h-[76px] items-center justify-between gap-6 lg:h-[88px]">
        <Logo size={scrolled ? 52 : 60} className="transition-all duration-500" />
        <nav aria-label="Main" className="hidden items-center gap-8 lg:flex">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} aria-current={active(n.href) ? "page" : undefined}
              className={`link-underline text-[13px] font-medium uppercase tracking-[0.14em] ${active(n.href) ? (overHero ? "after:scale-x-100" : "text-burgundy after:scale-x-100") : ""}`}>
              {n.label}
            </Link>
          ))}
          <Link href="/contact?type=consultation#consultation" className="btn-primary !px-5 !py-3">Schedule a Consultation</Link>
        </nav>
        <button type="button" className="relative z-[60] grid h-11 w-11 place-items-center lg:hidden" aria-expanded={open} aria-controls="mobile-menu"
          aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen((o) => !o)}>
          <span className={`absolute h-px w-6 bg-current transition-transform duration-300 ${open ? "rotate-45" : "-translate-y-[5px]"}`} />
          <span className={`absolute h-px w-6 bg-current transition-transform duration-300 ${open ? "-rotate-45" : "translate-y-[5px]"}`} />
        </button>
      </div>

      <div id="mobile-menu" hidden={!open}
        className="fixed inset-0 z-50 flex flex-col bg-ivory px-6 pb-10 pt-28 text-charcoal lg:hidden">
        <nav aria-label="Mobile" className="flex flex-col">
          {NAV.map((n, i) => (
            <Link key={n.href} href={n.href} style={{ animationDelay: `${i * 50}ms` }}
              className={`animate-fade-up border-b border-line py-4 font-serif text-[34px] leading-none ${active(n.href) ? "text-burgundy" : ""}`}>
              {n.label}
            </Link>
          ))}
        </nav>
        <Link href="/contact?type=consultation#consultation" className="btn-primary mt-auto w-full">Schedule a Consultation</Link>
        <a href="mailto:info@medousadevelopers.com" className="mt-4 text-center text-sm text-ash">info@medousadevelopers.com</a>
      </div>
    </header>
  );
}
