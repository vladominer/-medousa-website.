"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { readFavorites } from "../FavoriteButton";

export function SavedListings() {
  const [ids, setIds] = useState<string[] | null>(null);
  useEffect(() => {
    const load = () => setIds(readFavorites());
    load();
    window.addEventListener("medousa:favorites", load);
    return () => window.removeEventListener("medousa:favorites", load);
  }, []);
  if (ids === null) return <p className="text-ash">Loading…</p>;
  if (!ids.length) return (
    <div className="border border-line bg-white p-12 text-center">
      <p className="font-serif text-3xl">You haven&apos;t saved any properties yet.</p>
      <p className="mt-2 text-ash">Tap the heart on any listing to save it here.</p>
      <Link href="/listings" className="btn-primary mt-6">Browse listings</Link>
    </div>
  );
  return <SavedGrid ids={ids} />;
}

function SavedGrid({ ids }: { ids: string[] }) {
  const [items, setItems] = useState<{ id: string; slug: string; price: string; address: string; city: string; cover: string | null; status: string }[] | null>(null);
  useEffect(() => {
    fetch(`/api/saved?ids=${ids.join(",")}`).then((r) => r.json()).then((d) => setItems(d.items)).catch(() => setItems([]));
  }, [ids.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!items) return <p className="text-ash">Loading…</p>;
  if (!items.length) return <p className="text-ash">Your saved properties are no longer available.</p>;
  return (
    <ul className="grid gap-x-8 gap-y-12 sm:grid-cols-2 xl:grid-cols-3">
      {items.map((l) => (
        <li key={l.id}>
          <Link href={`/property/${l.slug}`} className="group block">
            <div className="aspect-[4/3] overflow-hidden bg-stone">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {l.cover && <img src={l.cover.includes("unsplash") ? `${l.cover}?w=800&q=75&auto=format&fit=crop` : l.cover} alt={`${l.address} — exterior`} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />}
            </div>
            <p className="mt-4 font-serif text-3xl">{l.price}</p>
            <p className="mt-1 font-semibold">{l.address}</p>
            <p className="text-sm text-ash">{l.city} · {l.status}</p>
          </Link>
        </li>
      ))}
    </ul>
  );
}
