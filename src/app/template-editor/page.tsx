"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { PhotoshopWorkspace } from "@/components/editor/PhotoshopWorkspace";

function TemplateEditorContent() {
  const searchParams = useSearchParams();
  const albumId = searchParams.get("albumId");
  const back = albumId ? `/templates?albumId=${albumId}` : "/dashboard";
  return <PhotoshopWorkspace mode="template" albumId={albumId} backHref={back} />;
}

export default function TemplateEditorPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#1e1e1e]" />}>
      <TemplateEditorContent />
    </Suspense>
  );
}
