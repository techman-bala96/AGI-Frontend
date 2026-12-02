"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandMarkIcon, BRAND_NAME } from "./BrandMark";

const NAV = [
  { href: "/", label: "Home", match: (p: string) => p === "/" },
  { href: "/config", label: "Events", match: (p: string) => p.startsWith("/config") },
  { href: "/templates", label: "Looks", match: (p: string) => p.startsWith("/templates") },
  { href: "/faces", label: "Faces", match: (p: string) => p.startsWith("/faces") },
  { href: "/editor", label: "Edit", match: (p: string) => p.startsWith("/editor") || p.startsWith("/template-editor") },
  { href: "/upload", label: "Upload", match: (p: string) => p.startsWith("/upload") },
  { href: "/dashboard", label: "Export", match: (p: string) => p.startsWith("/dashboard") },
];

/**
 * Unified product chrome — fold brand mark + Album Generation Intelligence on every page.
 * Matches design-proof-lock v2 (charcoal + brass). Never SAME / SAGE / AG letters.
 */
export function StudioShell({
  children,
  footer,
  ctaHref = "/config",
  ctaLabel = "Get started",
}: {
  children: React.ReactNode;
  footer?: React.ReactNode;
  ctaHref?: string;
  ctaLabel?: string;
}) {
  const pathname = usePathname() || "/";

  return (
    <div className="studio-shell relative flex min-h-screen flex-col text-[var(--studio-paper)]">
      <div className="studio-atmosphere pointer-events-none absolute inset-0" aria-hidden />

      <header className="relative z-30 border-b border-[var(--studio-foil)]/25 bg-[#0c0b09]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <Link href="/" className="flex min-w-0 items-center gap-2.5" aria-label={BRAND_NAME}>
            <span className="relative h-9 w-9 shrink-0 overflow-hidden rounded-sm ring-1 ring-[var(--studio-foil)]/45 sm:h-10 sm:w-10">
              <BrandMarkIcon size={40} className="h-full w-full" />
            </span>
            <span className="font-display truncate text-xs font-semibold leading-tight tracking-wide text-[var(--studio-foil)] sm:text-sm md:text-[15px]">
              {BRAND_NAME}
            </span>
          </Link>

          <nav className="hidden items-center gap-0.5 lg:flex">
            {NAV.map((item) => {
              const active = item.match(pathname);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative rounded-sm px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] transition ${
                    active
                      ? "text-[var(--studio-foil)]"
                      : "text-white/45 hover:text-white/85"
                  }`}
                >
                  {item.label}
                  {active ? (
                    <span className="studio-nav-diamond absolute -bottom-0.5 left-1/2 h-2 w-8 -translate-x-1/2" aria-hidden />
                  ) : null}
                </Link>
              );
            })}
          </nav>

          <Link
            href={ctaHref}
            className="studio-outline-btn hidden shrink-0 rounded-sm px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.1em] sm:inline-flex"
          >
            {ctaLabel} →
          </Link>
        </div>
      </header>

      <main className="relative z-10 flex-1 pb-24 lg:pb-12">{children}</main>
      {footer}

      <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t border-[var(--studio-foil)]/25 bg-[#0c0b09]/95 px-1 pb-[env(safe-area-inset-bottom,0)] backdrop-blur-md lg:hidden">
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
              <span className={`h-0.5 w-4 rounded-full ${active ? "bg-[var(--studio-foil)]" : "bg-transparent"}`} />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
