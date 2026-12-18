"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { FlowShell } from "@/components/thoranam/FlowShell";
import { PhotoStudio } from "@/components/editor/PhotoStudio";

function EditorInner() {
  const albumId = useSearchParams().get("albumId");
  return (
    <FlowShell step="editor" albumId={albumId} headline="Edit photos" lede="Adjust, move or swap the photo in any slot. The template layout stays fixed; edits never change the original file.">
      <PhotoStudio albumId={albumId} />
    </FlowShell>
  );
}

export default function EditorPage() {
  return (
    <Suspense fallback={null}>
      <EditorInner />
    </Suspense>
  );
}
