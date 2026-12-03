"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";

function Redirect() {
  const router = useRouter();
  const params = useSearchParams();
  useEffect(() => {
    const albumId = params.get("albumId");
    router.replace(albumId ? `/events?albumId=${albumId}` : "/events");
  }, [params, router]);
  return <p className="page">Opening events…</p>;
}

export default function ConfigRedirect() {
  return <Suspense fallback={<p className="page">Opening events…</p>}><Redirect /></Suspense>;
}
