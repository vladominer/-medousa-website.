import Link from "next/link";
import { getBrokerage, NOTIFY_EMAIL } from "@/lib/settings";
import { Logo } from "../Logo";
import { EqualHousingIcon } from "../EqualHousing";
import { NAV } from "@/lib/constants";

/** Footer carries the brokerage advertising disclosure (MCL 339.2512e) from Admin → Brokerage Information. */
export async function Footer() {
  const b = await getBrokerage();
  const f = b.fields;
  return (
    <footer className="bg-charcoal text-white/80">
      <div className="container-x grid gap-12 py-16 md:grid-cols-12">
        <div className="md:col-span-4">
          <Logo size={72} />
          <p className="mt-6 max-w-xs font-serif text-2xl leading-snug text-white">Real estate, with a more personal perspective.</p>
          <a href={`mailto:${NOTIFY_EMAIL}`} className="link-underline mt-6 inline-block text-sm text-white">{NOTIFY_EMAIL}</a>
        </div>
        <nav aria-label="Footer" className="md:col-span-2">
          <p className="eyebrow !text-white/50">Explore</p>
          <ul className="mt-4 space-y-2.5 text-sm">
            {NAV.slice(1).map((n) => <li key={n.href}><Link className="hover:text-white" href={n.href}>{n.label}</Link></li>)}
            <li><Link className="hover:text-white" href="/saved">Saved Properties</Link></li>
          </ul>
        </nav>
        <nav aria-label="Disclosures" className="md:col-span-3">
          <p className="eyebrow !text-white/50">Disclosures</p>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li><Link className="hover:text-white" href="/legal/agency-disclosure">Michigan Agency Disclosure</Link></li>
            <li><Link className="hover:text-white" href="/legal/seller-disclosure">Seller&apos;s Disclosure Statement</Link></li>
            <li><Link className="hover:text-white" href="/legal/fair-housing">Fair Housing</Link></li>
            <li><Link className="hover:text-white" href="/legal/privacy">Privacy Policy</Link></li>
            <li><Link className="hover:text-white" href="/legal/terms">Terms of Use</Link></li>
            <li><Link className="hover:text-white" href="/legal/accessibility">Accessibility</Link></li>
            <li><Link className="hover:text-white" href="/legal">All disclosures</Link></li>
          </ul>
        </nav>
        <div className="md:col-span-3">
          <p className="eyebrow !text-white/50">Brokerage</p>
          {/* Broker identification — always shown at least as prominently as any agent name */}
          <p className="mt-4 text-base font-semibold text-white">{b.name}</p>
          <p className="text-sm">Real Estate Broker</p>
          <dl className="mt-3 space-y-1 text-sm">
            <div><dt className="sr-only">Legal name</dt><dd>{f.legal_name.value}</dd></div>
            <div><dt className="inline">Michigan Broker License: </dt><dd className="inline">{f.license_number.value}</dd></div>
            <div><dt className="sr-only">Address</dt><dd>{f.address.value}</dd></div>
            <div><dt className="sr-only">Telephone</dt><dd>{f.phone.value}</dd></div>
            <div><dt className="inline">Supervising Broker: </dt><dd className="inline">{f.supervising_broker.value}</dd></div>
          </dl>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-x flex flex-col gap-5 py-7 text-xs leading-relaxed text-white/55 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-3">
            <EqualHousingIcon className="h-8 w-8 shrink-0 text-white/70" />
            <p className="max-w-3xl">
              Equal Housing Opportunity. Information deemed reliable but not guaranteed and should be independently verified.
              Listings are subject to prior sale, change or withdrawal without notice.{" "}
              <Link href="/legal/listing-accuracy" className="underline hover:text-white">Learn more</Link>.
            </p>
          </div>
          <p className="shrink-0">© {new Date().getFullYear()} {b.name}. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
