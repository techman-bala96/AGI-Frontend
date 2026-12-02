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

/** Humanize PSD / layout slot ids for UI. */
export function humanizeSlotLabel(slotIdInLayout: string): string {
  const raw = (slotIdInLayout || "").replace(/[_-]+/g, " ").trim();
  if (!raw) return "Slot";
  const titled = raw.replace(/\b\w/g, (c) => c.toUpperCase());
  if (/family|group/i.test(raw)) return titled.includes("Family") ? titled : `Family Group · ${titled}`;
  return titled;
}

export function isGroupSlot(slotIdInLayout: string): boolean {
  return /family|group|ensemble|together/i.test(slotIdInLayout || "");
}
