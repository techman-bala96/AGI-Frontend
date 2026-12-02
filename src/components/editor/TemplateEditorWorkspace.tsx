"use client";

import { PremiumEditorStudio } from "@/components/editor/PremiumEditorStudio";
import type { BlendMode } from "@/lib/edit-params";

export type TemplateSlotLayer = {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  opacity: number;
  visible: boolean;
  locked?: boolean;
  blendMode: BlendMode;
  instruction?: string;
  previewUrl?: string | null;
};

export function TemplateEditorWorkspace({
  open,
  title = "Template editor",
  sheetPreviewUrl,
  aspect: _aspect,
  initialSlots: _initialSlots,
  onClose,
  onSave,
  onEditPhoto,
}: {
  open: boolean;
  title?: string;
  sheetPreviewUrl?: string | null;
  aspect?: number;
  initialSlots: TemplateSlotLayer[];
  onClose: () => void;
  onSave: (slots: TemplateSlotLayer[]) => Promise<void> | void;
  onEditPhoto?: (slotId: string) => void;
}) {
  const studioSlots = _initialSlots.map((s) => ({
    id: s.id,
    name: s.name.replace(/^Rectangle Frame /, "") || s.name,
    x: s.x,
    y: s.y,
    w: s.width,
    h: s.height,
  }));

  if (!open) return null;
  return (
    <PremiumEditorStudio
      mode="template"
      title={title}
      imageUrl={sheetPreviewUrl || undefined}
      initialSlots={
        studioSlots.length
          ? studioSlots
          : [
              { id: "bride", name: "Bride", x: 4, y: 10, w: 28, h: 78 },
              { id: "groom", name: "Groom", x: 36, y: 10, w: 28, h: 78 },
              { id: "family", name: "Family", x: 68, y: 10, w: 28, h: 78 },
            ]
      }
      onClose={onClose}
      onSave={async () => {
        await onSave(_initialSlots);
      }}
    />
  );
}
