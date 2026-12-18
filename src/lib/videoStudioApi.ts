import { authHeaders, mediaUrl } from "./api";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8001/api/v1";
const VS_BASE = `${API_BASE}/video-studio`;

export type EventProfile = {
  id: string;
  label: string;
  subtitle: string;
  kicker: string;
  outro_line: string;
  default_theme: string;
  default_music: string;
  chapters: { id: string; number: string; label: string; role_hint: string }[];
};

export type VisualTheme = {
  id: string;
  label: string;
  tagline: string;
  swatch: string[];
  transition: string;
  light_leak: boolean;
};

export type FilmMode = {
  id: string;
  label: string;
  duration_label: string;
  description: string;
  target_seconds: number;
};

export type AspectRatio = {
  id: string;
  label: string;
  subtitle: string;
  width: number;
  height: number;
};

export type MusicTrack = {
  id: string;
  title: string;
  mood: string;
  bpm: number;
  duration_s: number;
  events: string[];
  stream_url: string;
};

export type VideoStudioMeta = {
  product: string;
  event_types: EventProfile[];
  themes: VisualTheme[];
  film_modes: FilmMode[];
  aspect_ratios: AspectRatio[];
  music_tracks: MusicTrack[];
};

export type RawClip = {
  id: string;
  name: string;
  duration_s: number;
  width: number;
  height: number;
  fps: number;
  has_audio: boolean;
  size_bytes: number;
  source: string;
  thumb_url: string;
};

export type TimelineShot = {
  shot_id: string;
  clip_id: string;
  clip_name: string;
  start_s: number;
  end_s: number;
  duration_s: number;
  fps: number;
  score: number;
  face_count: number;
  role: string;
  shot_type: string;
  chapter_id: string;
  chapter_number: string;
  chapter_label: string;
  slow_mo: boolean;
  speed?: number;
  transition?: string | null;
  clip_duration_s?: number;
  included: boolean;
  thumb_url: string;
};

export type DirectorSettings = {
  letterbox: boolean;
  grade_intensity: "natural" | "cinematic" | "rich_film";
  music_volume: number | null;
  original_audio_volume: number | null;
  export_quality: "720p" | "1080p";
};

export type VideoProject = {
  id: string;
  title: string;
  event_type: string;
  event_date: string;
  venue: string;
  theme_id: string;
  film_mode: string;
  aspect_ratio: string;
  music_id: string;
  custom_music_name?: string | null;
  director?: DirectorSettings;
  album_id?: number | null;
  status: "draft" | "importing" | "queued" | "analyzing" | "rendering" | "ready" | "error";
  queue_position?: number;
  queue?: {
    queue_position: number;
    active_renders: number;
    queued_renders: number;
    max_concurrent_renders: number;
  };
  progress: number;
  stage: string;
  error?: string | null;
  clips: RawClip[];
  timeline: {
    shots: TimelineShot[];
    dropped_count: number;
    chapters: { id: string; number: string; label: string }[];
    estimated_duration_s: number;
  };
  output?: {
    duration_s: number;
    width: number;
    height: number;
    shot_count: number;
    size_bytes: number;
    preview_url: string;
    download_url: string;
  } | null;
  metrics?: {
    analysis_s?: number;
    render_s?: number;
    total_s?: number;
  };
  raw_cleaned: boolean;
  created_at: string;
  updated_at: string;
};

async function parseJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const j = await res.json();
      if (j && typeof j.detail === "string") detail = j.detail;
    } catch {
      const t = await res.text().catch(() => "");
      if (t) detail = t;
    }
    throw new Error(detail);
  }
  return (await res.json()) as T;
}

export function vsMediaUrl(path?: string | null): string {
  return mediaUrl(path);
}

export async function getVideoStudioMeta(): Promise<VideoStudioMeta> {
  const res = await fetch(`${VS_BASE}/meta`, { headers: authHeaders() });
  return parseJson<VideoStudioMeta>(res);
}

export async function listVideoProjects(): Promise<VideoProject[]> {
  const res = await fetch(`${VS_BASE}/projects`, { headers: authHeaders() });
  const data = await parseJson<{ projects: VideoProject[] }>(res);
  return data.projects || [];
}

export async function createVideoProject(body: {
  title: string;
  event_type: string;
  event_date: string;
  venue: string;
  theme_id?: string;
  film_mode: string;
  aspect_ratio: string;
  music_id?: string;
}): Promise<VideoProject> {
  const res = await fetch(`${VS_BASE}/projects`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(body),
  });
  return parseJson<VideoProject>(res);
}

export async function getVideoProject(projectId: string): Promise<VideoProject> {
  const res = await fetch(`${VS_BASE}/projects/${projectId}`, { headers: authHeaders() });
  return parseJson<VideoProject>(res);
}

export async function uploadRawFootage(
  projectId: string,
  files: File[]
): Promise<{ project: VideoProject; added_count: number; rejected: { name: string; reason: string }[] }> {
  const fd = new FormData();
  for (const f of files) fd.append("files", f);
  const res = await fetch(`${VS_BASE}/projects/${projectId}/upload`, {
    method: "POST",
    headers: authHeaders(),
    body: fd,
  });
  return parseJson(res);
}

export async function importDriveLink(projectId: string, url: string): Promise<VideoProject> {
  const res = await fetch(`${VS_BASE}/projects/${projectId}/import-drive`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ url }),
  });
  return parseJson<VideoProject>(res);
}

export async function uploadCustomMusic(projectId: string, file: File): Promise<VideoProject> {
  const fd = new FormData();
  fd.append("file", file);
  const res = await fetch(`${VS_BASE}/projects/${projectId}/music`, {
    method: "POST",
    headers: authHeaders(),
    body: fd,
  });
  return parseJson<VideoProject>(res);
}

export async function removeClip(projectId: string, clipId: string): Promise<VideoProject> {
  const res = await fetch(`${VS_BASE}/projects/${projectId}/clips/${clipId}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  return parseJson<VideoProject>(res);
}

export async function generateFilm(projectId: string): Promise<VideoProject> {
  const res = await fetch(`${VS_BASE}/projects/${projectId}/generate`, {
    method: "POST",
    headers: authHeaders(),
  });
  return parseJson<VideoProject>(res);
}

export async function updateTimeline(
  projectId: string,
  patch: {
    title?: string;
    event_type?: string;
    event_date?: string;
    venue?: string;
    theme_id?: string;
    film_mode?: string;
    aspect_ratio?: string;
    music_id?: string;
    shot_order?: string[];
    shots?: {
      shot_id: string;
      slow_mo?: boolean;
      included?: boolean;
      chapter_label?: string;
      start_s?: number;
      end_s?: number;
      speed?: number;
      transition?: string;
    }[];
    director?: Partial<DirectorSettings>;
    rerender?: boolean;
  }
): Promise<VideoProject> {
  const res = await fetch(`${VS_BASE}/projects/${projectId}/timeline`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(patch),
  });
  return parseJson<VideoProject>(res);
}

export async function cleanRawCache(projectId: string): Promise<{ freed_bytes: number; raw_cleaned: boolean }> {
  const res = await fetch(`${VS_BASE}/projects/${projectId}/raw-cache`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  return parseJson(res);
}

export type VideoStudioStorage = {
  active_projects: number;
  rendered_films: number;
  raw_bytes: number;
  work_bytes: number;
  output_bytes: number;
  other_bytes: number;
  total_bytes: number;
  reclaimable_bytes: number;
  max_age_hours: number;
  queue: {
    active_renders: number;
    queued_renders: number;
    max_concurrent_renders: number;
    active_project_ids: string[];
    queued_project_ids: string[];
  };
};

export async function getVideoStorage(maxAgeHours = 24): Promise<VideoStudioStorage> {
  const res = await fetch(`${VS_BASE}/storage?max_age_hours=${encodeURIComponent(String(maxAgeHours))}`, {
    headers: authHeaders(),
    cache: "no-store",
  });
  return parseJson(res);
}

export async function cleanupVideoStorage(opts?: {
  max_age_hours?: number;
  include_raw_cache?: boolean;
}): Promise<{ freed_bytes: number; cleaned_projects: number; removed_files: number; storage: VideoStudioStorage }> {
  const res = await fetch(`${VS_BASE}/storage/cleanup`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(opts || {}),
  });
  return parseJson(res);
}
