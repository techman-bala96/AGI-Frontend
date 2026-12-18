"use client";

import { BrandLockup, ThoranamFrameMark } from "./BrandMark";

export { BrandMark, BrandLockup, ThoranamFrameMark } from "./BrandMark";

export function FannedSheets({ className = "", title }: { className?: string; title?: string }) {
  return <ThoranamFrameMark className={className} title={title} decorative={!title} />;
}

export function Lockup({ href = "/dashboard", compact = false }: { href?: string; compact?: boolean }) {
  return <BrandLockup href={href} compact={compact} />;
}
