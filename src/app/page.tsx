"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Lockup } from "@/components/thoranam/Mark";

const STEPS = ["Event", "People", "Template", "Slots", "Photos", "Fill", "Edit", "Review"];

export default function Home() {
  const router = useRouter();
  useEffect(() => {
    if (localStorage.getItem("album_builder_token")) router.replace("/dashboard");
  }, [router]);
  return (
    <main className="c-hero">
      <div className="c-hero-in">
        <Lockup href="/" />
        <h1>Albums designed from your templates and your photos.</h1>
        <p>Pick the event, register the people, choose a template set and let the rules place every photo.</p>
        <div className="c-actions">
          <a className="c-btn solid" href="/login">Sign in</a>
          <a className="c-btn" href="/signup">Create an account</a>
        </div>
        <div className="c-flowline" aria-label="Album steps">
          {STEPS.map((s, i) => <span key={s}><b>{i + 1}</b>{s}</span>)}
        </div>
      </div>
    </main>
  );
}
