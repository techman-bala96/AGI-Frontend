"use client";

/** Locked brand asset: Logo C — mandala-fold album spine (no lettermarks). */
export const LOGO_C_SRC = "/brand/logo-c-mandala-spread.jpg";

/**
 * Distinct product mark for Album Generation Intelligence.
 * Uses locked Logo C (mandala-spread). Never "AG" letterforms.
 */
export function BrandMark({
  size = 28,
  className = "",
  title = "Album Generation Intelligence",
  rounded = true,
}: {
  size?: number;
  className?: string;
  title?: string;
  rounded?: boolean;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={LOGO_C_SRC}
      width={size}
      height={size}
      alt={title}
      title={title}
      className={`shrink-0 object-cover ${rounded ? "rounded-md" : ""} ${className}`}
      style={{ width: size, height: size }}
      draggable={false}
    />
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
        inverted ? "text-amber-100/95" : "text-teal-800 dark:text-teal-200"
      } ${className}`}
    >
      <BrandMark size={size} className="ring-1 ring-amber-500/30" />
      <div className="min-w-0 leading-tight">
        <p
          className={`font-heading font-bold tracking-tight ${
            compact ? "text-sm" : "text-base sm:text-lg"
          }`}
        >
          Album Generation Intelligence
        </p>
        {!compact && (
          <p
            className={`text-[10px] font-medium uppercase tracking-[0.14em] ${
              inverted ? "text-amber-200/55" : "text-slate-500"
            }`}
          >
            Photo &amp; template studio
          </p>
        )}
      </div>
    </div>
  );
}
