"use client";

import { useRef } from "react";

/** Horizontal studio gallery row — light-table of album spreads / event packs. */
export function PosterRail({
  title,
  subtitle,
  children,
  className = "",
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);

  function scrollBy(dir: -1 | 1) {
    const el = scrollerRef.current;
    if (!el) return;
    const amount = Math.min(el.clientWidth * 0.8, 640);
    el.scrollBy({ left: dir * amount, behavior: "smooth" });
  }

  return (
    <section className={`relative ${className}`}>
      <div className="mb-3 flex items-end justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <div>
          <h2 className="font-heading text-base font-bold tracking-tight text-[var(--studio-paper)] sm:text-lg md:text-xl">
            {title}
          </h2>
          {subtitle ? (
            <p className="mt-0.5 text-xs text-white/45 sm:text-sm">{subtitle}</p>
          ) : null}
        </div>
        <div className="hidden gap-2 sm:flex">
          <button
            type="button"
            aria-label="Previous"
            onClick={() => scrollBy(-1)}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/12 bg-white/[0.04] text-white/70 transition hover:border-[var(--studio-foil)]/40 hover:text-white"
          >
            ‹
          </button>
          <button
            type="button"
            aria-label="Next"
            onClick={() => scrollBy(1)}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/12 bg-white/[0.04] text-white/70 transition hover:border-[var(--studio-foil)]/40 hover:text-white"
          >
            ›
          </button>
        </div>
      </div>
      <div
        ref={scrollerRef}
        className="poster-rail flex gap-3 overflow-x-auto scroll-smooth px-4 pb-2 sm:gap-3.5 sm:px-6 lg:px-8"
      >
        {children}
      </div>
    </section>
  );
}
