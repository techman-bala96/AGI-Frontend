/** Plain words for album states. The API keeps machine names; the studio never shows them. */
export type Tone = "ok" | "busy" | "warn" | "bad" | "idle";

const LABELS: Record<string, { label: string; tone: Tone; detail: string }> = {
  CONFIGURING: { label: "Setting up", tone: "idle", detail: "Event, look and template are still being chosen." },
  CONFIGURING_TEMPLATE_SELECTED: { label: "Template chosen", tone: "idle", detail: "Register the faces and upload the shoot next." },
  READY_FOR_AUTO_FILL: { label: "Ready to fill", tone: "idle", detail: "Photos are in. Auto-fill can place them." },
  QUEUED: { label: "Queued", tone: "busy", detail: "Waiting for a free worker." },
  PROCESSING: { label: "Reading photos", tone: "busy", detail: "Faces and scenes are being read." },
  AUTO_FILL_RUNNING: { label: "Placing photos", tone: "busy", detail: "Auto-fill is placing photos into the windows." },
  AUTO_FILLED: { label: "Ready to review", tone: "ok", detail: "Every spread is laid out. Review it before print." },
  RENDER_RUNNING: { label: "Rendering", tone: "busy", detail: "The print files are being made." },
  READY: { label: "Ready to print", tone: "ok", detail: "Print files are ready to download." },
  FAILED: { label: "Needs review", tone: "bad", detail: "Some windows could not be filled. Open the review to place them by hand." },
};

export function albumStatus(status?: string | null) {
  const key = String(status || "").toUpperCase();
  return LABELS[key] || { label: "In progress", tone: "idle" as Tone, detail: "" };
}
