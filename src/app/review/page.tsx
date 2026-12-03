"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";

function Go() {
  const router = useRouter();
  const albumId = useSearchParams().get("albumId");
  useEffect(() => {
    router.replace(albumId ? `/export?albumId=${albumId}` : "/export");
  }, [albumId, router]);
  return <p className="page">Opening export…</p>;
}

export default function Page() {
  return <Suspense fallback={<p className="page">Opening export…</p>}><Go /></Suspense>;
}
