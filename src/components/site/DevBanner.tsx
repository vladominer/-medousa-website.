import { isLaunched } from "@/lib/settings";

export async function DevBanner() {
  if (await isLaunched()) return null;
  return (
    <>
      <div aria-hidden className="h-8" />
      <div role="note" className="fixed inset-x-0 bottom-0 z-[45] bg-[#2f2a1e]/95 px-4 py-2 text-center text-[11px] tracking-wide text-[#f3e6c8] backdrop-blur">
        Development preview — brokerage credentials and disclosures are not yet verified. Demonstration listings are fictional.
      </div>
    </>
  );
}
