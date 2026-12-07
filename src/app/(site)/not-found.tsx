import Link from "next/link";
export default function NotFound() {
  return (
    <section className="container-x flex min-h-[70vh] flex-col items-start justify-center pt-28">
      <p className="eyebrow">404</p>
      <h1 className="mt-3 text-[52px] leading-none sm:text-[68px]">This page isn&apos;t available.</h1>
      <p className="mt-5 max-w-lg text-charcoal/70">The property may have been sold, withdrawn, or the link may be out of date.</p>
      <div className="mt-8 flex gap-3"><Link href="/listings" className="btn-primary">Browse listings</Link><Link href="/" className="btn-outline">Home</Link></div>
    </section>
  );
}
