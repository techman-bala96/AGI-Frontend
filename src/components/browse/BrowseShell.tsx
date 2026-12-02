"use client";

import { StudioShell } from "./StudioShell";

/** Alias — every page uses the same unified studio shell. */
export function BrowseShell({
  children,
  footer,
  brandHref: _brandHref,
  nav: _nav,
  variant: _variant,
}: {
  children: React.ReactNode;
  brandHref?: string;
  nav?: React.ReactNode;
  footer?: React.ReactNode;
  variant?: "marketing" | "app";
}) {
  return <StudioShell footer={footer}>{children}</StudioShell>;
}
