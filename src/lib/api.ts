const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8001/api/v1";

function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("album_builder_token");
}

function authHeaders(): Record<string, string> {
  const t = getToken();
  return t ? { Authorization: `Bearer ${t}` } : {};
}

async function readError(r: Response): Promise<string> {
  const text = await r.text();
  try {
    const j = JSON.parse(text);
    return typeof j.detail === "string" ? j.detail : text || r.statusText;
  } catch {
    return text || r.statusText;
  }
}

// ----- Types -----
export type EventType = {
  id: number;
  name: string;
  slug?: string;
  default_role_pack_slug?: string;
};

export type CropPreview = {
  key?: string;
  bbox?: number[];
  preview_url?: string;
  src?: string;
  is_primary?: boolean;
};

export type Identity = {
  id: number;
  album_id: number;
  label: string;
  has_centroid: boolean;
  sample_image_ids?: unknown[];
  role_key?: string | null;
  role_pack_role_id?: number | null;
  group_key?: string | null;
  side?: string | null;
  related_to_id?: number | null;
  crop_previews?: CropPreview[] | null;
  /** legacy / optional */
  crop_urls?: string[];
  role?: string;
};

export type RolePackRole = {
  id: number;
  key: string;
  label: string;
  group_key?: string | null;
  side?: string | null;
  is_exclude_default?: boolean;
  sort_order?: number;
  is_custom?: boolean;
  album_id?: number | null;
};

export type RolePackApi = {
  id: number;
  slug: string;
  name: string;
  description?: string | null;
  version?: string | null;
  is_system?: boolean;
  roles: RolePackRole[];
};

export type SlotBriefingItem = {
  sheet_id: number;
  sheet_order: number;
  slot_id: number;
  slot_name: string;
  instruction_text?: string | null;
  scene_type?: string | null;
  chapter?: string | null;
  must_include_roles?: string[];
  must_exclude_roles?: string[];
  min_faces?: number | null;
  max_faces?: number | null;
  pose_type?: string | null;
  required_objects?: string[];
  resolved_must_include_identity_ids?: number[];
  resolved_must_exclude_identity_ids?: number[];
  brief?: Record<string, unknown> | null;
  status?: string | null;
  image_id?: number | null;
};

export type SlotInstructions = {
  text?: string;
  scene_tags?: string[];
  scene_type?: string;
  chapter?: string;
  must_include_roles?: string[];
  must_exclude_roles?: string[];
  min_faces?: number;
  max_faces?: number;
  pose_type?: string;
  required_objects?: string[];
  brief?: Record<string, unknown>;
} | null;

export type SlotAssignment = {
  id: number;
  slot_id_in_layout: string;
  preview_url?: string;
  status: string;
  image_id?: number;
  x_pct?: number;
  y_pct?: number;
  width_pct?: number;
  height_pct?: number;
  z_index?: number;
  instructions?: SlotInstructions;
  edit_params?: Record<string, unknown>;
  crop_data?: unknown;
  rotation?: number;
  filter_data?: unknown;
  score?: number;
};

export type Sheet = {
  id: number;
  order: number;
  slots: SlotAssignment[];
};

export type AlbumImage = {
  id: number;
  status: string;
  preview_url?: string;
  filename?: string;
  width?: number;
  height?: number;
};

export type Album = {
  id: number;
  title?: string;
  status: string;
  event_type_id?: number;
  event_type?: EventType;
  sheet_count?: number;
  orientation?: string;
  album_size?: string;
  bit_depth?: number;
};

// ----- Auth -----
export async function login(email: string, password: string): Promise<{ access_token: string }> {
  const r = await fetch(`${API_BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!r.ok) throw new Error(await readError(r));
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
  if (!r.ok) throw new Error(await readError(r));
  return r.json();
}

export async function me(): Promise<{ id: number; email: string; full_name?: string }> {
  const r = await fetch(`${API_BASE}/auth/me`, { headers: authHeaders() });
  if (!r.ok) throw new Error("Not authenticated");
  return r.json();
}

// ----- Event types -----
export async function getEventTypes(): Promise<EventType[]> {
  const r = await fetch(`${API_BASE}/event-types/`, { headers: authHeaders() });
  if (!r.ok) throw new Error(await readError(r));
  return r.json();
}

// ----- Albums -----
export async function createAlbum(data: {
  title?: string;
  event_type_id: number;
  orientation: string;
  bit_depth: number;
  sheet_count: number;
  album_size?: string;
}): Promise<Album> {
  const r = await fetch(`${API_BASE}/albums/`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ title: data.title || "Untitled Album", ...data }),
  });
  if (!r.ok) throw new Error(await readError(r));
  return r.json();
}

export async function getAlbum(albumId: number): Promise<Album> {
  const r = await fetch(`${API_BASE}/albums/${albumId}`, { headers: authHeaders() });
  if (!r.ok) throw new Error(await readError(r));
  return r.json();
}

export async function updateAlbum(
  albumId: number,
  data: { title?: string; sheet_count?: number; album_size?: string }
) {
  const r = await fetch(`${API_BASE}/albums/${albumId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(data),
  });
  if (!r.ok) throw new Error(await readError(r));
  return r.json();
}

// ----- Templates -----
export async function getAvailableTemplates(albumId: number): Promise<
  Array<{
    id: string;
    preview_image_url?: string;
    min_sheets: number;
    max_sheets: number;
    orientation: string;
    version: string;
    style_tags?: string[];
  }>
> {
  const r = await fetch(`${API_BASE}/albums/${albumId}/available-templates`, {
    headers: authHeaders(),
  });
  if (!r.ok) throw new Error(await readError(r));
  return r.json();
}

export async function selectTemplate(albumId: number, templateId: string): Promise<{ message: string }> {
  const r = await fetch(`${API_BASE}/albums/${albumId}/select-template`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ template_id: String(templateId) }),
  });
  if (!r.ok) throw new Error(await readError(r));
  return r.json();
}

// ----- Background -----
export async function setBackgroundConfig(
  albumId: number,
  data: {
    global_default_rgb?: string;
    global_default_hex?: string;
    per_sheet_overrides?: Record<number, { rgb?: string; hex?: string }>;
  }
): Promise<{ message: string }> {
  const r = await fetch(`${API_BASE}/albums/${albumId}/background-config`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(data),
  });
  if (!r.ok) throw new Error(await readError(r));
  return r.json();
}

// ----- Role packs (AGI-Backend PR #3) -----
export async function listRolePacks(): Promise<RolePackApi[]> {
  const r = await fetch(`${API_BASE}/role-packs/`, { headers: authHeaders() });
  if (!r.ok) throw new Error(await readError(r));
  return r.json();
}

export async function getRolePack(slugOrId: string): Promise<RolePackApi> {
  const r = await fetch(`${API_BASE}/role-packs/${encodeURIComponent(slugOrId)}`, {
    headers: authHeaders(),
  });
  if (!r.ok) throw new Error(await readError(r));
  return r.json();
}

export async function getRolePackByEvent(eventSlug: string): Promise<RolePackApi | null> {
  const r = await fetch(
    `${API_BASE}/role-packs/by-event/${encodeURIComponent(eventSlug)}`,
    { headers: authHeaders() }
  );
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(await readError(r));
  const data = await r.json();
  return data || null;
}

export async function getAlbumRolePacks(albumId: number): Promise<RolePackApi[]> {
  const r = await fetch(`${API_BASE}/role-packs/album/${albumId}`, { headers: authHeaders() });
  if (!r.ok) throw new Error(await readError(r));
  return r.json();
}

export async function setAlbumRolePacks(
  albumId: number,
  packSlugs: string[],
  primarySlug?: string
): Promise<RolePackApi[]> {
  const r = await fetch(`${API_BASE}/role-packs/album/${albumId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ pack_slugs: packSlugs, primary_slug: primarySlug }),
  });
  if (!r.ok) throw new Error(await readError(r));
  return r.json();
}

export async function addCustomRoleToPack(
  packSlug: string,
  data: {
    key: string;
    label: string;
    group_key?: string;
    side?: string;
    album_id?: number;
  }
): Promise<RolePackRole> {
  const r = await fetch(`${API_BASE}/role-packs/${encodeURIComponent(packSlug)}/roles`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(data),
  });
  if (!r.ok) throw new Error(await readError(r));
  return r.json();
}

// ----- Identities -----
export async function createIdentity(
  albumId: number,
  label: string,
  extras?: {
    role_key?: string;
    role_pack_role_id?: number;
    group_key?: string;
    side?: string;
    related_to_id?: number;
  }
): Promise<Identity> {
  const r = await fetch(`${API_BASE}/albums/${albumId}/identities`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ label, ...(extras || {}) }),
  });
  if (!r.ok) throw new Error(await readError(r));
  return r.json();
}

export async function updateIdentity(
  albumId: number,
  identityId: number,
  data: {
    label?: string;
    role_key?: string;
    role_pack_role_id?: number;
    group_key?: string;
    side?: string;
    related_to_id?: number | null;
    crop_previews?: CropPreview[];
  }
): Promise<Identity> {
  const r = await fetch(`${API_BASE}/albums/${albumId}/identities/${identityId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(data),
  });
  if (!r.ok) throw new Error(await readError(r));
  return r.json();
}

export async function listIdentities(albumId: number): Promise<Identity[]> {
  const r = await fetch(`${API_BASE}/albums/${albumId}/identities`, { headers: authHeaders() });
  if (!r.ok) throw new Error(await readError(r));
  return r.json();
}

export async function getIdentitySampleUploadUrl(
  albumId: number,
  identityId: number,
  filename: string
): Promise<{ upload_url: string; key: string }> {
  const r = await fetch(`${API_BASE}/albums/${albumId}/identities/${identityId}/sample-upload-url`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ filename }),
  });
  if (!r.ok) throw new Error(await readError(r));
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
  if (!r.ok) throw new Error(await readError(r));
  return r.json();
}

/** Best-effort: some backends may expose face crops; returns [] when unavailable. */
export async function listIdentityFaces(
  albumId: number,
  identityId: number
): Promise<Array<{ id: number; bounding_box?: number[]; crop_url?: string; preview_url?: string }>> {
  const r = await fetch(`${API_BASE}/albums/${albumId}/identities/${identityId}/faces`, {
    headers: authHeaders(),
  });
  if (r.status === 404) return [];
  if (!r.ok) return [];
  try {
    return await r.json();
  } catch {
    return [];
  }
}

// ----- Slot rules -----
export type SlotRulePayload = {
  logic_json?: Record<string, unknown>;
  must_include?: number[];
  must_not_include?: number[];
  must_include_roles?: string[];
  must_exclude_roles?: string[];
  scene_type?: string;
  chapter?: string;
  min_faces?: number;
  max_faces?: number;
  min_quality_score?: number;
  pose_type?: string;
  required_objects?: string[];
  priority?: number;
};

export async function createSlotRule(
  data: SlotRulePayload & { slot_id: number }
): Promise<{ id: number }> {
  const r = await fetch(`${API_BASE}/slot-rules/`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(data),
  });
  if (!r.ok) throw new Error(await readError(r));
  return r.json();
}

export async function getSlotRule(slotId: number) {
  const r = await fetch(`${API_BASE}/slot-rules/slot/${slotId}`, { headers: authHeaders() });
  if (!r.ok && r.status !== 404) throw new Error(await readError(r));
  if (r.status === 404) return null;
  return r.json();
}

export async function updateSlotRule(ruleId: number, data: Partial<SlotRulePayload>) {
  const r = await fetch(`${API_BASE}/slot-rules/${ruleId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(data),
  });
  if (!r.ok) throw new Error(await readError(r));
  return r.json();
}

export async function getSlotBriefing(albumId: number): Promise<SlotBriefingItem[]> {
  const r = await fetch(`${API_BASE}/albums/${albumId}/slot-briefing`, {
    headers: authHeaders(),
  });
  if (!r.ok) throw new Error(await readError(r));
  return r.json();
}

export async function syncSlotRules(
  albumId: number
): Promise<{ updated?: number; message?: string; [k: string]: unknown }> {
  const r = await fetch(`${API_BASE}/albums/${albumId}/sync-slot-rules`, {
    method: "POST",
    headers: authHeaders(),
  });
  if (!r.ok) throw new Error(await readError(r));
  return r.json();
}

// ----- Images -----
export async function getPresignedUploadUrl(
  albumId: number,
  filename: string,
  contentType = "image/jpeg"
): Promise<{ upload_url: string; s3_key: string; expires_in: number }> {
  const r = await fetch(
    `${API_BASE}/images/${albumId}/presigned-upload?filename=${encodeURIComponent(filename)}&content_type=${encodeURIComponent(contentType)}`,
    { method: "POST", headers: authHeaders() }
  );
  if (!r.ok) throw new Error(await readError(r));
  return r.json();
}

export async function registerUploadedImage(
  albumId: number,
  data: {
    filename: string;
    s3_key: string;
    width?: number;
    height?: number;
    exif?: Record<string, unknown>;
  }
): Promise<{ id: number; status: string }> {
  const r = await fetch(`${API_BASE}/images/${albumId}/images`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(data),
  });
  if (!r.ok) throw new Error(await readError(r));
  return r.json();
}

export async function listAlbumImages(albumId: number): Promise<AlbumImage[]> {
  const r = await fetch(`${API_BASE}/images/${albumId}/images`, { headers: authHeaders() });
  if (!r.ok) throw new Error(await readError(r));
  return r.json();
}

// ----- Auto-fill & Render -----
export async function triggerAutoFill(albumId: number): Promise<{ message: string }> {
  const r = await fetch(`${API_BASE}/albums/${albumId}/auto-fill`, {
    method: "POST",
    headers: authHeaders(),
  });
  if (!r.ok) throw new Error(await readError(r));
  return r.json();
}

export async function triggerRender(albumId: number): Promise<{ job_id: number; message: string }> {
  const r = await fetch(`${API_BASE}/albums/${albumId}/render`, {
    method: "POST",
    headers: authHeaders(),
  });
  if (!r.ok) throw new Error(await readError(r));
  return r.json();
}

export async function listRenderJobs(albumId: number): Promise<
  Array<{
    id: number;
    status: string;
    error_message?: string;
    output_pdf_url?: string;
    output_tiff_urls?: string[];
    started_at?: string;
    finished_at?: string;
  }>
> {
  const r = await fetch(`${API_BASE}/albums/${albumId}/render-jobs`, {
    headers: authHeaders(),
  });
  if (!r.ok) return [];
  return r.json();
}

// ----- Slot assignments -----
export async function listAlbumSheets(albumId: number): Promise<Sheet[]> {
  const r = await fetch(`${API_BASE}/slot-assignments/album/${albumId}/sheets`, {
    headers: authHeaders(),
  });
  if (!r.ok) throw new Error(await readError(r));
  return r.json();
}

export async function getSlotAssignment(slotId: number): Promise<SlotAssignment> {
  const r = await fetch(`${API_BASE}/slot-assignments/slots/${slotId}`, {
    headers: authHeaders(),
  });
  if (!r.ok) throw new Error(await readError(r));
  return r.json();
}

export async function updateSlotAssignment(
  slotId: number,
  data: {
    edit_params?: Record<string, unknown>;
    crop_data?: unknown;
    rotation?: number;
    filter_data?: unknown;
  }
) {
  const r = await fetch(`${API_BASE}/slot-assignments/slots/${slotId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(data),
  });
  if (!r.ok) throw new Error(await readError(r));
  return r.json();
}

// ----- Dashboard -----
export type AlbumSummary = {
  id: number;
  title: string;
  status: string;
  sheet_count: number;
  progress_message?: string;
  output_pdf_url?: string;
  render_job_id?: number;
};

export async function dashboardInProgress(): Promise<AlbumSummary[]> {
  const r = await fetch(`${API_BASE}/albums/dashboard/in-progress`, { headers: authHeaders() });
  if (!r.ok) throw new Error(await readError(r));
  return r.json();
}

export async function dashboardCompleted(): Promise<AlbumSummary[]> {
  const r = await fetch(`${API_BASE}/albums/dashboard/completed`, { headers: authHeaders() });
  if (!r.ok) throw new Error(await readError(r));
  return r.json();
}

export async function dashboardFailed(): Promise<AlbumSummary[]> {
  const r = await fetch(`${API_BASE}/albums/dashboard/failed`, { headers: authHeaders() });
  if (!r.ok) throw new Error(await readError(r));
  return r.json();
}
