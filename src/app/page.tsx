"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { FannedSheets } from "@/components/thoranam/Mark";

export default function Home() {
  const router = useRouter();
  useEffect(() => {
    if (localStorage.getItem("album_builder_token")) router.replace("/dashboard");
  }, [router]);
  return (
    <div className="app" style={{ gridTemplateColumns: "1fr" }}>
      <main className="page" style={{ maxWidth: 720, margin: "10vh auto" }}>
        <div className="lockup">
          <span className="mark"><FannedSheets /></span>
          <span className="wm">Album Generation<br /><i>Intelligence</i></span>
        </div>
        <h1 className="h">One studio for <i>every</i> Indian event.</h1>
        <p className="lede">Albums and real-footage films, from the event through export.</p>
        <div className="hero-cta">
          <a className="btn primary" href="/login"><span>Sign in</span></a>
          <a className="btn" href="/signup">Create an account</a>
        </div>
      </main>
    </div>
  );
}
