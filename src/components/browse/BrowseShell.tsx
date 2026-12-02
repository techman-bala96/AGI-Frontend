"use client";

import { BrandLockup } from "./BrandMark";
import { AppChrome } from "./AppChrome";

/**
 * Full-bleed cinematic shell.
 * - marketing: lockup header (home / auth)
 * - app: responsive sidebar + mobile bottom nav (flow pages)
 */
export function BrowseShell({
  children,
  brandHref = "/dashboard",
  nav,
  footer,
  variant = "marketing",
}: {
  children: React.ReactNode;
  brandHref?: string;
  nav?: React.ReactNode;
  footer?: React.ReactNode;
  variant?: "marketing" | "app";
}) {
  if (variant === "app") {
    return <AppChrome footer={footer}>{children}</AppChrome>;
  }

  return (
    <div className="browse-shell relative min-h-screen overflow-x-hidden text-[var(--browse-fg)]">
      <div className="browse-atmosphere pointer-events-none absolute inset-0" aria-hidden />
      <header className="relative z-20 flex items-center justify-between gap-3 px-4 py-3 sm:gap-4 sm:px-8 sm:py-5">
        <BrandLockup href={brandHref} />
        {nav}
      </header>
      <main className="relative z-10 pb-20 sm:pb-28">{children}</main>
      {footer ? <div className="relative z-20">{footer}</div> : null}
    </div>
  );
}
