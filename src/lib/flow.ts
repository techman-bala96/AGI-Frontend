/** The user flow, in the locked order. Admin template setup comes first and feeds step 3. */
export type StepId =
  | "events"
  | "faces"
  | "templates"
  | "slots"
  | "upload"
  | "fill"
  | "editor"
  | "review"
  // Pages outside the eight steps map onto the step they belong to.
  | "studio"
  | "look"
  | "gambits"
  | "photo"
  | "template"
  | "video"
  | "export";

export type FlowStep = {
  id: StepId;
  label: string;
  hint: string;
  path: string;
};

export const FLOW: FlowStep[] = [
  { id: "events", label: "Event & categories", hint: "Event", path: "/events" },
  { id: "faces", label: "Register", hint: "People & places", path: "/faces" },
  { id: "templates", label: "Choose template", hint: "Template set", path: "/templates" },
  { id: "slots", label: "Configure slots", hint: "Who & how many", path: "/slots" },
  { id: "upload", label: "Upload photos", hint: "Event photos", path: "/upload" },
  { id: "fill", label: "Rule-based fill", hint: "Place photos", path: "/fill" },
  { id: "editor", label: "Edit", hint: "Adjust & swap", path: "/editor" },
  { id: "review", label: "Review & export", hint: "Colour & export", path: "/review" },
];

const ALIAS: Partial<Record<StepId, StepId>> = {
  gambits: "templates",
  look: "events",
  photo: "editor",
  template: "editor",
  video: "review",
  export: "review",
};

export function canonicalStep(id: StepId): StepId {
  return ALIAS[id] || id;
}

export function stepIndex(id: StepId): number {
  return FLOW.findIndex((s) => s.id === canonicalStep(id));
}

export function hrefFor(id: StepId, albumId?: string | number | null): string {
  if (id === "studio") return "/dashboard";
  if (id === "export") return albumId ? `/export?albumId=${albumId}` : "/export";
  const step = FLOW.find((s) => s.id === canonicalStep(id));
  const path = step ? step.path : "/dashboard";
  if (!albumId) return path;
  return `${path}?albumId=${albumId}`;
}

/** Event categories chosen in step 1, kept per album in this browser. */
export function loadAlbumCategories(albumId: string | number | null | undefined): string[] {
  if (!albumId || typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(`agi_album_categories_${albumId}`);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.map(String) : [];
  } catch {
    return [];
  }
}

export function saveAlbumCategories(albumId: string | number, categories: string[]) {
  localStorage.setItem(`agi_album_categories_${albumId}`, JSON.stringify(categories));
}
