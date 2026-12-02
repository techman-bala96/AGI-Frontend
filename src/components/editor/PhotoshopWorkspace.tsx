"use client";

import { PremiumEditorStudio } from "@/components/editor/PremiumEditorStudio";

export type EditorMode = "photo" | "template";

/** Studio pages — full premium Photoshop-class surface. */
export function PhotoshopWorkspace({
  mode,
  albumId,
  backHref: _backHref,
}: {
  mode: EditorMode;
  albumId?: string | null;
  backHref: string;
}) {
  return <PremiumEditorStudio mode={mode} albumId={albumId} embedded />;
}
