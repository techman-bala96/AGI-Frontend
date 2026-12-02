const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8001/api/v1";

function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("album_builder_token");
}

function authHeaders(): Record<string, string> {
  const t = getToken();
  return t ? { Authorization: `Bearer ${t}` } : {};
}

// ----- Auth (Page 1) -----
export async function login(email: string, password: string): Promise<{ access_token: string }> {
  const r = await fetch(`${API_BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!r.ok) {
    const text = await r.text();
    try {
      const j = JSON.parse(text);
      throw new Error(j.detail || text);
    } catch {
      throw new Error(text || "Login failed");
    }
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

export async function me(): Promise<{ id: number; email: string; full_name?: string }> {
  const r = await fetch(`${API_BASE}/auth/me`, { headers: authHeaders() });
  if (!r.ok) throw new Error("Not authenticated");
  return r.json();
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

export async function updateAlbum(albumId: number, data: { title?: string; sheet_count?: number; album_size?: string }) {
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
    // Combined look: send both for backends that understand it; also style_type alias
    params.set("style_family", filters.style_family);
    params.set("style_type", filters.style_family);
    if (filters.style_family === "both") {
      params.set("style_families", "traditional,candid");
    }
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
export async function createIdentity(albumId: number, label: string): Promise<{
  id: number;
  album_id: number;
  label: string;
  has_centroid: boolean;
  sample_image_ids?: unknown[];
}> {
  const r = await fetch(`${API_BASE}/albums/${albumId}/identities`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ label }),
  });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

export async function listIdentities(albumId: number): Promise<
  Array<{ id: number; album_id: number; label: string; has_centroid: boolean; sample_image_ids?: unknown[] }>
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
  Array<{ id: number; status: string; preview_url?: string; filename?: string }>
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
export async function listAlbumSheets(albumId: number): Promise<
  Array<{
    id: number;
    order: number;
    slots: Array<{
      id: number;
      slot_id_in_layout: string;
      preview_url?: string;
      status: string;
      image_id?: number;
    }>;
  }>
> {
  const r = await fetch(`${API_BASE}/slot-assignments/album/${albumId}/sheets`, {
    headers: authHeaders(),
  });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

export async function updateSlotAssignment(
  slotId: number,
  data: { edit_params?: Record<string, unknown>; crop_data?: unknown; rotation?: number; filter_data?: unknown }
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
