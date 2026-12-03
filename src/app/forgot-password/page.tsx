"use client";

import { FannedSheets } from "@/components/thoranam/Mark";

export default function ForgotPasswordPage() {
  return (
    <div className="app" style={{ gridTemplateColumns: "1fr" }}>
      <main className="page" style={{ maxWidth: 520, margin: "10vh auto" }}>
        <div className="lockup"><span className="mark"><FannedSheets /></span><span className="wm">Album Generation<br /><i>Intelligence</i></span></div>
        <h1 className="h" style={{ fontSize: 48 }}>Password reset is not on this API yet.</h1>
        <p className="lede">Sign in with the account you already have, or create a new one.</p>
        <div className="hero-cta"><a className="btn primary" href="/login"><span>Back to sign in</span></a></div>
      </main>
    </div>
  );
}
