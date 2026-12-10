"use client";

import { maskPoints, type SlotMask } from "@/lib/designArt";

/** Subtle outline that follows a photo area's visible shape. CSS shows it on hover, focus or pick. */
export function SlotHighlight({ mask, className = "bs-hl" }: { mask?: SlotMask; className?: string }) {
  const list = maskPoints(mask) || [[0, 0], [1, 0], [1, 1], [0, 1]];
  const points = list.map(([u, v]) => `${(u * 100).toFixed(2)},${(v * 100).toFixed(2)}`).join(" ");
  return (
    <svg className={className} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <polygon points={points} />
    </svg>
  );
}
