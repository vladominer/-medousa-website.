export function SectionHeading({ eyebrow, title, children, align = "left" }: { eyebrow?: string; title: string; children?: React.ReactNode; align?: "left" | "center" }) {
  return (
    <div className={align === "center" ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h2 className="mt-3 text-[40px] leading-[1.05] sm:text-[52px]">{title}</h2>
      {children && <div className="mt-4 text-[17px] leading-relaxed text-charcoal/70">{children}</div>}
    </div>
  );
}

export function PageHero({ eyebrow, title, children, image }: { eyebrow: string; title: string; children?: React.ReactNode; image?: React.ReactNode }) {
  return (
    <section className="border-b border-line bg-ivory pt-[76px] lg:pt-[88px]">
      <div className={`container-x grid items-end gap-10 py-14 sm:py-20 ${image ? "lg:grid-cols-[1.1fr_1fr]" : ""}`}>
        <div className="animate-fade-up">
          <p className="eyebrow">{eyebrow}</p>
          <h1 className="mt-4 max-w-3xl text-[46px] leading-[1.02] sm:text-[68px]">{title}</h1>
          {children && <div className="mt-6 max-w-xl text-[17px] leading-relaxed text-charcoal/70">{children}</div>}
        </div>
        {image}
      </div>
    </section>
  );
}
