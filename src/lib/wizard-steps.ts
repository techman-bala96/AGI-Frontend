export type WizardStepId =
  | "config"
  | "templates"
  | "background"
  | "faces"
  | "slots"
  | "upload"
  | "review";

export type WizardStep = {
  id: WizardStepId;
  label: string;
  short: string;
  href: (albumId: string | number) => string;
};

export const WIZARD_STEPS: WizardStep[] = [
  { id: "config", label: "Album setup", short: "Setup", href: (id) => `/config?albumId=${id}` },
  { id: "templates", label: "Template", short: "Template", href: (id) => `/templates?albumId=${id}` },
  { id: "background", label: "Background", short: "BG", href: (id) => `/background?albumId=${id}` },
  { id: "faces", label: "Face registry", short: "Faces", href: (id) => `/faces?albumId=${id}` },
  { id: "slots", label: "Slot briefing", short: "Slots", href: (id) => `/slots?albumId=${id}` },
  { id: "upload", label: "Upload & edit", short: "Upload", href: (id) => `/upload?albumId=${id}` },
  { id: "review", label: "Review & polish", short: "Review", href: (id) => `/review?albumId=${id}` },
];

export function stepIndex(id: WizardStepId): number {
  return WIZARD_STEPS.findIndex((s) => s.id === id);
}
