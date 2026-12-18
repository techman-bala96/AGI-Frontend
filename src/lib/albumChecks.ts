import type { AlbumSheet, AlbumSlot } from "./api";
import { fillOf } from "./albumFill";

/** One gentle, optional thing a person may want to look at in Edit before printing. */
export type AlbumCheck = {
  key: string;
  sheet: number;
  label: string;
  tip: string;
  empty: boolean;
};

const ROLE_WORDS: Record<string, string> = {
  bride: "Bride",
  groom: "Groom",
  fam: "Family",
  family: "Family",
  frd: "Friends",
  friends: "Friends",
  priest: "Priest",
  mother: "Mother",
  father: "Father",
  main_couple: "Couple",
};

/** "bride+groom(2)" -> "Couple", "fam(5-7)" -> "Family", "groom+priest(2)" -> "Groom & Priest". */
export function subjectOf(slot: AlbumSlot): string | null {
  const ins = (slot.instructions || {}) as { layer_info?: { placing?: string; rule?: { text?: string; none?: boolean } } };
  const info = ins.layer_info;
  const rule = info?.rule;
  const text = String(rule?.text || "").toLowerCase();
  const placing = String(info?.placing || "").toLowerCase();
  const roles = text.replace(/\(.*?\)/g, "").split("+").map((r) => r.trim()).filter(Boolean);
  if (roles.includes("bride") && roles.includes("groom") && roles.length === 2) return "Couple";
  const named = roles.filter((r) => r !== "none").map((r) => ROLE_WORDS[r] || r.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()));
  if (named.length) return named.join(" & ");
  if (rule?.none || /\b(venue|mandap|decor|detail|object|place|stage)\b/.test(placing)) return "Venue & decor";
  if (placing) {
    const word = placing.replace(/\(.*?\)/g, "").trim().split(/\s+/).slice(0, 3).join(" ");
    return word ? word[0].toUpperCase() + word.slice(1) : null;
  }
  return null;
}

function tipsFor(slot: AlbumSlot, allFilled: boolean): { tip: string; empty: boolean } | null {
  if (!slot.image_id) return { tip: "This window is empty. Choose a photo for it in Edit.", empty: true };
  const fill = fillOf(slot);
  const warning = String(fill?.warning || "");
  const missing = (fill?.missing || []).length > 0 || /missing/i.test(warning);
  const crop = /Least-bad fill|cut a head|cut by the photo|outside the visible mask|on the fold|on the seam/i.test(warning);
  const lowRes = /below 300 dpi/i.test(warning);
  const count = /asks for at least/i.test(warning);
  // A repeated frame ("Second frame of a similar photo") is expected when the same moment was
  // shot twice; it is not something the user needs to fix, so it never becomes a tip.
  void allFilled;
  if (missing) return { tip: "The people this window asks for weren't clearly recognised. Verify in Edit.", empty: false };
  if (crop) return { tip: "The crop is tight here. Check it in Edit.", empty: false };
  if (count) return { tip: "Fewer people are visible than this window expects. Check it in Edit.", empty: false };
  if (lowRes) return { tip: "Low resolution for print. Swap for a sharper photo if you have one.", empty: false };
  return null;
}

/** Optional checks across the album, in sheet order, with human labels such as "Sheet 2 · Bride". */
export function albumChecks(sheets: AlbumSheet[]): AlbumCheck[] {
  const all = sheets.flatMap((s) => s.slots);
  const allFilled = all.length > 0 && all.every((s) => s.image_id);
  const out: AlbumCheck[] = [];
  sheets.forEach((sheet, si) => {
    sheet.slots.forEach((slot, wi) => {
      const t = tipsFor(slot, allFilled);
      if (!t) return;
      const subject = subjectOf(slot) || "Window " + (wi + 1);
      out.push({ key: String(slot.id), sheet: si, label: "Sheet " + (si + 1) + " · " + subject, tip: t.tip, empty: t.empty });
    });
  });
  // Same sheet, same subject and same tip become one line, so the list stays short.
  const merged: AlbumCheck[] = [];
  const seen = new Map<string, AlbumCheck & { count: number }>();
  for (const c of out) {
    const k = c.label + "|" + c.tip;
    const prev = seen.get(k);
    if (prev) {
      prev.count += 1;
      prev.label = c.label + " × " + prev.count;
      continue;
    }
    const copy = Object.assign({}, c, { count: 1 });
    seen.set(k, copy);
    merged.push(copy);
  }
  return merged;
}
