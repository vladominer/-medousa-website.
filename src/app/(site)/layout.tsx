import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { DevBanner } from "@/components/site/DevBanner";
import { DepthFX } from "@/components/site/DepthFX";
import { isLaunched } from "@/lib/settings";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  // Keep search engines out until the launch checklist is complete and the site is switched live.
  return (await isLaunched()) ? {} : { robots: { index: false, follow: false } };
}

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:bg-white focus:px-4 focus:py-2">Skip to content</a>
      <Header />
      <main id="main">{children}</main>
      <Footer />
      <DevBanner />
      <DepthFX />
    </>
  );
}
