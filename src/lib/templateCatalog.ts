/** Locked print categories. Slugs match the admin template-set API. */
export const TEMPLATE_EVENTS: Array<{ slug: string; title: string }> = [
  { slug: "wedding", title: "Wedding" },
  { slug: "reception", title: "Reception" },
  { slug: "engagement", title: "Engagement" },
  { slug: "baby_shower", title: "Baby shower" },
  { slug: "valaikappu", title: "Valaikappu" },
  { slug: "birthday", title: "Birthday" },
  { slug: "corporate", title: "Corporate" },
  { slug: "maternity", title: "Maternity" },
  { slug: "retirement", title: "Retirement" },
  { slug: "upanayanam", title: "Upanayanam" },
  { slug: "housewarming", title: "Housewarming" },
  { slug: "anniversary", title: "Anniversary" },
  { slug: "annaprasanam", title: "Annaprasanam" },
];

export const TEMPLATE_LOOKS: Array<{ id: string; title: string }> = [
  { id: "traditional", title: "Traditional" },
  { id: "candid", title: "Candid" },
  { id: "traditional_candid", title: "Traditional + Candid" },
];

export const TEMPLATE_ORIENTATIONS: Array<{ id: string; title: string }> = [
  { id: "landscape", title: "Landscape" },
  { id: "portrait", title: "Portrait" },
];

export const TEMPLATE_SIZES = ["15x28", "12x36", "12x30", "12x24"];

export const TEMPLATE_STATUSES = ["draft", "published", "archived"] as const;

export function eventTitle(slug: string) {
  return TEMPLATE_EVENTS.find((e) => e.slug === slug)?.title || slug.replace(/_/g, " ");
}

export function lookTitle(id: string) {
  return TEMPLATE_LOOKS.find((l) => l.id === id)?.title || id.replace(/_/g, " ");
}

export function sizeLabel(size: string) {
  return size.replace(/x/gi, "×");
}

/** Album style_family uses "both". The template-set API uses traditional_candid. */
export function lookForApi(styleFamily: string | null | undefined) {
  const compact = (styleFamily || "").toLowerCase().replace(/[\s_+&-]/g, "");
  if (!compact || compact === "both" || compact === "traditionalcandid" || compact === "traditionalandcandid") {
    return "traditional_candid";
  }
  if (compact === "candid") return "candid";
  if (compact === "traditional") return "traditional";
  return "traditional_candid";
}
