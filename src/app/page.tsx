"use client";

import { useEffect } from "react";
import Link from "next/link";
import { StudioShell } from "@/components/browse/StudioShell";
import { BrandMarkIcon, BRAND_NAME } from "@/components/browse/BrandMark";

export default function Home() {
  useEffect(() => {
    if (typeof window !== "undefined" && localStorage.getItem("album_builder_token")) {
      window.location.href = "/dashboard";
    }
  }, []);

  return (
    <StudioShell ctaHref="/login" ctaLabel="Sign in">
      <section className="browse-rise mx-auto grid max-w-7xl gap-10 px-4 py-10 sm:px-6 lg:grid-cols-2 lg:items-center lg:gap-14 lg:px-8 lg:py-16">
        <div>
          <h1 className="font-display text-4xl leading-[1.08] text-[var(--studio-foil)] sm:text-5xl md:text-6xl">
            Capture the Moment.
            <br />
            Cherish Forever.
          </h1>
          <div className="studio-flourish my-5" aria-hidden />
          <p className="max-w-md text-base text-white/60 sm:text-lg">
            AI-powered album generation that turns your memories into timeless, beautiful stories —
            Traditional, Candid, or both.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/config?look=traditional"
              className="inline-flex cursor-pointer items-center gap-2 rounded-sm bg-[var(--studio-foil)] px-5 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-[#100e0c] transition hover:brightness-110"
            >
              <BrandMarkIcon size={16} className="h-4 w-4 rounded-sm" />
              Traditional
            </Link>
            <Link
              href="/config?look=candid"
              className="studio-outline-btn inline-flex cursor-pointer rounded-sm px-5 py-3 text-xs font-semibold uppercase tracking-[0.12em]"
            >
              Candid
            </Link>
            <Link
              href="/config?look=both"
              className="studio-outline-btn inline-flex cursor-pointer rounded-sm px-5 py-3 text-xs font-semibold uppercase tracking-[0.12em]"
            >
              Traditional + Candid
            </Link>
          </div>
          <p className="mt-10 text-[10px] font-semibold uppercase tracking-[0.28em] text-white/35">
            Indian · Authentic · Unforgettable
          </p>
          <div className="studio-flourish mt-4 max-w-[12rem]" aria-hidden />
        </div>

        <div className="browse-rise browse-rise-delay-1 relative mx-auto w-full max-w-lg">
          <div className="studio-gold-grid-card overflow-hidden rounded-sm p-3 sm:p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BrandMarkIcon size={22} className="h-5 w-5 rounded-sm" />
                <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--studio-foil)]">
                  Featured Gambits · 15×28
                </span>
              </div>
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/40">
                Premium album preview
              </span>
            </div>
            <div className="relative aspect-[4/5] overflow-hidden rounded-sm bg-gradient-to-br from-[#3a3018] via-[#1a1410] to-[#0a0806]">
              <div className="absolute inset-0 flex items-center justify-center p-10 opacity-90">
                <BrandMarkIcon size={280} className="h-full w-full max-w-[70%] object-contain opacity-80" />
              </div>
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-4">
                <span className="inline-flex rounded-full bg-black/70 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--studio-foil)] ring-1 ring-[var(--studio-foil)]/40">
                  15×28 · Portrait · Premium
                </span>
              </div>
            </div>
          </div>
          <p className="mt-3 text-center text-[10px] uppercase tracking-[0.16em] text-white/30">
            {BRAND_NAME}
          </p>
        </div>
      </section>
    </StudioShell>
  );
}
