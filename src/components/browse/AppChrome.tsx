"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandMarkIcon, BRAND_NAME } from "./BrandMark";

const NAV = [
  { href: "/dashboard", label: "Studio", match: (p: string) => p === "/dashboard" || p === "/" },
  { href: "/config", label: "Events", match: (p: string) => p.startsWith("/config") },
  { href: "/templates", label: "Looks", match: (p: string) => p.startsWith("/templates") },
  { href: "/faces", label: "Faces", match: (p: string) => p.startsWith("/faces") },
  { href: "/upload", label: "Upload", match: (p: string) => p.startsWith("/upload") },
  { href: "/editor", label: "Edit", match: (p: string) => p.startsWith("/editor") || p.startsWith("/template-editor") },
];

/** Responsive studio chrome — desktop sidebar, tablet rail, mobile bottom tabs. */
export function AppChrome({
  children,
  footer,
}: {
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const pathname = usePathname() || "/";
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="browse-shell relative flex min-h-screen text-[var(--browse-fg)]">
      <div className="browse-atmosphere pointer-events-none absolute inset-0" aria-hidden />

      <aside
        className={`relative z-30 hidden shrink-0 flex-col border-r border-white/8 bg-[#0c0a09]/80 backdrop-blur-md md:flex ${
          expanded ? "w-56" : "w-[4.25rem] lg:w-56"
        }`}
      >
        <div className="flex items-center gap-2.5 px-3 py-4 lg:px-4">
          <span className="relative h-9 w-9 shrink-0 overflow-hidden rounded-sm ring-1 ring-[var(--studio-foil)]/25">
            <BrandMarkIcon size={36} className="h-full w-full" />
          </span>
          <div className={`${expanded ? "block" : "hidden"} min-w-0 lg:block`}>
            <p className="font-heading text-[11px] font-extrabold leading-snug tracking-tight text-[var(--studio-paper)]">
              {BRAND_NAME}
            </p>
            <p className="mt-0.5 text-[10px] uppercase tracking-[0.14em] text-[var(--studio-foil)]/80">
              Album studio
            </p>
          </div>
        </div>
        <nav className="mt-1 flex flex-1 flex-col gap-0.5 px-2">
          {NAV.map((item) => {
            const active = item.match(pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-sm px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? "bg-[var(--studio-foil)]/15 text-[var(--studio-foil)]"
                    : "text-white/50 hover:bg-white/[0.04] hover:text-white"
                }`}
                title={item.label}
              >
                <span className={`${expanded ? "inline" : "sr-only"} lg:inline`}>{item.label}</span>
                <span className={`${expanded ? "hidden" : "inline"} font-heading lg:hidden`}>
                  {item.label.slice(0, 1)}
                </span>
              </Link>
            );
          })}
        </nav>
        <button
          type="button"
          className="m-2 hidden rounded-sm border border-white/10 px-2 py-1 text-xs text-white/35 md:block lg:hidden"
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded ? "‹" : "›"}
        </button>
      </aside>

      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-white/8 px-4 py-3 md:hidden">
          <Link href="/dashboard" className="flex min-w-0 items-center gap-2" aria-label={BRAND_NAME}>
            <span className="relative h-8 w-8 shrink-0 overflow-hidden rounded-sm ring-1 ring-[var(--studio-foil)]/25">
              <BrandMarkIcon size={32} className="h-full w-full" />
            </span>
            <span className="font-heading truncate text-xs font-extrabold leading-tight text-[var(--studio-paper)]">
              {BRAND_NAME}
            </span>
          </Link>
          <Link
            href="/config"
            className="shrink-0 rounded-sm bg-[var(--studio-foil)] px-3 py-1.5 text-xs font-semibold text-[#100e0c]"
          >
            New
          </Link>
        </header>

        <main className="flex-1 pb-24 md:pb-10">{children}</main>
        {footer}

        <nav className="browse-mobile-nav fixed inset-x-0 bottom-0 z-40 flex border-t border-white/8 px-1 pb-[env(safe-area-inset-bottom,0)] backdrop-blur-md md:hidden">
          {NAV.slice(0, 5).map((item) => {
            const active = item.match(pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[10px] font-semibold uppercase tracking-wide ${
                  active ? "text-[var(--studio-foil)]" : "text-white/40"
                }`}
              >
                <span
                  className={`h-0.5 w-5 rounded-full ${active ? "bg-[var(--studio-foil)]" : "bg-transparent"}`}
                />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
