import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { DevBanner } from "@/components/site/DevBanner";
import { DepthFX } from "@/components/site/DepthFX";
import { isLaunched } from "@/lib/settings";
import type { Metadata } from "next";
import { databaseUrl } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  // Keep search engines out until the launch checklist is complete and the site is switched live.
  if (!databaseUrl()) return { robots: { index: false, follow: false } };
  return (await isLaunched()) ? {} : { robots: { index: false, follow: false } };
}

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  if (!databaseUrl()) return <SetupNotice />;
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

/** Shown right after a first deployment, before a database is connected. */
function SetupNotice() {
  return (
    <main className="grid min-h-screen place-items-center bg-ivory px-6 py-16">
      <div className="max-w-xl text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/medousa-logo.png" alt="Medousa Developers Realty" width={88} height={88} className="mx-auto" />
        <h1 className="mt-8 text-[44px] leading-[1.05]">Almost ready.</h1>
        <p className="mt-5 text-[17px] leading-relaxed text-charcoal/75">
          The website is deployed, but no database is connected yet. In your Vercel project open <strong>Storage</strong>, create a
          <strong> Neon</strong> Postgres database and connect it to this project, then open <strong>Deployments</strong> and choose
          <strong> Redeploy</strong>. The listings, forms and dashboard will appear automatically.
        </p>
      </div>
    </main>
  );
}
