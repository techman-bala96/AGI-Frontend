"use client";

import Link from "next/link";
import Image from "next/image";

/** Approved brand mark (mandala-fold asset) — never letter monogram; never label as “Logo C”. */
export const BRAND_MARK_SRC = "/brand/logo-c-mandala-spread.jpg";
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
      className={`group inline-flex max-w-[78vw] items-center gap-2.5 text-white transition hover:opacity-90 sm:max-w-none ${className}`}
      aria-label={BRAND_NAME}
    >
      <span className="relative h-9 w-9 shrink-0 overflow-hidden rounded-sm ring-1 ring-white/15 transition group-hover:ring-[var(--browse-ember)]/45 sm:h-10 sm:w-10">
        <BrandMarkIcon size={40} className="h-full w-full" />
      </span>
      <span className="font-heading text-sm font-extrabold leading-tight tracking-tight sm:text-base md:text-lg">
        {BRAND_NAME}
      </span>
    </Link>
  );
}
