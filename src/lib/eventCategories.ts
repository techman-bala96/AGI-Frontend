/** Events and their categories, shared by the admin upload and the user's first step. */
export type EventOption = { slug: string; title: string; categories: string[] };

export const EVENT_OPTIONS: EventOption[] = [
  { slug: "wedding", title: "Wedding", categories: ["muhurtham", "rituals", "couple", "family", "friends", "haldi", "mehendi", "outdoor", "candid"] },
  { slug: "engagement", title: "Engagement", categories: ["ring_ceremony", "couple", "family", "friends", "decor", "candid"] },
  { slug: "reception", title: "Reception", categories: ["stage", "couple", "family", "friends", "decor", "candid"] },
  { slug: "birthday", title: "Birthday", categories: ["cake", "family", "friends", "decor", "candid"] },
  { slug: "baby_shower", title: "Baby shower", categories: ["rituals", "family", "friends", "decor", "candid"] },
  { slug: "valaikappu", title: "Valaikappu", categories: ["rituals", "family", "friends", "decor"] },
  { slug: "anniversary", title: "Anniversary", categories: ["couple", "family", "friends", "candid"] },
  { slug: "housewarming", title: "Housewarming", categories: ["rituals", "family", "venue", "candid"] },
  { slug: "upanayanam", title: "Upanayanam", categories: ["rituals", "family", "venue"] },
  { slug: "annaprasanam", title: "Annaprasanam", categories: ["rituals", "family", "candid"] },
  { slug: "maternity", title: "Maternity", categories: ["couple", "outdoor", "portrait"] },
  { slug: "retirement", title: "Retirement", categories: ["stage", "family", "colleagues"] },
  { slug: "corporate", title: "Corporate", categories: ["stage", "team", "venue", "candid"] },
];

export function eventOption(slug: string | null | undefined): EventOption | undefined {
  return EVENT_OPTIONS.find((e) => e.slug === slug);
}

export function categoryLabel(slug: string): string {
  const text = slug.replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export const RELATION_LABELS = ["Bride", "Groom", "Birthday person", "Mother", "Father", "Sibling", "Grandparent", "Relative", "Friend", "Priest", "Guest"];
export const PLACE_CATEGORIES = ["Stage", "Mandapam", "Decor", "Venue", "Object"];

/** People are stored with their relation as role key; objects and places with a "place:" role key. */
export function isPlace(row: { role_key?: string | null }) {
  return (row.role_key || "").startsWith("place:");
}

/** A registered relation label as a slot rule term (role + optional relation). */
export function relationToRule(roleKey?: string | null): { role: string; relation?: string } {
  const key = (roleKey || "").toLowerCase().trim();
  if (key === "bride" || key === "groom") return { role: key };
  if (key === "birthday person" || key === "bday") return { role: "bday" };
  if (key === "friend") return { role: "frd" };
  if (key === "priest") return { role: "priest" };
  if (key === "guest") return { role: "frd", relation: "guest" };
  if (key === "relative") return { role: "fam" };
  return { role: "fam", relation: key || undefined };
}
