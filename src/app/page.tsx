"use client";

import { useEffect } from "react";
import Link from "next/link";
import { BrowseShell } from "@/components/browse/BrowseShell";
import { BrandMarkIcon, BRAND_NAME } from "@/components/browse/BrandMark";

export default function Home() {
  useEffect(() => {
    if (typeof window !== "undefined" && localStorage.getItem("album_builder_token")) {
      window.location.href = "/dashboard";
    }
  }, []);

  return (
    <BrowseShell
      brandHref="/"
      nav={
        <div className="flex items-center gap-3">
          <Link
            href="/login"
            className="cursor-pointer text-sm font-medium text-white/65 transition hover:text-white"
          >
            Sign in
          </Link>
          <Link
            href="/signup"
            className="cursor-pointer rounded-sm bg-[var(--studio-paper)] px-3 py-2 text-sm font-semibold text-[#100e0c] transition hover:bg-white sm:px-4"
          >
            Join studio
          </Link>
        </div>
      }
    >
      <section className="browse-rise relative flex min-h-[78vh] flex-col justify-end px-4 pb-16 sm:px-8 sm:pb-24">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="browse-hero-media absolute inset-0 bg-gradient-to-br from-[#2a2218] via-[#14110e] to-[#100e0c]" />
          <div className="absolute inset-0 bg-gradient-to-t from-[var(--browse-bg)] via-[var(--browse-bg)]/50 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-r from-[var(--browse-bg)]/95 via-[var(--browse-bg)]/40 to-transparent" />
        </div>

        <div className="relative max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--studio-foil)]">
            Print-ready albums · India event studio
          </p>
          <h1 className="font-heading mt-4 flex flex-wrap items-center gap-3 text-3xl font-extrabold leading-[1.05] tracking-tight text-[var(--studio-paper)] sm:gap-4 sm:text-5xl md:text-6xl">
            <span className="relative inline-flex h-14 w-14 shrink-0 overflow-hidden rounded-sm ring-1 ring-[var(--studio-foil)]/30 sm:h-16 sm:w-16 md:h-[4.5rem] md:w-[4.5rem]">
              <BrandMarkIcon size={72} className="h-full w-full" />
            </span>
            <span>{BRAND_NAME}</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg text-white/60 sm:text-xl">
            Build ceremonial and candid albums for every Indian occasion — from Valaikappu to corporate —
            with studio-grade edit tools on phone and desktop.
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <Link
              href="/login"
              className="cursor-pointer rounded-sm bg-[var(--studio-foil)] px-6 py-3.5 text-sm font-semibold text-[#100e0c] transition hover:brightness-110"
            >
              Sign in
            </Link>
            <Link
              href="/config"
              className="cursor-pointer rounded-sm border border-white/20 bg-white/[0.04] px-6 py-3.5 text-sm font-semibold text-[var(--studio-paper)] transition hover:border-[var(--studio-foil)]/45 hover:bg-white/[0.07]"
            >
              Start as guest
            </Link>
          </div>
        </div>
      </section>
    </BrowseShell>
  );
}
