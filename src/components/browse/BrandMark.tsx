"use client";

import Link from "next/link";
import Image from "next/image";

/** Approved mandala-fold brand mark — never letter monogram; never “Logo C” / SAME / SAGE in UI. */
export const BRAND_MARK_SRC = "/brand/logo-c-mandala-spread.png";
export const BRAND_NAME = "Album Generation Intelligence";

export function BrandMarkIcon({
  className = "",
  size = 28,
}: {
  className?: string;
  size?: number;
}) {
  return (
    <Image
      src={BRAND_MARK_SRC}
      alt=""
      width={size}
      height={size}
      className={`object-cover ${className}`}
      priority
    />
  );
}

export function BrandLockup({
  href = "/",
  className = "",
}: {
  href?: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={`group inline-flex max-w-[78vw] items-center gap-2.5 text-[var(--studio-foil)] transition hover:opacity-90 sm:max-w-none ${className}`}
      aria-label={BRAND_NAME}
    >
      <span className="relative h-9 w-9 shrink-0 overflow-hidden rounded-sm ring-1 ring-[var(--studio-foil)]/40 sm:h-10 sm:w-10">
        <BrandMarkIcon size={40} className="h-full w-full" />
      </span>
      <span className="font-display text-sm font-semibold leading-tight tracking-wide sm:text-base md:text-lg">
        {BRAND_NAME}
      </span>
    </Link>
  );
}
