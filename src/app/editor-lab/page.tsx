"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function Page() {
  const router = useRouter();
  useEffect(() => { router.replace("/editor"); }, [router]);
  return <p className="page">Opening the photo editor…</p>;
}
