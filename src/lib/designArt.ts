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

function pts(mask: SlotMask): number[][] | null {
  const list = mask?.points;
  if (!Array.isArray(list) || list.length < 3 || mask?.kind === "rect") return null;
  return list;
}

/** CSS clip-path for a non-rectangular photo area. */
export function maskClip(mask: SlotMask): string | undefined {
  const list = pts(mask);
  if (!list) return undefined;
  return `polygon(${list.map(([u, v]) => `${(u * 100).toFixed(2)}% ${(v * 100).toFixed(2)}%`).join(", ")})`;
}

function inside(u: number, v: number, poly: number[][]): boolean {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if ((yi > v) !== (yj > v) && u < ((xj - xi) * (v - yi)) / ((yj - yi) || 1e-9) + xi) hit = !hit;
  }
  return hit;
}

/** Top-left point of the visible area where a window number fits, in slot percent. */
export function labelSpot(mask: SlotMask): { left: string; top: string } | null {
  const list = pts(mask);
  if (!list) return null;
  for (let v = 0.04; v < 0.9; v += 0.04) {
    for (let u = 0.03; u < 0.9; u += 0.03) {
      if (inside(u, v, list) && inside(u + 0.08, v + 0.1, list) && inside(u, v + 0.1, list) && inside(u + 0.08, v, list)) {
        return { left: `${(u * 100).toFixed(1)}%`, top: `${(v * 100).toFixed(1)}%` };
      }
    }
  }
  return null;
}
