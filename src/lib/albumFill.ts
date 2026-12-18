import type { AlbumSheet, AlbumSlot } from "./api";

export type FillInfo = { match?: string; missing?: string[]; warning?: string; placing?: string; series?: string };

export function fillOf(slot: AlbumSlot): FillInfo | null {
  const fill = (slot.instructions as { fill?: FillInfo } | null | undefined)?.fill;
  return fill || null;
}

/** Counts across the album: filled slots, empty slots, and slots flagged as a partial match. */
export function fillSummary(sheets: AlbumSheet[]) {
  const slots = sheets.flatMap((s) => s.slots);
  const filled = slots.filter((s) => s.image_id);
  const flagged = slots.filter((s) => {
    const f = fillOf(s);
    // A note alone (e.g. print resolution) is not a partial match; the note still shows on the slot.
    return Boolean(s.image_id && f && (f.match === "partial" || (f.missing && f.missing.length)));
  });
  return { total: slots.length, filled: filled.length, empty: slots.length - filled.length, flagged };
}
