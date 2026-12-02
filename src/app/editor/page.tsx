"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { PhotoshopWorkspace } from "@/components/editor/PhotoshopWorkspace";

function PhotoEditorContent() {
  const searchParams = useSearchParams();
  const albumId = searchParams.get("albumId");
  const back = albumId ? `/upload?albumId=${albumId}` : "/dashboard";
  return <PhotoshopWorkspace mode="photo" albumId={albumId} backHref={back} />;
}

export default function PhotoEditorPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#1e1e1e]" />}>
      <PhotoEditorContent />
    </Suspense>
  );
}
