/** Plain-language facts about one album window, read from the slot brief the catalog sends. */

export type SlotBrief = {
  scene_type?: string;
  chapter?: string;
  must_include_roles?: string[];
  optional_roles?: string[];
  min_faces?: number;
  max_faces?: number;
  requirement?: string;
  shot_type?: string;
  edit_notes?: string;
  text?: string;
};

const ROLE_NAMES: Record<string, string> = {
  bride: "Bride",
  groom: "Groom",
  bride_mother: "Bride's mother",
  bride_father: "Bride's father",
  groom_mother: "Groom's mother",
  groom_father: "Groom's father",
  birthday_person: "Birthday person",
  couple: "Couple",
  photographer: "Photographer",
  second_shooter: "Second shooter",
};

export function roleName(role: string): string {
  return ROLE_NAMES[role] || role.replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

const WORDS: Record<string, string> = {
  muhurtham: "Muhurtham",
  saptapadi: "Saptapadi",
  thaali: "Thaali",
  kanyadaan: "Kanyadaan",
  close: "close-up",
  gr: "Portrait",
};

/** "slot-muhurtham-saptapadi-a" -> "Saptapadi"; never shows the raw layer id. */
export function slotTitle(layerName: string, brief?: SlotBrief | null): string {
  const parts = layerName.replace(/^slot-/, "").split("-").filter((p) => p && !/^[a-z]$/.test(p) && !/^\d+$/.test(p));
  const unique = parts.filter((p, i) => parts.indexOf(p) === i);
  void brief;
  const main = parts.length > 1 && parts[0] !== parts[1] ? unique.slice(1) : unique;
  const text = main.map((p) => WORDS[p] || p).join(" ").trim();
  return text ? text[0].toUpperCase() + text.slice(1) : "Photo window";
}

export function slotChapter(brief?: SlotBrief | null, layerName = ""): string {
  const raw = brief?.chapter || layerName.replace(/^slot-/, "").split("-")[0] || "";
  return raw.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function briefOf(instructions?: Record<string, unknown> | null): SlotBrief {
  if (!instructions) return {};
  const inner = (instructions.brief || {}) as SlotBrief;
  return { ...inner, ...(instructions as SlotBrief) };
}

export type SlotState = "placed" | "review" | "empty";

/** Placed when a photo sits in the window; review when the fill flagged it; empty otherwise. */
export function slotState(slot: { preview_url?: string | null; image_id?: number | null; status?: string }): SlotState {
  if (slot.preview_url || slot.image_id) return slot.status === "FLAGGED" ? "review" : "placed";
  return slot.status === "FLAGGED" ? "review" : "empty";
}

export function whyNotPlaced(brief: SlotBrief): string {
  const people = (brief.must_include_roles || []).map(roleName);
  const count = brief.min_faces && brief.max_faces ? `${brief.min_faces} to ${brief.max_faces} people` : "";
  if (people.length) {
    return `No uploaded photo showed ${people.join(" and ")}${count ? ` with ${count}` : ""} for this moment. Pick one from the tray, or leave it for the photographer.`;
  }
  return "No uploaded photo matched this moment. Pick one from the tray.";
}

/**
 * Head room above the crown, as a share of the face height, for a photo shown in a window.
 *
 * Needs face boxes from the analysis step: image.technical_metadata.face_boxes as [x, y, w, h]
 * in pixels plus image.width and image.height. Returns null when they are missing so the UI
 * can say "not measured" rather than guess.
 */
export function crownClearance(
  image: { width?: number | null; height?: number | null; technical_metadata?: { face_boxes?: number[][] } | null } | undefined,
  slotAspect: number,
  photo: { y: number; scale: number }
): number | null {
  const boxes = image?.technical_metadata?.face_boxes;
  const iw = Number(image?.width || 0);
  const ih = Number(image?.height || 0);
  if (!boxes?.length || !iw || !ih || !slotAspect) return null;
  const imageAspect = iw / ih;
  // object-fit: cover, centred. v = share of the image height that fits in the window.
  const v = imageAspect > slotAspect ? 1 : imageAspect / slotAspect;
  const top = (1 - v) / 2;
  const s = Math.max(0.01, (photo.scale || 100) / 100);
  const ty = (photo.y || 0) / 100;
  const elementTop = (-0.5 - ty) / s + 0.5;
  const visibleTop = top + elementTop * v;
  let worst = Infinity;
  for (const [, y, , h] of boxes) {
    const faceTop = y / ih;
    const faceH = h / ih;
    if (faceH <= 0) continue;
    // A detector box starts near the brow; the crown sits about a third of the box higher.
    const crown = faceTop - faceH * 0.33;
    worst = Math.min(worst, (crown - visibleTop) / faceH);
  }
  return Number.isFinite(worst) ? worst : null;
}

export const CROWN_MIN = 0.08;
