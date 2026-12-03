/** Who may change a slot brief, and where those changes are kept. */

export type SlotBriefEdit = {
  shot_type: string;
  requirement: "required" | "optional";
  must_include_roles: string[];
  notes: string;
};

/** Admin and the studio owner (the “big user”) may change a brief. Everyone else may only read it. */
export function canEditSlotBrief(role?: string | null) {
  const r = (role || "").toUpperCase();
  return r === "ADMIN" || r === "OWNER";
}

export const SHOT_CHOICES = ["portrait", "candid", "ritual", "detail", "venue", "thaali", "wide", "close_up"] as const;

export function shotLabel(raw?: string | null) {
  if (!raw) return "Photo";
  const known: Record<string, string> = {
    portrait: "Portrait", candid: "Candid", ritual: "Ritual", detail: "Detail",
    details_props: "Detail", venue: "Venue", thaali: "Thaali", close_up: "Close-up", wide: "Wide",
  };
  return known[raw] || raw.replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function catalogKey(templateId: string) {
  return `agi_catalog_briefs_${templateId}`;
}

/** Catalog (Gambits) briefs have no album slot yet, so they stay on this device. */
export function loadCatalogBriefs(templateId: string): Record<string, SlotBriefEdit> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(localStorage.getItem(catalogKey(templateId)) || "{}") as Record<string, SlotBriefEdit>;
  } catch {
    return {};
  }
}

export function saveCatalogBrief(templateId: string, slotId: string, brief: SlotBriefEdit) {
  const all = loadCatalogBriefs(templateId);
  all[slotId] = brief;
  localStorage.setItem(catalogKey(templateId), JSON.stringify(all));
}
