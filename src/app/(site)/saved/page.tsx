import type { Metadata } from "next";
import { SavedListings } from "@/components/site/SavedListings";
import { PageHero } from "@/components/site/Section";

export const metadata: Metadata = { title: "Saved Properties", robots: { index: false } };

export default function SavedPage() {
  return (
    <>
      <PageHero eyebrow="Favorites" title="Saved Properties"><p>Properties you save are stored privately in this browser.</p></PageHero>
      <section className="container-x py-14"><SavedListings /></section>
    </>
  );
}
