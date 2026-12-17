/**
 * Human-in-the-loop slot rules: what a slot's "placing | rule | edit" info allows.
 *
 * Works from any slot's layer info (golden PSD, admin edit, a new template from
 * the Template Creator, or the user's own private template). The rule's people
 * roles come first; when a slot has no rule people, words in its placing decide
 * (couple, bride, groom, family, friends, venue, decor, ring ...).
 */
import type { LayerInfo } from "./api";

export type Registered = { label: string; role?: string; relation?: string; object?: string };

export type SlotMatch = {
  kind: "couple" | "bride" | "groom" | "family" | "friends" | "group" | "object" | "mixed" | "open";
  /** e.g. "Couple — Bride & Groom" */
  title: string;
  /** Why these options are shown. */
  reason: string;
  /** Rule roles this slot accepts (bride, groom, fam, frd, nbr, col, priest, bday). Empty = no people. */
  roles: string[];
  /** Objects/places are the subject of this slot. */
  objects: boolean;
  /** Registrations offered for this slot, already filtered. */
  allowed: Registered[];
  /** Registrations hidden because they do not fit the slot rule. */
  hidden: number;
  /** People count: fixed for solo/couple, a range for groups. */
  count: { min: number; max: number | null; fixed: boolean } | null;
  /** Set when the matching role has nobody registered yet. */
  missing: string | null;
};

const ROLE_LABEL: Record<string, string> = {
  bride: "Bride", groom: "Groom", fam: "Family", frd: "Friends", nbr: "Neighbours", col: "Colleagues", priest: "Priest", bday: "Birthday person",
};
const OBJECT_WORDS = /\b(object|objects|venue|building|hall|mandap|mandapam|stage|decor|decoration|detail|details|ring|rings|thaali|mangalsutra|garland|flowers?|place|places|cake|jewel(?:le)?ry|kolam|rangoli|invitation|food|sign)\b/;
const PEOPLE_WORDS = /\b(couple|bride|groom|family|friends?|guests?|candid|group|people|portrait|solo|elders|priest|parents|mother|father)\b/;

function words(info: LayerInfo | null | undefined) {
  return [info?.placing, info?.fields?.placing, info?.base_name].filter(Boolean).join(" ").toLowerCase();
}

/** Roles implied by placing words when the rule names no people. */
function rolesFromWords(w: string): string[] {
  const out = new Set<string>();
  if (/\bcouple\b|bride\s*(?:&|and|\+)\s*groom/.test(w)) { out.add("bride"); out.add("groom"); }
  if (/\bbride\b/.test(w)) out.add("bride");
  if (/\bgroom\b/.test(w)) out.add("groom");
  if (/\b(family|elders|parents|mother|father|relatives?)\b/.test(w)) out.add("fam");
  if (/\b(friends?|guests?)\b/.test(w)) out.add("frd");
  if (/\bpriest\b/.test(w)) out.add("priest");
  if (/\b(candid|group|people)\b/.test(w) && !out.size) { out.add("frd"); out.add("fam"); }
  return [...out];
}

function join(labels: string[]) {
  if (labels.length <= 1) return labels.join("");
  return labels.slice(0, -1).join(", ") + " & " + labels[labels.length - 1];
}

export function matchSlotRule(info: LayerInfo | null | undefined, registered: Registered[]): SlotMatch {
  const rule = info?.rule || null;
  const w = words(info);
  let roles = Array.from(new Set((rule?.people || []).map((p) => p.role)));
  const ruleObjects = rule?.objects || [];
  const placeWords = OBJECT_WORDS.test(w) && !PEOPLE_WORDS.test(w);
  const objects = ruleObjects.length > 0 || (roles.length === 0 && (Boolean(rule?.none) || placeWords) && !rolesFromWords(w).length);
  if (!roles.length && !objects) roles = rolesFromWords(w);
  const people = registered.filter((r) => !r.object);
  const places = registered.filter((r) => r.object);

  let allowed: Registered[] = [];
  if (objects) {
    const wanted = ruleObjects.map((o) => o.toLowerCase());
    const hits = places.filter((p) => wanted.some((o) => p.object!.includes(o) || o.includes(p.object!)) || (p.object && w.includes(p.object)));
    allowed = hits.length ? hits : places;
  }
  if (roles.length) allowed = allowed.concat(people.filter((p) => roles.includes(p.role || "fam")));

  const c = rule?.count;
  let count: SlotMatch["count"] = c ? { min: c.min, max: c.max ?? null, fixed: c.max != null && c.min === c.max } : null;
  const set = new Set(roles);
  let kind: SlotMatch["kind"] = "open";
  let title = "";
  if (objects && !roles.length) { kind = "object"; title = "Object / place" + (info?.placing ? " — " + info.placing : ""); count = null; }
  else if (set.size === 2 && set.has("bride") && set.has("groom")) { kind = "couple"; title = "Couple — Bride & Groom"; if (!count) count = { min: 2, max: 2, fixed: true }; }
  else if (set.size === 1 && set.has("bride")) { kind = "bride"; title = "Bride" + (/(solo|portrait|close)/.test(w) ? " (solo)" : ""); if (!count) count = { min: 1, max: 1, fixed: true }; }
  else if (set.size === 1 && set.has("groom")) { kind = "groom"; title = "Groom" + (/(solo|portrait|close)/.test(w) ? " (solo)" : ""); if (!count) count = { min: 1, max: 1, fixed: true }; }
  else if (set.size === 1 && set.has("fam")) { kind = "family"; title = "Family group"; }
  else if (set.size === 1 && set.has("frd")) { kind = "friends"; title = "Friends / guests group"; }
  else if (set.size) { kind = /group|candid/.test(w) ? "group" : "mixed"; title = join(roles.map((r) => ROLE_LABEL[r] || r)); }
  if (count && kind !== "couple" && kind !== "bride" && kind !== "groom") count = { ...count, fixed: count.fixed && count.min <= 2 };

  const missingRoles = roles.filter((r) => !people.some((p) => (p.role || "fam") === r));
  let missing: string | null = null;
  if (kind === "object" && !places.length) missing = "Register the objects/places for this slot first (step 2).";
  else if (missingRoles.length) missing = "Register " + join(missingRoles.map((r) => ROLE_LABEL[r] || r)) + " first (step 2).";

  const ruleText = rule?.text ? "rule " + rule.text : rule?.none ? "rule none (no people)" : "";
  const source = [info?.placing ? "placing \"" + info.placing + "\"" : "", ruleText].filter(Boolean).join(" · ");
  const reason = kind === "open"
    ? "This slot has no placing or rule yet, so every registration is offered."
    : "Matched to slot rule: " + title + (source ? " (" + source + ")" : "");
  return { kind, title: title || "Any", reason, roles, objects, allowed: kind === "open" ? registered : allowed, hidden: kind === "open" ? 0 : registered.length - allowed.length, count, missing };
}
