/** Client-side identity metadata (roles, crops, relationships) until BE schema lands. */

export type FaceCrop = {
  id: string;
  /** data URL or blob URL for the crop thumbnail */
  src: string;
  /** Original sample key or local file name */
  sourceKey?: string;
  isPrimary?: boolean;
};

export type IdentityMeta = {
  identityId: number;
  displayName: string;
  roleId: string;
  roleLabel: string;
  group?: string;
  side?: string;
  relatedToId?: number | null;
  relatedToLabel?: string;
  customRole?: boolean;
  crops: FaceCrop[];
  sampleKeys: string[];
};

type AlbumIdentityStore = {
  eventSlug?: string;
  activePackIds: string[];
  customRoles: Array<{ id: string; label: string; group: string }>;
  byId: Record<number, IdentityMeta>;
};

const PREFIX = "agi_identity_meta_v1_";

function key(albumId: number | string) {
  return `${PREFIX}${albumId}`;
}

export function loadIdentityStore(albumId: number | string): AlbumIdentityStore {
  if (typeof window === "undefined") {
    return { activePackIds: [], customRoles: [], byId: {} };
  }
  try {
    const raw = localStorage.getItem(key(albumId));
    if (!raw) return { activePackIds: [], customRoles: [], byId: {} };
    return JSON.parse(raw) as AlbumIdentityStore;
  } catch {
    return { activePackIds: [], customRoles: [], byId: {} };
  }
}

export function saveIdentityStore(albumId: number | string, store: AlbumIdentityStore) {
  if (typeof window === "undefined") return;
  localStorage.setItem(key(albumId), JSON.stringify(store));
}

export function upsertIdentityMeta(
  albumId: number | string,
  meta: IdentityMeta,
  extras?: Partial<Pick<AlbumIdentityStore, "eventSlug" | "activePackIds" | "customRoles">>
) {
  const store = loadIdentityStore(albumId);
  store.byId[meta.identityId] = meta;
  if (extras?.eventSlug) store.eventSlug = extras.eventSlug;
  if (extras?.activePackIds) store.activePackIds = extras.activePackIds;
  if (extras?.customRoles) store.customRoles = extras.customRoles;
  saveIdentityStore(albumId, store);
  return store;
}

export function setAlbumPacks(
  albumId: number | string,
  activePackIds: string[],
  eventSlug?: string
) {
  const store = loadIdentityStore(albumId);
  store.activePackIds = activePackIds;
  if (eventSlug) store.eventSlug = eventSlug;
  saveIdentityStore(albumId, store);
  return store;
}

export function addCustomRole(
  albumId: number | string,
  role: { id: string; label: string; group: string }
) {
  const store = loadIdentityStore(albumId);
  if (!store.customRoles.some((r) => r.id === role.id)) {
    store.customRoles.push(role);
    saveIdentityStore(albumId, store);
  }
  return store;
}

/** Create a centered square crop data-URL from an image file (approx face crop). */
export async function createCenterCropDataUrl(
  file: File,
  size = 256
): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const sx = (bitmap.width - side) / 2;
  const sy = Math.max(0, (bitmap.height - side) / 2 - side * 0.08);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unsupported");
  ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, size, size);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.85);
}

export async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
