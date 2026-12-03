/** Per-slot face requirements before album upload (required vs optional from registry). */

export type FaceRequirementLevel = "off" | "optional" | "required";

export type SlotFaceRequirements = {
  /** identityId → required | optional */
  faces: Record<string, "required" | "optional">;
};

export type AlbumSlotRequirementsState = {
  albumId: number;
  /** slot id (string key) → face requirements for that slot only */
  slots: Record<string, SlotFaceRequirements>;
  updatedAt: string;
};

const storageKey = (albumId: number) => `agi-slot-requirements-v1:${albumId}`;

export function loadSlotRequirements(albumId: number): AlbumSlotRequirementsState {
  if (typeof window === "undefined") {
    return { albumId, slots: {}, updatedAt: new Date().toISOString() };
  }
  try {
    const raw = localStorage.getItem(storageKey(albumId));
    if (!raw) return { albumId, slots: {}, updatedAt: new Date().toISOString() };
    const parsed = JSON.parse(raw) as AlbumSlotRequirementsState;
    if (parsed?.albumId === albumId && parsed.slots) return parsed;
  } catch {
    /* ignore */
  }
  return { albumId, slots: {}, updatedAt: new Date().toISOString() };
}

export function saveSlotRequirements(state: AlbumSlotRequirementsState): void {
  if (typeof window === "undefined") return;
  const next = { ...state, updatedAt: new Date().toISOString() };
  localStorage.setItem(storageKey(next.albumId), JSON.stringify(next));
}

export function getSlotFaceLevel(
  state: AlbumSlotRequirementsState,
  slotId: number | string,
  identityId: number
): FaceRequirementLevel {
  const entry = state.slots[String(slotId)]?.faces[String(identityId)];
  if (entry === "required" || entry === "optional") return entry;
  return "off";
}

export function setSlotFaceLevel(
  state: AlbumSlotRequirementsState,
  slotId: number | string,
  identityId: number,
  level: FaceRequirementLevel
): AlbumSlotRequirementsState {
  const key = String(slotId);
  const idKey = String(identityId);
  const prevSlot = state.slots[key] || { faces: {} };
  const faces = { ...prevSlot.faces };
  if (level === "off") delete faces[idKey];
  else faces[idKey] = level;
  return {
    ...state,
    slots: {
      ...state.slots,
      [key]: { faces },
    },
  };
}

export function requiredIdsForSlot(
  state: AlbumSlotRequirementsState,
  slotId: number | string
): number[] {
  const faces = state.slots[String(slotId)]?.faces || {};
  return Object.entries(faces)
    .filter(([, v]) => v === "required")
    .map(([id]) => Number(id));
}

export function optionalIdsForSlot(
  state: AlbumSlotRequirementsState,
  slotId: number | string
): number[] {
  const faces = state.slots[String(slotId)]?.faces || {};
  return Object.entries(faces)
    .filter(([, v]) => v === "optional")
    .map(([id]) => Number(id));
}

export type SlotMatchStatus = {
  slotId: number;
  slotLabel: string;
  requiredOk: number[];
  requiredMissing: number[];
  optionalOk: number[];
  optionalMissing: number[];
  /** Slot match fails when any required face is missing from the dump */
  failed: boolean;
  warnOptional: boolean;
};

export function evaluateSlotMatches(
  state: AlbumSlotRequirementsState,
  slots: Array<{ id: number; label: string }>,
  presentIdentityIds: Set<number>
): SlotMatchStatus[] {
  return slots.map((slot) => {
    const required = requiredIdsForSlot(state, slot.id);
    const optional = optionalIdsForSlot(state, slot.id);
    const requiredOk = required.filter((id) => presentIdentityIds.has(id));
    const requiredMissing = required.filter((id) => !presentIdentityIds.has(id));
    const optionalOk = optional.filter((id) => presentIdentityIds.has(id));
    const optionalMissing = optional.filter((id) => !presentIdentityIds.has(id));
    return {
      slotId: slot.id,
      slotLabel: slot.label,
      requiredOk,
      requiredMissing,
      optionalOk,
      optionalMissing,
      failed: requiredMissing.length > 0,
      warnOptional: optionalMissing.length > 0,
    };
  });
}

/** Humanize PSD / layout slot ids for UI. Never show raw slugs like slot-s00-cover-cover-couple-hero. */
export function humanizeSlotLabel(slotIdInLayout: string): string {
  let raw = (slotIdInLayout || "").trim();
  raw = raw.replace(/^slot[-_\s]*/i, "");
  raw = raw.replace(/\bs\d{2}\b/gi, " ");
  const words = raw
    .split(/[^a-z0-9]+/i)
    .map((w) => w.trim())
    .filter(Boolean)
    .filter((w, i, all) => all.findIndex((o) => o.toLowerCase() === w.toLowerCase()) === i);
  if (!words.length) return "Photo hole";
  return words.map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(" ");
}

export function slotDisplayLabel(id: string | undefined, instruction?: string | null): string {
  const text = (instruction || "").trim();
  if (text && !/^slot[-_]/i.test(text)) return text;
  return humanizeSlotLabel(id || "");
}

export function isGroupSlot(slotIdInLayout: string): boolean {
  return /family|group|ensemble|together/i.test(slotIdInLayout || "");
}
