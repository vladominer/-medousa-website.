import type { Brokerage } from "./settings";
import { NOTIFY_EMAIL } from "./settings";
import { absUrl } from "./seo";

/** RealEstateAgent / LocalBusiness data — placeholder fields are omitted rather than published. */
export function organizationLd(b: Brokerage) {
  const f = b.fields;
  return {
    "@context": "https://schema.org",
    "@type": "RealEstateAgent",
    name: b.name,
    url: absUrl("/"),
    logo: absUrl("/brand/medousa-logo.png"),
    image: absUrl("/brand/medousa-logo.png"),
    email: NOTIFY_EMAIL,
    areaServed: { "@type": "State", name: "Michigan" },
    ...(f.phone.placeholder ? {} : { telephone: f.phone.value }),
    ...(f.address.placeholder ? {} : { address: f.address.value }),
  };
}
