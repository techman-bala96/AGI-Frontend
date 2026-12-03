"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";

function Go() {
  const router = useRouter();
  const albumId = useSearchParams().get("albumId");
  useEffect(() => {
    router.replace(albumId ? `/template-editor?albumId=${albumId}` : "/templates");
  }, [albumId, router]);
  return <p className="page">Opening the template editor…</p>;
}

export default function Page() {
  return <Suspense fallback={<p className="page">Opening…</p>}><Go /></Suspense>;
}
