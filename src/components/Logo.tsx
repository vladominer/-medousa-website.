import Link from "next/link";

/** The official Medousa Developers logo, displayed unaltered (square, no crop / recolor / distortion). */
export function Logo({ size = 64, href = "/", className = "" }: { size?: number; href?: string | null; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  const img = <img src="/brand/medousa-logo.png" width={size} height={size} alt="Medousa Developers" className={`block aspect-square shrink-0 ${className}`} style={{ width: size, height: size }} />;
  return href ? <Link href={href} aria-label="Medousa Developers Realty — home" className="block shrink-0">{img}</Link> : img;
}
