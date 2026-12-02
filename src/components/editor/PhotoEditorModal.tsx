"use client";

import {
  PremiumEditorStudio,
  type PremiumSavePayload,
} from "@/components/editor/PremiumEditorStudio";
import type { CropData, EditParams } from "@/lib/edit-params";

export type PhotoEditorSavePayload = PremiumSavePayload;

export function PhotoEditorModal({
  open,
  title = "Photo editor",
  imageUrl,
  initialEdit,
  initialCrop,
  initialRotation = 0,
  slotFrame: _slotFrame,
  mobileLite: _mobileLite,
  onClose,
  onSave,
}: {
  open: boolean;
  title?: string;
  imageUrl: string;
  initialEdit?: EditParams | null;
  initialCrop?: CropData | null;
  initialRotation?: number;
  slotFrame?: { widthPct: number; heightPct: number };
  mobileLite?: boolean;
  onClose: () => void;
  onSave: (payload: PhotoEditorSavePayload) => Promise<void> | void;
}) {
  if (!open) return null;
  return (
    <PremiumEditorStudio
      mode="photo"
      title={title}
      imageUrl={imageUrl}
      initialEdit={initialEdit}
      initialCrop={initialCrop}
      initialRotation={initialRotation}
      onClose={onClose}
      onSave={onSave}
    />
  );
}
