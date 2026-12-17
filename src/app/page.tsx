"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Lockup } from "@/components/thoranam/Mark";

export default function Home() {
  const router = useRouter();
  useEffect(() => {
    if (localStorage.getItem("album_builder_token")) router.replace("/dashboard");
  }, [router]);
  return (
    <main className="c-page" style={{ maxWidth: 560, margin: "14vh auto", padding: 40 }}>
      <Lockup href="/" />
      <h1 className="h" style={{ marginTop: 40 }}>Album design from your templates and your photos.</h1>
      <p className="c-lede">Choose an event, register the people, pick a template set and let the rules place every photo.</p>
      <div className="c-actions" style={{ marginTop: 28 }}>
        <a className="c-btn solid" href="/login">Sign in</a>
        <a className="c-btn" href="/signup">Create an account</a>
      </div>
    </main>
  );
}
