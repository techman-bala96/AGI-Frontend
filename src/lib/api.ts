import { deviceFingerprint, deviceInfo } from "./device";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8001/api/v1";

/** Turn an API path such as /api/v1/images/local/2 into a URL the browser can load. */
export function mediaUrl(url?: string | null): string {
  if (!url) return "";
  if (url.startsWith("http") || url.startsWith("blob:") || url.startsWith("data:")) return url;
  const origin = API_BASE.replace(/\/api\/v1\/?$/, "");
  return `${origin}${url.startsWith("/") ? url : `/${url}`}`;
}

/** An upload URL the API hands back, as a same-origin path when it points at this API (the page only talks to its own origin). */
export function sameOrigin(url: string): string {
  try {
    const u = new URL(url, typeof window === "undefined" ? "http://localhost" : window.location.href);
    if (u.pathname.startsWith("/api/v1/")) return u.pathname + u.search;
  } catch {}
  return url;
}

function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("album_builder_token");
}

export function authHeaders(): Record<string, string> {
  const t = getToken();
  const fp = typeof window === "undefined" ? "" : deviceFingerprint();
  return { ...(t ? { Authorization: `Bearer ${t}` } : {}), ...(fp ? { "X-Client-Fp": fp } : {}) };
}

// ----- Auth (Page 1) -----
export async function login(email: string, password: string): Promise<{ access_token: string }> {
  const r = await fetch(`${API_BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, fingerprint: deviceFingerprint(), ...deviceInfo() }),
    credentials: "same-origin",
  });
  if (!r.ok) {
    const text = await r.text();
    let detail = text;
    try {
      const j = JSON.parse(text);
      if (j && typeof j.detail === "string") detail = j.detail;
    } catch {
      /* plain text */
    }
    throw new Error(detail || "Login failed");
  }
  return r.json();
}

export async function register(data: {
  email: string;
  password: string;
  full_name?: string;
  role?: string;
}): Promise<{ id: number; email: string }> {
  const r = await fetch(`${API_BASE}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!r.ok) {
    const text = await r.text();
    try {
      const j = JSON.parse(text);
      throw new Error(j.detail || text);
    } catch {
      throw new Error(text || "Registration failed");
    }
  }
  return r.json();
}

export async function logout(): Promise<void> {
  try {
    await fetch(`${API_BASE}/auth/logout`, { method: "POST", headers: authHeaders(), credentials: "same-origin" });
  } finally {
    if (typeof window !== "undefined") localStorage.removeItem("album_builder_token");
  }
}

export async function getAccess(): Promise<{ email: string; activity_admin: boolean; restricted_host: boolean }> {
  const r = await fetch(`${API_BASE}/auth/access`, { headers: authHeaders() });
  if (!r.ok) throw new Error("Not authenticated");
  return r.json();
}

export type ClientEventInput = { event: string; path?: string; duration_ms?: number; referrer?: string | null; detail?: Record<string, unknown> };

export function sendClientEvents(events: ClientEventInput[]): void {
  if (!events.length || !getToken()) return;
  void fetch(`${API_BASE}/activity/events`, {
    method: "POST",
    keepalive: true,
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ events, ...deviceInfo() }),
  }).catch(() => undefined);
}

export type ActivityRow = Record<string, unknown>;

export type ActivityFilters = { email?: string; category?: string; event?: string; session_id?: string; date_from?: string; date_to?: string; anonymous?: boolean; limit?: number; offset?: number };

function activityQuery(f: ActivityFilters): string {
  const q = new URLSearchParams();
  Object.entries(f).forEach(([k, v]) => {
    if (v !== undefined && v !== "" && v !== false) q.set(k, String(v));
  });
  const s = q.toString();
  return s ? `?${s}` : "";
}

async function activityGet<T>(path: string): Promise<T> {
  const r = await fetch(`${API_BASE}/admin/activity/${path}`, { headers: authHeaders() });
  if (!r.ok) throw new Error((await r.text()) || "Request failed");
  return r.json();
}

export const activityApi = {
  events: (f: ActivityFilters) => activityGet<{ total: number; items: Array<ActivityRow> }>(`events${activityQuery(f)}`),
  sessions: (f: ActivityFilters) => activityGet<{ items: Array<ActivityRow> }>(`sessions${activityQuery(f)}`),
  alerts: () => activityGet<{ items: Array<ActivityRow>; delivery: string }>("alerts"),
  summary: () => activityGet<{ last_24h: Record<string, number>; emails: string[] }>("summary"),
  async downloadCsv(f: ActivityFilters): Promise<void> {
    const r = await fetch(`${API_BASE}/admin/activity/export.csv${activityQuery(f)}`, { headers: authHeaders() });
    if (!r.ok) throw new Error("Export failed");
    const blob = await r.blob();
    const cd = r.headers.get("Content-Disposition") || "";
    const name = /filename="([^"]+)"/.exec(cd)?.[1] || "activity.csv";
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  },
};

type Me = { id: number; email: string; full_name?: string; role?: string };
let meCache: { token: string; at: number; p: Promise<Me> } | null = null;

/** The signed-in user. Shells, menus and pages share one request per page load (cached for 30 s per token). */
export function me(): Promise<Me> {
  const token = getToken() || "";
  if (meCache && meCache.token === token && Date.now() - meCache.at < 30000) return meCache.p;
  const p = (async () => {
    const r = await fetch(`${API_BASE}/auth/me`, { headers: authHeaders() });
    if (!r.ok) throw new Error("Not authenticated");
    return r.json() as Promise<Me>;
  })();
  meCache = { token, at: Date.now(), p };
  p.catch(() => { if (meCache?.p === p) meCache = null; });
  return p;
}

// ----- Event types (Page 2) -----
export async function getEventTypes(): Promise<Array<{ id: number; name: string; slug: string }>> {
  const r = await fetch(`${API_BASE}/event-types/`, { headers: authHeaders() });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

// ----- Albums (Page 2–8) -----
export async function createAlbum(data: {
  title?: string;
  event_type_id: number;
  orientation: string;
  bit_depth: number;
  sheet_count: number;
  album_size?: string;
}): Promise<{ id: number; status: string }> {
  const r = await fetch(`${API_BASE}/albums/`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ title: data.title || "Untitled Album", ...data }),
  });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

export async function getAlbum(albumId: number) {
  const r = await fetch(`${API_BASE}/albums/${albumId}`, { headers: authHeaders() });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

export async function updateAlbum(
  albumId: number,
  data: {
    title?: string;
    sheet_count?: number;
    album_size?: string;
    orientation?: string;
    bit_depth?: number;
    event_type_id?: number;
    style_family?: "traditional" | "candid" | "both" | string;
  }
) {
  const r = await fetch(`${API_BASE}/albums/${albumId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(data),
  });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

// ----- Templates (Page 3) -----
/** Catalog filters for Gambit template selection (Traditional/Candid funnel). */
export type StyleFamilyFilter = "traditional" | "candid" | "both";

export type RolePackApi = {
  id?: number;
  slug: string;
  name: string;
  roles: Array<{
    id?: number;
    key: string;
    label: string;
    group_key?: string | null;
    side?: string | null;
    is_exclude_default?: boolean;
  }>;
};

export type AvailableTemplateFilters = {
  /** traditional | candid | both (Traditional + Candid combined) */
  style_family?: StyleFamilyFilter;
  sheet_size?: string;
  resolution_dpi?: number;
  bit_depth?: number;
  color_mode?: string;
  /** Album/Gambit page orientation — sent when backend supports it. */
  orientation?: "LANDSCAPE" | "PORTRAIT";
};

export type CatalogSlot = {
  slot_id: string;
  x_pct: number;
  y_pct: number;
  width_pct: number;
  height_pct: number;
  z_index?: number;
  instruction_text?: string | null;
  sheet_index?: number | null;
  sheet_kind?: string | null;
  must_include_roles?: string[];
  must_exclude_roles?: string[];
  min_faces?: number | null;
  max_faces?: number | null;
  scene_type?: string | null;
  chapter?: string | null;
  pose_type?: string | null;
  required_objects?: string[];
  requirement?: string | null;
  shot_type?: string | null;
  label?: string | null;
};

export type LayoutText = {
  kind: string;
  x_pct: number;
  y_pct: number;
  w_pct: number;
  h_pct: number;
  text?: string;
  sub?: string;
  align?: string;
};

export type AvailableTemplate = {
  id: string;
  preview_image_url?: string;
  preview_frames?: string[];
  preview_sprite_url?: string;
  preview_frame_count?: number;
  min_sheets: number;
  max_sheets: number;
  orientation: string;
  version: string;
  style_tags?: string[];
  style_family?: string;
  sheet_size?: string;
  resolution_dpi?: number;
  bit_depth?: number;
  color_mode?: string;
  style_type?: string | null;
  event_type?: string | null;
  sheet_count?: number | null;
  canvas_width?: number | null;
  canvas_height?: number | null;
  slots?: CatalogSlot[];
  texts?: LayoutText[];
};

/**
 * Fetch Gambit templates for an album.
 * Sends catalog filter query params when provided. Older backends that ignore
 * unknown query params still return a list — callers may client-filter.
 */
export async function getAvailableTemplates(
  albumId: number,
  filters?: AvailableTemplateFilters
): Promise<AvailableTemplate[]> {
  const params = new URLSearchParams();
  if (filters?.style_family) {
    params.set("style_family", filters.style_family);
  }
  // Query order: orientation first, then page size (sizes depend on orientation)
  if (filters?.orientation) params.set("orientation", filters.orientation);
  if (filters?.sheet_size) params.set("sheet_size", filters.sheet_size);
  if (filters?.resolution_dpi != null) params.set("resolution_dpi", String(filters.resolution_dpi));
  if (filters?.bit_depth != null) params.set("bit_depth", String(filters.bit_depth));
  if (filters?.color_mode) params.set("color_mode", filters.color_mode);
  const qs = params.toString();
  const url = `${API_BASE}/albums/${albumId}/available-templates${qs ? `?${qs}` : ""}`;
  const r = await fetch(url, { headers: authHeaders() });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

export async function selectTemplate(albumId: number, templateId: string): Promise<{ message: string }> {
  const r = await fetch(`${API_BASE}/albums/${albumId}/select-template`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ template_id: String(templateId) }),
  });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

// ----- Background (Page 4) -----
export async function setBackgroundConfig(
  albumId: number,
  data: { global_default_rgb?: string; global_default_hex?: string; per_sheet_overrides?: Record<number, { rgb?: string; hex?: string }> }
): Promise<{ message: string }> {
  const r = await fetch(`${API_BASE}/albums/${albumId}/background-config`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(data),
  });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

// ----- Identities (Page 5) -----
export async function createIdentity(albumId: number, label: string, roleKey?: string): Promise<{
  id: number;
  album_id: number;
  label: string;
  has_centroid: boolean;
  sample_image_ids?: unknown[];
}> {
  const r = await fetch(`${API_BASE}/albums/${albumId}/identities`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ label, role_key: roleKey }),
  });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

export async function listIdentities(albumId: number): Promise<
  Array<{ id: number; album_id: number; label: string; role_key?: string | null; has_centroid: boolean; sample_image_ids?: unknown[]; has_photo?: boolean; photo_preview?: string | null }>
> {
  const r = await fetch(`${API_BASE}/albums/${albumId}/identities`, { headers: authHeaders() });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

export async function getIdentitySampleUploadUrl(
  albumId: number,
  identityId: number,
  filename: string
): Promise<{ upload_url: string; key: string }> {
  const r = await fetch(
    `${API_BASE}/albums/${albumId}/identities/${identityId}/sample-upload-url`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({ filename }),
    }
  );
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

export async function finalizeIdentityFromSamples(
  albumId: number,
  identityId: number,
  sampleKeys: string[]
): Promise<{ message: string }> {
  const r = await fetch(
    `${API_BASE}/albums/${albumId}/identities/${identityId}/finalize-from-samples`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({ sample_keys: sampleKeys }),
    }
  );
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

export async function deleteIdentity(albumId: number, identityId: number): Promise<{ message: string }> {
  const r = await fetch(`${API_BASE}/albums/${albumId}/identities/${identityId}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  if (!r.ok) await readError(r);
  return r.json();
}

export type IdentityPhotoResult = {
  id: number;
  album_id: number;
  label: string;
  role_key?: string | null;
  has_photo: boolean;
  photo_preview?: string | null;
};

/** Save (or replace) the reference photo of a registered object or place. */
export async function uploadIdentityPhoto(albumId: number, identityId: number, file: File): Promise<IdentityPhotoResult> {
  const body = new FormData();
  body.append("file", file, file.name || "photo.jpg");
  const r = await fetch(API_BASE + "/albums/" + albumId + "/identities/" + identityId + "/photo", {
    method: "POST",
    headers: authHeaders(),
    body,
  });
  if (!r.ok) await readError(r);
  return r.json();
}

/** Remove the reference photo of a registered object or place, keeping the registration. */
export async function deleteIdentityPhoto(albumId: number, identityId: number): Promise<IdentityPhotoResult> {
  const r = await fetch(API_BASE + "/albums/" + albumId + "/identities/" + identityId + "/photo", {
    method: "DELETE",
    headers: authHeaders(),
  });
  if (!r.ok) await readError(r);
  return r.json();
}

// ----- Slot rules (Page 6) -----
export async function createSlotRule(data: {
  slot_id: number;
  logic_json?: Record<string, unknown>;
  must_include?: number[];
  must_not_include?: number[];
  min_faces?: number;
  max_faces?: number;
  min_quality_score?: number;
  pose_type?: string;
  required_objects?: string[];
}): Promise<{ id: number }> {
  const r = await fetch(`${API_BASE}/slot-rules/`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(data),
  });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

export async function getSlotRule(slotId: number) {
  const r = await fetch(`${API_BASE}/slot-rules/slot/${slotId}`, { headers: authHeaders() });
  if (!r.ok && r.status !== 404) throw new Error(await r.text());
  if (r.status === 404) return null;
  return r.json();
}

export async function updateSlotRule(
  ruleId: number,
  data: Partial<{
    logic_json: Record<string, unknown>;
    must_include: number[];
    must_not_include: number[];
    min_faces: number;
    max_faces: number;
    min_quality_score: number;
    pose_type: string;
    required_objects: string[];
  }>
) {
  const r = await fetch(`${API_BASE}/slot-rules/${ruleId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(data),
  });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

// ----- Images (Page 7) -----
export async function getPresignedUploadUrl(
  albumId: number,
  filename: string,
  contentType = "image/jpeg"
): Promise<{ upload_url: string; s3_key: string; expires_in: number }> {
  const r = await fetch(
    `${API_BASE}/images/${albumId}/presigned-upload?filename=${encodeURIComponent(filename)}&content_type=${encodeURIComponent(contentType)}`,
    { method: "POST", headers: authHeaders() }
  );
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

export async function registerUploadedImage(
  albumId: number,
  data: { filename: string; s3_key: string; width?: number; height?: number; exif?: Record<string, unknown> }
): Promise<{ id: number; status: string }> {
  const r = await fetch(`${API_BASE}/images/${albumId}/images`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(data),
  });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

export async function listAlbumImages(albumId: number): Promise<
  Array<{
    id: number;
    status: string;
    preview_url?: string;
    filename?: string;
    quality_score?: number;
    cull_status?: string | null;
    technical_metadata?: { reasons?: string[]; duplicate_of?: number | null; face_count?: number; low_res?: boolean } | null;
  }>
> {
  const r = await fetch(`${API_BASE}/images/${albumId}/images`, { headers: authHeaders() });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

// ----- Auto-fill & Render (Page 7–8) -----
export async function triggerAutoFill(albumId: number): Promise<{ message: string }> {
  const r = await fetch(`${API_BASE}/albums/${albumId}/auto-fill`, {
    method: "POST",
    headers: authHeaders(),
  });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

export async function triggerRender(albumId: number): Promise<{ job_id: number; message: string }> {
  const r = await fetch(`${API_BASE}/albums/${albumId}/render`, {
    method: "POST",
    headers: authHeaders(),
  });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

// ----- Slot assignments (sheets with slots) -----
export type AlbumSlot = {
  id: number;
  slot_id_in_layout: string;
  preview_url?: string;
  status: string;
  image_id?: number;
  x_pct?: number;
  y_pct?: number;
  width_pct?: number;
  height_pct?: number;
  instructions?: Record<string, unknown> | null;
  crop_data?: Record<string, unknown> | null;
  rotation?: number;
};

export type AlbumSheet = {
  id: number;
  order: number;
  layout_json?: Record<string, unknown> | null;
  slots: AlbumSlot[];
};

export async function listAlbumSheets(albumId: number): Promise<AlbumSheet[]> {
  const r = await fetch(`${API_BASE}/slot-assignments/album/${albumId}/sheets`, {
    headers: authHeaders(),
  });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

export async function updateSlotAssignment(
  slotId: number,
  data: {
    image_id?: number;
    edit_params?: Record<string, unknown>;
    crop_data?: unknown;
    rotation?: number;
    filter_data?: unknown;
    swap?: boolean;
  }
) {
  const r = await fetch(`${API_BASE}/slot-assignments/slots/${slotId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(data),
  });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

// ----- Dashboard (Page 8) -----
export async function dashboardInProgress(): Promise<
  Array<{ id: number; title: string; status: string; sheet_count: number; progress_message?: string }>
> {
  const r = await fetch(`${API_BASE}/albums/dashboard/in-progress`, { headers: authHeaders() });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

export async function dashboardCompleted(): Promise<
  Array<{
    id: number;
    title: string;
    status: string;
    sheet_count: number;
    output_pdf_url?: string;
    render_job_id?: number;
  }>
> {
  const r = await fetch(`${API_BASE}/albums/dashboard/completed`, { headers: authHeaders() });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

export async function dashboardFailed(): Promise<
  Array<{ id: number; title: string; status: string; sheet_count: number }>
> {
  const r = await fetch(`${API_BASE}/albums/dashboard/failed`, { headers: authHeaders() });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function readError(r: Response): Promise<never> {
  const text = await r.text();
  let message = text || r.statusText;
  try {
    const j = JSON.parse(text);
    const problems = j.detail && typeof j.detail === "object" && Array.isArray(j.detail.problems) ? j.detail.problems : null;
    if (problems) message = problems.map((item: unknown) => String(item)).join(" ");
    else if (typeof j.detail === "string") message = j.detail;
    else if (Array.isArray(j.detail)) message = j.detail.map((d: { msg?: string }) => d.msg || "").join("; ");
  } catch {
    /* response was not JSON */
  }
  throw new ApiError(message, r.status);
}

export async function getRolePack(eventSlug: string): Promise<{
  slug: string;
  name: string;
  roles: Array<{ key: string; label: string; group_key?: string | null }>;
} | null> {
  const r = await fetch(`${API_BASE}/role-packs/by-event/${encodeURIComponent(eventSlug)}`, {
    headers: authHeaders(),
  });
  if (r.status === 404) return null;
  if (!r.ok) await readError(r);
  return r.json();
}

export type MultipartInit = {
  upload_id: string;
  key: string;
  part_size: number;
  part_count: number;
  parts: Array<{ part_number: number; upload_url: string }>;
};

export async function initMultipart(albumId: number, body: {
  filename: string;
  content_type: string;
  size_bytes: number;
  kind: "photo" | "footage" | "song";
}): Promise<MultipartInit> {
  const r = await fetch(`${API_BASE}/albums/${albumId}/uploads/multipart`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(body),
  });
  if (!r.ok) await readError(r);
  return r.json();
}

export async function completeMultipart(
  albumId: number,
  uploadId: string,
  parts: Array<{ part_number: number; etag: string }>
): Promise<{ key: string; size_bytes: number; kind: string }> {
  const r = await fetch(`${API_BASE}/albums/${albumId}/uploads/multipart/${uploadId}/complete`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ parts }),
  });
  if (!r.ok) await readError(r);
  return r.json();
}

export async function detectFaces(albumId: number, file: File): Promise<{
  faces: Array<{ id?: number; index?: number; x: number; y: number; width: number; height: number; crop?: string }>;
  count?: number;
  key: string;
  playback_url?: string;
}> {
  const body = new FormData();
  body.append("file", file, file.name);
  const r = await fetch(`${API_BASE}/albums/${albumId}/faces/detect`, {
    method: "POST",
    headers: authHeaders(),
    body,
  });
  if (!r.ok) await readError(r);
  return r.json();
}

export async function saveImageEdit(albumId: number, imageId: number, edit_params: Record<string, unknown>) {
  const r = await fetch(`${API_BASE}/images/${albumId}/images/${imageId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ edit_params }),
  });
  if (!r.ok) await readError(r);
  return r.json();
}

export type MediaClip = {
  id: number;
  filename: string;
  content_type?: string | null;
  duration_sec?: number | null;
  width?: number | null;
  height?: number | null;
  playback_url?: string | null;
};

export async function registerFootage(albumId: number, filename: string, s3_key: string, content_type: string) {
  const r = await fetch(`${API_BASE}/albums/${albumId}/footage`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ filename, s3_key, content_type }),
  });
  if (!r.ok) await readError(r);
  return r.json() as Promise<MediaClip>;
}

export async function listFootage(albumId: number): Promise<MediaClip[]> {
  const r = await fetch(`${API_BASE}/albums/${albumId}/footage`, { headers: authHeaders() });
  if (!r.ok) await readError(r);
  return r.json();
}

export async function registerSong(albumId: number, filename: string, s3_key: string, content_type: string) {
  const r = await fetch(`${API_BASE}/albums/${albumId}/songs`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ filename, s3_key, content_type }),
  });
  if (!r.ok) await readError(r);
  return r.json() as Promise<MediaClip>;
}

export async function listSongs(albumId: number): Promise<MediaClip[]> {
  const r = await fetch(`${API_BASE}/albums/${albumId}/songs`, { headers: authHeaders() });
  if (!r.ok) await readError(r);
  return r.json();
}

export type FilmBrief = {
  event_name?: string;
  main_persons?: string;
  parents?: string;
  venue?: string;
  date?: string;
  photo_key?: string;
  event_slug?: string;
};

export type FilmTimeline = {
  clips: Array<{ footage_id: number; in_sec: number; out_sec: number | null; order: number }>;
  songs: Array<{ song_id: number; start_sec: number; volume_db: number }>;
  volumes: { song?: number; live?: number; ducking?: string };
  markers: Array<{ name: string; time_sec: number }>;
  brief?: FilmBrief;
  music_id?: string | null;
  auto_notes?: string[];
};

export async function listMusic(event?: string): Promise<Array<{ id: string; title: string; events: string[]; license: string; source: string }>> {
  const q = event ? `?event=${encodeURIComponent(event)}` : "";
  const r = await fetch(`${API_BASE}/music${q}`, { headers: authHeaders() });
  if (!r.ok) await readError(r);
  return r.json();
}

export async function autoEditFilm(albumId: number): Promise<FilmTimeline> {
  const r = await fetch(`${API_BASE}/albums/${albumId}/film/auto`, { method: "POST", headers: authHeaders() });
  if (!r.ok) await readError(r);
  return r.json();
}

export async function getFilm(albumId: number): Promise<FilmTimeline> {
  const r = await fetch(`${API_BASE}/albums/${albumId}/film`, { headers: authHeaders() });
  if (!r.ok) await readError(r);
  return r.json();
}

export async function saveFilm(albumId: number, timeline: FilmTimeline) {
  const r = await fetch(`${API_BASE}/albums/${albumId}/film`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(timeline),
  });
  if (!r.ok) await readError(r);
  return r.json();
}

export async function renderFilm(albumId: number): Promise<{ job_id: number; status: string }> {
  const r = await fetch(`${API_BASE}/albums/${albumId}/film/render`, { method: "POST", headers: authHeaders() });
  if (!r.ok) await readError(r);
  return r.json();
}

export async function listFilmJobs(albumId: number): Promise<
  Array<{ id: number; status: string; progress?: number; error_message?: string | null; output_url?: string | null }>
> {
  const r = await fetch(`${API_BASE}/albums/${albumId}/film/jobs`, { headers: authHeaders() });
  if (!r.ok) await readError(r);
  return r.json();
}

export type TemplateFileReport = {
  id: number | null;
  filename: string;
  status: string;
  problems: string[];
  thumbnail_url: string | null;
  slot_count: number;
  canvas_width: number | null;
  canvas_height: number | null;
  dpi: number | null;
  sort_order: number;
};

export type TemplateSet = {
  id: number;
  name: string;
  version: number;
  status: string;
  event: string;
  look: string;
  orientation: string;
  size: string;
  categories?: string[];
  visibility?: string;
  owner_user_id?: number | null;
  created_by: number | null;
  created_at: string | null;
  published_at: string | null;
  files: TemplateFileReport[];
  accepted?: number;
  rejected?: number;
};

export type TemplateSetFilters = {
  event?: string;
  look?: string;
  orientation?: string;
  size?: string;
  status?: string;
};

function apiOrigin() {
  return API_BASE.replace(/\/api\/v1\/?$/, "");
}

/** Thumbnail routes need the bearer token, so an img src cannot load them. */
export async function authedImageUrl(path: string): Promise<string> {
  const url = path.startsWith("http") ? path : `${apiOrigin()}${path.startsWith("/") ? path : `/${path}`}`;
  const r = await fetch(url, { headers: authHeaders() });
  if (!r.ok) await readError(r);
  return URL.createObjectURL(await r.blob());
}

export async function listAdminTemplateSets(filters: TemplateSetFilters = {}): Promise<TemplateSet[]> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value) params.set(key, value);
  }
  const qs = params.toString();
  const r = await fetch(`${API_BASE}/admin/template-sets/${qs ? `?${qs}` : ""}`, { headers: authHeaders() });
  if (!r.ok) await readError(r);
  return r.json();
}

export async function getAdminTemplateSet(setId: number): Promise<TemplateSet> {
  const r = await fetch(`${API_BASE}/admin/template-sets/${setId}`, { headers: authHeaders() });
  if (!r.ok) await readError(r);
  return r.json();
}

export async function createTemplateSet(input: {
  name: string;
  event: string;
  look: string;
  orientation: string;
  size: string;
  files: File[];
  archive?: File | null;
  categories?: string[];
}): Promise<TemplateSet> {
  const body = new FormData();
  body.set("categories", (input.categories || []).join(","));
  body.set("name", input.name);
  body.set("event", input.event);
  body.set("look", input.look);
  body.set("orientation", input.orientation);
  body.set("size", input.size);
  for (const file of input.files) body.append("files", file);
  if (input.archive) body.set("archive", input.archive);
  const r = await fetch(`${API_BASE}/admin/template-sets/`, {
    method: "POST",
    headers: authHeaders(),
    body,
  });
  if (!r.ok) await readError(r);
  return r.json();
}

export async function publishTemplateSet(setId: number): Promise<TemplateSet> {
  const r = await fetch(`${API_BASE}/admin/template-sets/${setId}/publish`, { method: "POST", headers: authHeaders() });
  if (!r.ok) await readError(r);
  return r.json();
}

export async function unpublishTemplateSet(setId: number): Promise<TemplateSet> {
  const r = await fetch(`${API_BASE}/admin/template-sets/${setId}/unpublish`, { method: "POST", headers: authHeaders() });
  if (!r.ok) await readError(r);
  return r.json();
}

export async function archiveTemplateSet(setId: number): Promise<TemplateSet> {
  const r = await fetch(`${API_BASE}/admin/template-sets/${setId}/archive`, { method: "POST", headers: authHeaders() });
  if (!r.ok) await readError(r);
  return r.json();
}

export async function replaceTemplateFile(setId: number, fileId: number, file: File): Promise<TemplateSet> {
  const body = new FormData();
  body.set("file", file);
  const r = await fetch(`${API_BASE}/admin/template-sets/${setId}/templates/${fileId}`, {
    method: "POST",
    headers: authHeaders(),
    body,
  });
  if (!r.ok) await readError(r);
  return r.json();
}

export async function deleteTemplateSet(setId: number): Promise<{ deleted: number }> {
  const r = await fetch(`${API_BASE}/admin/template-sets/${setId}`, { method: "DELETE", headers: authHeaders() });
  if (!r.ok) await readError(r);
  return r.json();
}

export type SlotRuleValues = {
  roles: string[];
  optional_roles: string[];
  exclude: string[];
  requirement: string | null;
  subject_tags: string[];
  compound_op: string;
  shot_type: string | null;
  pose_type: string | null;
  min_faces: number | null;
  max_faces: number | null;
  crosses_fold: boolean;
  treatment: string[];
};

export type SlotRuleView = {
  slot_name: string;
  highlight: { x_pct: number; y_pct: number; w_pct: number; h_pct: number };
  /** Visible part of the slot (own shape minus layers drawn above it), SVG path in canvas percent. */
  visible?: { path: string; stack: number; hidden: boolean; outline?: string; shown?: string };
  read_from: string;
  effective: SlotRuleValues;
  field_sources: Record<string, string>;
  layer_info?: LayerInfoView;
};

export type SlotRuleFile = {
  file_id: number;
  filename: string;
  status: string;
  thumbnail_url: string | null;
  canvas?: { width: number | null; height: number | null; dpi: number | null };
  slots: SlotRuleView[];
};

export type SlotRulesDocument = {
  set_id: number;
  name: string;
  version: number;
  status: string;
  event: string;
  vocabulary: {
    roles: Array<{ key: string; label: string }>;
    subject_tags: string[];
    requirements: string[];
    compound_ops: string[];
    shot_types: string[];
    pose_types: string[];
    treatments: string[];
  };
  layer_info_vocabulary?: LayerInfoVocabulary;
  extra_subject_tags: string[];
  files: SlotRuleFile[];
  problems: string[];
  unknown_slots?: string[];
  rejected_tags?: string[];
};

export async function getSlotRules(setId: number): Promise<SlotRulesDocument> {
  const r = await fetch(`${API_BASE}/admin/template-sets/${setId}/slot-rules`, { headers: authHeaders() });
  if (!r.ok) await readError(r);
  return r.json();
}

export async function saveSlotRules(
  setId: number,
  body: { extra_subject_tags: string[]; slots: Array<Record<string, unknown>> }
): Promise<SlotRulesDocument> {
  const r = await fetch(`${API_BASE}/admin/template-sets/${setId}/slot-rules`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(body),
  });
  if (!r.ok) await readError(r);
  return r.json();
}

export async function downloadSlotRules(setId: number, kind: "json" | "csv"): Promise<void> {
  const r = await fetch(`${API_BASE}/admin/template-sets/${setId}/slot-rules.${kind}`, { headers: authHeaders() });
  if (!r.ok) await readError(r);
  const blob = await r.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `set-${setId}-slot-rules.${kind}`;
  link.click();
  URL.revokeObjectURL(url);
}

export async function renderPreview(image: Blob, ops: unknown[], treatment?: string): Promise<{ url: string; problems: string[] }> {
  const body = new FormData();
  body.set("image", image, "proxy.jpg");
  body.set("ops", JSON.stringify(ops));
  if (treatment) body.set("treatment", treatment);
  const r = await fetch(`${API_BASE}/render/?target=preview`, { method: "POST", body });
  if (!r.ok) await readError(r);
  let problems: string[] = [];
  try {
    problems = JSON.parse(r.headers.get("X-Render-Problems") || "[]");
  } catch {
    problems = [];
  }
  return { url: URL.createObjectURL(await r.blob()), problems };
}

export async function saveAlbumEdits(albumId: number, ops: unknown[]) {
  const r = await fetch(`${API_BASE}/albums/${albumId}/edits`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ ops }),
  });
  if (!r.ok) await readError(r);
  return r.json();
}

export async function importSlotRules(setId: number, file: File): Promise<SlotRulesDocument> {
  const body = new FormData();
  body.set("file", file);
  const r = await fetch(`${API_BASE}/admin/template-sets/${setId}/slot-rules/import`, {
    method: "POST",
    headers: authHeaders(),
    body,
  });
  if (!r.ok) await readError(r);
  return r.json();
}

export async function listPublishedTemplateSets(filters: {
  event: string;
  look: string;
  orientation: string;
  size: string;
}): Promise<TemplateSet[]> {
  const params = new URLSearchParams(filters);
  const r = await fetch(`${API_BASE}/template-sets/?${params}`, { headers: authHeaders() });
  if (!r.ok) await readError(r);
  return r.json();
}

export async function getPublishedTemplateSet(setId: number): Promise<TemplateSet> {
  const r = await fetch(`${API_BASE}/template-sets/${setId}`, { headers: authHeaders() });
  if (!r.ok) await readError(r);
  return r.json();
}

export async function listRenderJobs(albumId: number) {
  const r = await fetch(`${API_BASE}/albums/${albumId}/render-jobs`, { headers: authHeaders() });
  if (!r.ok) await readError(r);
  return r.json() as Promise<
    Array<{ id: number; status: string; error_message?: string | null; output_pdf_url?: string | null }>
  >;
}

export type LayerInfoError = { field: string; message: string };
export type LayerInfoRule = {
  text: string;
  none: boolean;
  people: Array<{ role: string; relation: string | null }>;
  objects: string[];
  count: { min: number; max: number | null } | null;
};
export type LayerInfo = {
  has_info: boolean;
  base_name: string;
  info_text: string | null;
  placing: string | null;
  rule: LayerInfoRule | null;
  edit: { text: string; preset: string } | null;
  canonical: string | null;
  fields?: { placing: string | null; rule: string | null; edit: string | null };
  errors: LayerInfoError[];
  valid: boolean;
  edited_at?: string;
};
export type LayerInfoView = {
  psd: LayerInfo;
  template_override: LayerInfo | null;
  album_override: LayerInfo | null;
  effective: LayerInfo;
  source: "psd" | "template" | "album" | "none";
};
export type LayerInfoVocabulary = { roles: Array<{ key: string; label: string }>; edits: string[]; format: string };

export class LayerInfoInvalid extends Error {
  errors: LayerInfoError[];
  constructor(errors: LayerInfoError[]) {
    super(errors.map((e) => e.message).join(" "));
    this.errors = errors;
  }
}

/** Admin: change placing / rule / edit for one template slot. Applies to every album made from the set. */
export async function saveSlotLayerInfo(
  setId: number,
  fileId: number,
  slotName: string,
  body: { placing?: string | null; rule?: string | null; edit?: string | null; reset?: boolean }
): Promise<{ slot_name: string; version: number; layer_info: LayerInfoView }> {
  const r = await fetch(
    `${API_BASE}/admin/template-sets/${setId}/templates/${fileId}/slots/${encodeURIComponent(slotName)}/layer-info`,
    { method: "PUT", headers: { "Content-Type": "application/json", ...authHeaders() }, body: JSON.stringify(body) }
  );
  if (r.status === 422) {
    const data = await r.json().catch(() => null);
    const errors = data?.detail?.errors;
    if (Array.isArray(errors)) throw new LayerInfoInvalid(errors);
  }
  if (!r.ok) await readError(r);
  return r.json();
}


/** Admin: file a set under an event and its categories. */
export async function updateTemplateSetTags(setId: number, event: string, categories: string[]): Promise<TemplateSet> {
  const r = await fetch(`${API_BASE}/admin/template-sets/${setId}/tags`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ event, categories }),
  });
  if (!r.ok) await readError(r);
  return r.json();
}

/** Ready sets for an event: admin sets plus this user's own private sets. Sets sharing more chosen categories come first. */
export async function listReadyTemplateSets(event: string, categories: string[] = []): Promise<TemplateSet[]> {
  const params = new URLSearchParams({ event, categories: categories.join(",") });
  const r = await fetch(`${API_BASE}/template-sets/ready?${params}`, { headers: authHeaders() });
  if (!r.ok) await readError(r);
  return r.json();
}

/** Slot shapes and slot info of a ready set (user flow). */
export async function getSetSlotLayout(setId: number): Promise<SlotRulesDocument> {
  const r = await fetch(`${API_BASE}/template-sets/${setId}/slots`, { headers: authHeaders() });
  if (!r.ok) await readError(r);
  return r.json();
}

export type AlbumLayerInfoView = { slot_id: number; slot_name: string; template: LayerInfo; album_override: LayerInfo | null; effective: LayerInfo; source: "template" | "album" | "none" };

/** In the panel's shape: template value as the base, album edit on top. */
export function albumViewToPanel(v: AlbumLayerInfoView): LayerInfoView {
  return { psd: v.template, template_override: null, album_override: v.album_override, effective: v.effective, source: v.source === "template" ? "psd" : v.source };
}

export async function getAlbumSlotLayerInfo(albumId: number, slotId: number): Promise<AlbumLayerInfoView> {
  const r = await fetch(`${API_BASE}/albums/${albumId}/slots/${slotId}/layer-info`, { headers: authHeaders() });
  if (!r.ok) await readError(r);
  return r.json();
}

/** Change placing / rule / edit for this album only. */
export async function saveAlbumSlotLayerInfo(
  albumId: number,
  slotId: number,
  body: { placing?: string | null; rule?: string | null; edit?: string | null; reset?: boolean }
): Promise<AlbumLayerInfoView> {
  const r = await fetch(`${API_BASE}/albums/${albumId}/slots/${slotId}/layer-info`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(body),
  });
  if (r.status === 422) {
    const data = await r.json().catch(() => null);
    const errors = data?.detail?.errors;
    if (Array.isArray(errors)) throw new LayerInfoInvalid(errors);
  }
  if (!r.ok) await readError(r);
  return r.json();
}

/** Any signed-in user: upload PSDs as a new set. Admin sets are global; a user's set is private to them. */
export async function createMyTemplateSet(input: {
  name: string; event: string; categories?: string[]; files?: File[]; design?: unknown;
}): Promise<TemplateSet> {
  const body = new FormData();
  body.set("name", input.name);
  body.set("event", input.event);
  body.set("categories", (input.categories || []).join(","));
  for (const file of input.files || []) body.append("files", file);
  if (input.design) body.set("design", JSON.stringify(input.design));
  const r = await fetch(`${API_BASE}/template-sets/mine`, { method: "POST", headers: authHeaders(), body });
  if (!r.ok) await readError(r);
  return r.json();
}
