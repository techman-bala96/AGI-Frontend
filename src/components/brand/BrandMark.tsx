"use client";

/**
 * App brand helpers — re-export the unified studio mark.
 * Mandala-fold album spine asset; never letter monograms.
 */
export {
  BRAND_MARK_SRC,
  BRAND_NAME,
  BrandMarkIcon,
  BrandLockup as StudioBrandLockup,
} from "@/components/browse/BrandMark";
export { BRAND_MARK_SRC as LOGO_C_SRC } from "@/components/browse/BrandMark";

import { BrandMarkIcon, BRAND_NAME } from "@/components/browse/BrandMark";

/** Compact mark for editor chrome / lockups. */
export function BrandMark({
  size = 28,
  className = "",
  title = BRAND_NAME,
  rounded = true,
}: {
  size?: number;
  className?: string;
  title?: string;
  rounded?: boolean;
}) {
  return (
    <span
      title={title}
      className={`inline-flex shrink-0 overflow-hidden ${rounded ? "rounded-sm" : ""} ${className}`}
      style={{ width: size, height: size }}
    >
      <BrandMarkIcon size={size} className="h-full w-full" />
    </span>
  );
}

export function BrandLockup({
  compact = false,
  inverted = false,
  className = "",
  markSize,
}: {
  compact?: boolean;
  inverted?: boolean;
  className?: string;
  markSize?: number;
}) {
  const size = markSize ?? (compact ? 28 : 36);
  return (
    <div
      className={`flex items-center gap-2.5 ${
        inverted ? "text-[#e8e6e3]" : "text-teal-800 dark:text-teal-200"
      } ${className}`}
    >
      <BrandMark size={size} className="ring-1 ring-white/15" />
      <div className="min-w-0 leading-tight">
        <p
          className={`font-heading font-bold tracking-tight ${
            compact ? "text-sm" : "text-base sm:text-lg"
          }`}
        >
          {BRAND_NAME}
        </p>
        {!compact && (
          <p
            className={`text-[10px] font-medium uppercase tracking-[0.14em] ${
              inverted ? "text-white/45" : "text-slate-500"
            }`}
          >
            Photo &amp; template studio
          </p>
        )}
      </div>
    </div>
  );
}
