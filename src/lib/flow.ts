export type StepId =
  | "studio"
  | "events"
  | "look"
  | "gambits"
  | "faces"
  | "slots"
  | "upload"
  | "photo"
  | "template"
  | "video"
  | "export";

export type FlowStep = {
  id: StepId;
  label: string;
  group: "Home" | "Album" | "Video" | "Deliver";
  path: string;
};

export const FLOW: FlowStep[] = [
  { id: "studio", label: "Studio", group: "Home", path: "/dashboard" },
  { id: "events", label: "Event", group: "Album", path: "/events" },
  { id: "look", label: "Look", group: "Album", path: "/look" },
  { id: "gambits", label: "Gambits", group: "Album", path: "/templates" },
  { id: "faces", label: "Faces", group: "Album", path: "/faces" },
  { id: "slots", label: "Slot rules", group: "Album", path: "/slots" },
  { id: "upload", label: "Album photos", group: "Album", path: "/upload" },
  { id: "photo", label: "Photo editor", group: "Album", path: "/editor" },
  { id: "template", label: "Template editor", group: "Album", path: "/template-editor" },
  { id: "video", label: "Event video", group: "Video", path: "/video" },
  { id: "export", label: "Export", group: "Deliver", path: "/export" },
];

export function stepIndex(id: StepId): number {
  return FLOW.findIndex((s) => s.id === id);
}

export function hrefFor(id: StepId, albumId?: string | number | null): string {
  const step = FLOW.find((s) => s.id === id)!;
  if (!albumId || id === "studio") return step.path;
  return `${step.path}?albumId=${albumId}`;
}
