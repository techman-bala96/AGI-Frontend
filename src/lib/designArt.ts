"use client";

import { useEffect, useState } from "react";
import { authedImageUrl } from "@/lib/api";

/** Visible outline of a photo area, slot-normalised (0..1 inside the window box). */
export type SlotMask = { kind?: string; points?: number[][] } | null | undefined;

const cache = new Map<string, Promise<string>>();

function apiPath(url: string): string {
  const at = url.indexOf("/api/v1/");
  return at >= 0 ? url.slice(at) : url;
}

/**
 * The template's own artwork (background, text, decorations and empty photo areas),
 * loaded with the session token. One fetch per design, shared by every card.
 */
export function useDesignImage(url?: string | null): string | null {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    if (!url) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSrc(null);
      return;
    }
    let live = true;
    const key = apiPath(url);
    let job = cache.get(key);
    if (!job) {
      job = authedImageUrl(key);
      cache.set(key, job);
      job.catch(() => cache.delete(key));
    }
    job.then((next) => { if (live) setSrc(next); }).catch(() => { if (live) setSrc(null); });
    return () => { live = false; };
  }, [url]);
  return src;
}

/** Polygon points of a shaped photo area, or null for a plain rectangle. */
export function maskPoints(mask: SlotMask): number[][] | null {
  const list = mask?.points;
  if (!Array.isArray(list) || list.length < 3 || mask?.kind === "rect") return null;
  return list;
}

/** CSS clip-path for a non-rectangular photo area. */
export function maskClip(mask: SlotMask): string | undefined {
  const list = maskPoints(mask);
  if (!list) return undefined;
  return `polygon(${list.map(([u, v]) => `${(u * 100).toFixed(2)}% ${(v * 100).toFixed(2)}%`).join(", ")})`;
}

export type SlotSample = { photo?: string; crop?: number[]; people?: number } | null | undefined;

const PRINT_DPI = 300;

function pct(v: number): string {
  return `${Math.round(v * 100)}%`;
}

/** A readable name for a sample photo file stem ("gen-wt-34-candids" -> "Candids"). */
export function samplePhotoName(stem?: string): string {
  const words = String(stem || "").replace(/^gen-/, "").split("-").filter((w) => !/^(wt|wc|fullhead|wedding|\d+)$/.test(w));
  const text = words.join(" ") || "sample";
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Size, shape and sample crop of one photo area, for its details popover. */
export function slotFacts(
  slot: { width_pct: number; height_pct: number; mask?: SlotMask; sample?: SlotSample },
  canvasW?: number | null,
  canvasH?: number | null,
  sample = false,
): { label: string; value: string }[] {
  const W = canvasW || 8400;
  const H = canvasH || 4500;
  const pw = Math.round((W * slot.width_pct) / 100);
  const ph = Math.round((H * slot.height_pct) / 100);
  const facts = [
    { label: "Size", value: `${(pw / PRINT_DPI).toFixed(1)} × ${(ph / PRINT_DPI).toFixed(1)} in · ${pw} × ${ph} px` },
    { label: "Shape", value: maskPoints(slot.mask) ? "Shaped, follows the design outline" : pw > ph * 1.15 ? "Landscape rectangle" : ph > pw * 1.15 ? "Portrait rectangle" : "Square" },
  ];
  const s = slot.sample;
  if (sample && s?.photo) {
    facts.push({ label: "Sample photo", value: `${samplePhotoName(s.photo)}${s.people ? ` · ${s.people} ${s.people === 1 ? "person" : "people"}` : ""}` });
    if (Array.isArray(s.crop) && s.crop.length === 4) {
      const [x, y, w, h] = s.crop;
      facts.push({ label: "Crop", value: `${pct(w)} × ${pct(h)} of the photo, from ${pct(x)} left, ${pct(y)} top · faces kept whole` });
    }
  }
  return facts;
}
